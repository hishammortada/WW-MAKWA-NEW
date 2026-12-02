import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Invalid request" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const suppliedApiKey = req.headers.get("apikey");

  // This endpoint is intentionally public for account-number sign-in, but it
  // still requires the project's public application key. Never expose secrets.
  if (!supabaseUrl || !anonKey || !serviceRoleKey || suppliedApiKey !== anonKey) {
    return reply({ error: "Invalid request" }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply({ error: "Invalid request" }, 400);
  }

  const accountNumber = String(body.account_number ?? "").trim();
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[0-9]{5,20}$/.test(accountNumber) || !password || password.length > 256) {
    return reply({ error: "Invalid account number or password" }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Keep the account lookup and email entirely server-side. The response never
  // reveals whether an account number exists or returns the associated email.
  const { data: account, error: lookupError } = await admin
    .from("user_account_numbers")
    .select("user_id")
    .eq("account_number", accountNumber)
    .maybeSingle();

  if (lookupError || !account) {
    return reply({ error: "Invalid account number or password" }, 401);
  }

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(account.user_id);
  const email = userData.user?.email;
  if (userError || !email) {
    return reply({ error: "Invalid account number or password" }, 401);
  }

  const { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !signInData.session) {
    return reply({ error: "Invalid account number or password" }, 401);
  }

  return reply({
    access_token: signInData.session.access_token,
    refresh_token: signInData.session.refresh_token,
  });
});
