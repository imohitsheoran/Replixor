import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://imohitsheoran.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return respond({ error: "Authentication required" }, 401);

  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: authData, error: authError } = await callerClient.auth.getUser();
  if (authError || !authData.user) return respond({ error: "Invalid session" }, 401);

  let body: { project_id?: string; email?: string; role?: string; redirect_to?: string };
  try { body = await req.json(); } catch { return respond({ error: "Invalid JSON" }, 400); }

  const projectId = body.project_id?.trim();
  const email = body.email?.trim().toLowerCase();
  const role = body.role;
  const allowedRoles = ["tester", "debugger", "reverse_engineer", "project_lead"];
  if (!projectId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !allowedRoles.includes(role ?? "")) {
    return respond({ error: "Project, valid email and allowed role are required" }, 400);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: project, error: projectError } = await admin
    .from("projects").select("id,user_id,name").eq("id", projectId).eq("user_id", authData.user.id).maybeSingle();
  if (projectError || !project) return respond({ error: "You can invite members only to projects you own" }, 403);

  const redirectTo = body.redirect_to === "https://imohitsheoran.github.io/Replixor/"
    ? body.redirect_to
    : "https://imohitsheoran.github.io/Replixor/";

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { replixor_project: project.name, replixor_role: role },
  });
  if (inviteError || !invited.user) return respond({ error: inviteError?.message ?? "Invitation failed" }, 400);

  const { error: membershipError } = await admin.from("team_memberships").upsert({
    project_id: project.id,
    member_user_id: invited.user.id,
    assigned_by: authData.user.id,
    role,
    status: "invited",
  }, { onConflict: "project_id,member_user_id" });

  if (membershipError) return respond({ error: "Invite was sent but membership record failed. Contact the project owner." }, 500);

  const { data: profile } = await admin.from("member_profiles")
    .select("profile_id").eq("user_id", invited.user.id).maybeSingle();

  return respond({
    success: true,
    email,
    project: project.name,
    role,
    profile_id: profile?.profile_id ?? null,
    status: "invited",
    message: "Invitation email sent. The member must accept it and set their own password.",
  });
});
