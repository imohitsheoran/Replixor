import { randomBytes } from "node:crypto";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { rateLimit } from "express-rate-limit";
import argon2 from "argon2";
import { z } from "zod";
import { pool } from "./db.js";
import { config } from "./config.js";

const PgSession = connectPgSimple(session);
const app = express();
if (config.trustProxy) app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: config.frontendOrigin, credentials: true,
  methods: ["GET","POST","OPTIONS"],
  allowedHeaders: ["Content-Type","X-CSRF-Token"],
}));
app.use(express.json({ limit: "32kb" }));
app.use(session({
  name: "replixor.sid",
  store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: false, pruneSessionInterval: 900 }),
  secret: config.sessionSecret, resave: false, saveUninitialized: false, rolling: true,
  cookie: {
    httpOnly: true, secure: config.isProduction,
    sameSite: config.isProduction ? "none" : "lax",
    maxAge: 8 * 60 * 60 * 1000, path: "/",
  },
}));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10,
  standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Too many authentication attempts. Try again later." },
});
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
  companyName: z.string().trim().min(2).max(120),
  technologyStack: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  operatingSystems: z.array(z.enum(["Linux","Windows","macOS"])).min(1).max(3),
});
const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });
const normalizeEmail = (email) => email.trim().toLowerCase();
const token = () => randomBytes(32).toString("base64url");

function toPublicUser(row) {
  return { id: row.id, name: row.name, email: row.email, company: { id: row.company_id, name: row.company_name }, role: row.role };
}
function requireAuth(req,res,next) {
  if (!req.session.userId) return res.status(401).json({ error: "Authentication required" });
  next();
}
function requireCsrf(req,res,next) {
  const supplied = req.get("X-CSRF-Token");
  if (!supplied || !req.session.csrfToken || supplied !== req.session.csrfToken)
    return res.status(403).json({ error: "Invalid CSRF token" });
  next();
}
async function loadUser(userId) {
  const result = await pool.query(
    `SELECT u.id,u.name,u.email,c.id AS company_id,c.name AS company_name,m.role
     FROM users u JOIN memberships m ON m.user_id=u.id
     JOIN companies c ON c.id=m.company_id
     WHERE u.id=$1 AND m.status='ACTIVE' ORDER BY m.created_at LIMIT 1`, [userId]);
  return result.rows[0] || null;
}

app.get("/api/health", (_req,res) => res.json({ status:"ok", service:"replixor-api" }));
app.get("/api/auth/csrf", (req,res) => {
  if (!req.session.csrfToken) req.session.csrfToken = token();
  res.json({ csrfToken: req.session.csrfToken });
});

app.post("/api/auth/register", authLimiter, requireCsrf, async (req,res,next) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error:"Invalid registration details", details:parsed.error.flatten().fieldErrors });
  const input = parsed.data;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const email = normalizeEmail(input.email);
    const existing = await client.query("SELECT id FROM users WHERE email=$1", [email]);
    if (existing.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error:"An account with this email already exists" });
    }
    const passwordHash = await argon2.hash(input.password, { type:argon2.argon2id, memoryCost:19456, timeCost:2, parallelism:1 });
    const company = await client.query(
      "INSERT INTO companies(name,technology_stack,operating_systems) VALUES($1,$2,$3) RETURNING id,name",
      [input.companyName,input.technologyStack,input.operatingSystems]);
    const user = await client.query(
      "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id",
      [input.name,email,passwordHash]);
    await client.query(
      "INSERT INTO memberships(company_id,user_id,role,status) VALUES($1,$2,'ADMIN','ACTIVE')",
      [company.rows[0].id,user.rows[0].id]);
    await client.query("COMMIT");
    await new Promise((resolve,reject) => req.session.regenerate((err) => err ? reject(err) : resolve()));
    req.session.userId = user.rows[0].id;
    req.session.csrfToken = token();
    const row = await loadUser(user.rows[0].id);
    req.session.save((err) => err ? next(err) : res.status(201).json({ user:toPublicUser(row),csrfToken:req.session.csrfToken }));
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally { client.release(); }
});

app.post("/api/auth/login", authLimiter, requireCsrf, async (req,res,next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error:"Enter a valid email and password" });
  try {
    const result = await pool.query(
      `SELECT u.id,u.password_hash FROM users u
       WHERE u.email=$1 AND EXISTS(SELECT 1 FROM memberships m WHERE m.user_id=u.id AND m.status='ACTIVE')
       LIMIT 1`, [normalizeEmail(parsed.data.email)]);
    const row = result.rows[0];
    const valid = row && await argon2.verify(row.password_hash,parsed.data.password).catch(() => false);
    if (!valid) return res.status(401).json({ error:"Email or password is incorrect" });
    await new Promise((resolve,reject) => req.session.regenerate((err) => err ? reject(err) : resolve()));
    req.session.userId = row.id;
    req.session.csrfToken = token();
    const user = await loadUser(row.id);
    req.session.save((err) => err ? next(err) : res.json({ user:toPublicUser(user),csrfToken:req.session.csrfToken }));
  } catch(error) { next(error); }
});

app.get("/api/auth/me", requireAuth, async (req,res,next) => {
  try {
    const user = await loadUser(req.session.userId);
    if (!user) {
      return req.session.destroy(() => res.status(401).json({ error:"Active membership not found" }));
    }
    if (!req.session.csrfToken) req.session.csrfToken = token();
    res.json({ user:toPublicUser(user),csrfToken:req.session.csrfToken });
  } catch(error) { next(error); }
});

app.post("/api/auth/logout", requireAuth, requireCsrf, (req,res,next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("replixor.sid", {
      httpOnly:true, secure:config.isProduction,
      sameSite:config.isProduction ? "none" : "lax", path:"/",
    });
    res.status(204).end();
  });
});

app.use((error,_req,res,_next) => {
  console.error("API request failed",error);
  res.status(500).json({ error:"An unexpected server error occurred" });
});
export { app };
