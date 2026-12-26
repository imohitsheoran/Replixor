import "dotenv/config";
import { z } from "zod";
const schema = z.object({
  NODE_ENV: z.enum(["development","test","production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  FRONTEND_ORIGIN: z.string().url(),
  TRUST_PROXY: z.enum(["0","1"]).default("0"),
});
const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid backend configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Backend configuration is invalid");
}
export const config = Object.freeze({
  nodeEnv: parsed.data.NODE_ENV, port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL, sessionSecret: parsed.data.SESSION_SECRET,
  frontendOrigin: parsed.data.FRONTEND_ORIGIN, trustProxy: parsed.data.TRUST_PROXY === "1",
  isProduction: parsed.data.NODE_ENV === "production",
});
