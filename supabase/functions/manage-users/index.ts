import { withSupabase } from "npm:@supabase/server";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const permissionCatalog = [
  "orders.view", "orders.update", "orders.delete",
  "services.manage", "reviews.manage", "settings.manage", "offers.manage",
];
const deputyPermissions = [
  "orders.view", "orders.update", "orders.delete",
  "services.manage", "reviews.manage", "offers.manage",
];
const managerEmployeePermissions = ["orders.view", "orders.update"];

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateAccountNumber(): string {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(10000000 + (values[0] % 90000000));
}

async function assignAccountNumber(admin: ReturnType<typeof createClient>, userId: string) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const accountNumber = generateAccountNumber();
    const { error } = await admin.from("user_account_numbers").insert({ user_id: userId, account_number: accountNumber });
    if (!error) return accountNumber;
    if (error.code !== "23505") throw error;
  }
  throw new Error("Could not allocate a unique account number");
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

    const actorId = ctx.userClaims?.sub ?? ctx.userClaims?.id;
    if (!actorId) return reply({ error: "Unauthorized" }, 401);

    // Use the verified user identity from the auth wrapper, but perform
    // role/permission reads with the server-only service client. This avoids
    // RLS self-referential policy failures during the owner's own role check.
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      console.error("manage-users: required server environment is unavailable");
      return reply({ error: "Secure admin client is not configured" }, 500);
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: actorRow, error: roleError } = await admin
      .from("user_roles").select("role").eq("user_id", actorId).maybeSingle();
    if (roleError) return reply({ error: "Role verification failed" }, 500);
    const actorRole = actorRow?.role ?? null;
    if (!actorRole) return reply({ error: "No assigned role" }, 403);

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { body = {}; }
    const action = typeof body.action === "string" ? body.action : "check";

    // Backward-compatible response for the existing admin login screen.
    if (action === "check") {
      const { data: ownPermissions, error: ownPermissionsError } = await admin
        .from("user_permissions").select("permission").eq("user_id", actorId);
      if (ownPermissionsError) return reply({ error: "Permission verification failed" }, 500);
      const rolePermissions = actorRole === "OWNER"
        ? permissionCatalog
        : actorRole === "DEPUTY"
          ? deputyPermissions
          : (ownPermissions ?? []).map((p) => p.permission);
      return reply({
        authenticated: true,
        role: actorRole,
        is_owner: actorRole === "OWNER",
        permissions: rolePermissions,
      });
    }

    if (!["OWNER", "DEPUTY", "MANAGER"].includes(actorRole)) return reply({ error: "Forbidden" }, 403);

    if (action === "list") {
      const { data: roleRows, error } = await admin.from("user_roles")
        .select("user_id, role").order("created_at");
      if (error) return reply({ error: "Could not list roles" }, 500);
      const visible = (roleRows ?? []).filter((r: any) =>
        actorRole === "OWNER"
          ? true
          : actorRole === "DEPUTY"
            ? ["MANAGER", "EMPLOYEE"].includes(r.role)
            : r.role === "EMPLOYEE"
      );
      const ids = visible.map((r: any) => r.user_id);
      const [{ data: perms, error: permError }, { data: authData, error: authError }, { data: accountRows, error: accountError }] = await Promise.all([
        ids.length ? admin.from("user_permissions").select("user_id, permission").in("user_id", ids)
          : Promise.resolve({ data: [], error: null }),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
        ids.length ? admin.from("user_account_numbers").select("user_id, account_number").in("user_id", ids)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (permError || authError || accountError) return reply({ error: "Could not load user details" }, 500);
      return reply({ users: visible.map((r: any) => ({
        id: r.user_id,
        email: authData.users.find((u: any) => u.id === r.user_id)?.email ?? null,
        full_name: authData.users.find((u: any) => u.id === r.user_id)?.user_metadata?.full_name ?? null,
        account_number: (accountRows ?? []).find((n: any) => n.user_id === r.user_id)?.account_number ?? null,
        role: r.role,
        permissions: (perms ?? []).filter((p: any) => p.user_id === r.user_id).map((p: any) => p.permission),
      })) });
    }

    if (action === "create") {
      const fullName = String(body.full_name ?? "").trim();
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      const role = String(body.role ?? "");
      const permissions = Array.isArray(body.permissions) ? body.permissions.map(String) : [];
      if (!fullName || fullName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8)
        return reply({ error: "Valid email and password of at least 8 characters are required" }, 400);
      if (!["DEPUTY", "MANAGER", "EMPLOYEE"].includes(role))
        return reply({ error: "OWNER is reserved for the existing owner" }, 400);
      if (actorRole === "DEPUTY" && !["MANAGER", "EMPLOYEE"].includes(role))
        return reply({ error: "Deputies may create managers and employees only" }, 403);
      if (actorRole === "MANAGER" && role !== "EMPLOYEE")
        return reply({ error: "Managers may create employees only" }, 403);
      const allowed = actorRole === "OWNER"
        ? permissionCatalog
        : actorRole === "DEPUTY" ? deputyPermissions : managerEmployeePermissions;
      if (permissions.some((p: string) => !allowed.includes(p)))
        return reply({ error: "One or more permissions are not allowed" }, 403);

      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
      if (error || !data.user) return reply({ error: error?.message ?? "Account creation failed" }, 400);
      const userId = data.user.id;
      const { error: roleInsertError } = await admin.from("user_roles").insert({ user_id: userId, role });
      if (roleInsertError) {
        await admin.auth.admin.deleteUser(userId);
        return reply({ error: "Role assignment failed; account rolled back" }, 500);
      }
      let accountNumber: string;
      try {
        accountNumber = await assignAccountNumber(admin, userId);
      } catch {
        await admin.from("user_roles").delete().eq("user_id", userId);
        await admin.auth.admin.deleteUser(userId);
        return reply({ error: "Account number assignment failed; account rolled back" }, 500);
      }
      if (permissions.length) {
        const { error: permInsertError } = await admin.from("user_permissions").insert(
          permissions.map((permission: string) => ({ user_id: userId, permission, granted_by: actorId }))
        );
        if (permInsertError) {
          await admin.from("user_roles").delete().eq("user_id", userId);
          await admin.auth.admin.deleteUser(userId);
          return reply({ error: "Permission assignment failed; account rolled back" }, 500);
        }
      }
      return reply({ created: true, user_id: userId, role, account_number: accountNumber });
    }

    if (action === "set_permissions") {
      const targetId = String(body.user_id ?? "");
      const permissions = Array.isArray(body.permissions) ? body.permissions.map(String) : [];
      const { data: target, error } = await admin.from("user_roles")
        .select("role").eq("user_id", targetId).maybeSingle();
      if (error || !target) return reply({ error: "User not found" }, 404);
      if (target.role === "OWNER")
        return reply({ error: "Owner permissions are protected" }, 403);
      if (actorRole === "MANAGER" && target.role !== "EMPLOYEE")
        return reply({ error: "Managers may manage employee permissions only" }, 403);
      if (actorRole === "DEPUTY" && target.role === "DEPUTY")
        return reply({ error: "Only the owner may manage a deputy's permissions" }, 403);
      const allowed = actorRole === "OWNER"
        ? permissionCatalog
        : actorRole === "DEPUTY" ? deputyPermissions : managerEmployeePermissions;
      if (permissions.some((p: string) => !allowed.includes(p)))
        return reply({ error: "One or more permissions are not allowed" }, 403);
      const { error: replaceError } = await admin.rpc("replace_user_permissions", {
        p_user_id: targetId,
        p_permissions: permissions,
        p_granted_by: actorId,
      });
      if (replaceError) return reply({ error: "Could not atomically save permissions" }, 500);
      return reply({ updated: true });
    }

    if (action === "change_role") {
      const targetId = String(body.user_id ?? "");
      const nextRole = String(body.role ?? "");
      if (!["DEPUTY", "MANAGER", "EMPLOYEE"].includes(nextRole))
        return reply({ error: "OWNER role is reserved" }, 400);
      const { data: target, error } = await admin.from("user_roles")
        .select("role").eq("user_id", targetId).maybeSingle();
      if (error || !target) return reply({ error: "User not found" }, 404);
      if (targetId === actorId || target.role === "OWNER")
        return reply({ error: "Cannot change this account's role" }, 403);
      if (actorRole === "MANAGER" && (target.role !== "EMPLOYEE" || nextRole !== "EMPLOYEE"))
        return reply({ error: "Managers may only manage employees" }, 403);
      if (actorRole === "DEPUTY" && (target.role === "DEPUTY" || nextRole === "DEPUTY"))
        return reply({ error: "Only the owner may appoint or change a deputy" }, 403);
      const { error: updateError } = await admin.rpc("change_user_role_and_clear_permissions", {
        p_user_id: targetId,
        p_actor_id: actorId,
        p_new_role: nextRole,
      });
      if (updateError) return reply({ error: "Role update failed" }, 500);
      return reply({ updated: true, role: nextRole });
    }

    if (action === "update_profile") {
      if (actorRole !== "OWNER" && actorRole !== "DEPUTY") return reply({ error: "Only the owner or deputy may change staff passwords or profiles" }, 403);
      const targetId = String(body.user_id ?? "");
      const password = typeof body.password === "string" ? body.password : "";
      const fullName = typeof body.full_name === "string" ? body.full_name.trim() : undefined;
      if (!targetId || (!password && fullName === undefined)) return reply({ error: "A user and a profile change are required" }, 400);
      const { data: targetRoleRow, error: targetRoleError } = await admin.from("user_roles")
        .select("role").eq("user_id", targetId).maybeSingle();
      if (targetRoleError || !targetRoleRow) return reply({ error: "User not found" }, 404);
      if (!["MANAGER", "EMPLOYEE"].includes(targetRoleRow.role))
        return reply({ error: "Only manager and employee profiles may be edited by the owner or deputy" }, 403);
      if (password && password.length < 8) return reply({ error: "Password must be at least 8 characters" }, 400);
      if (fullName !== undefined && (!fullName || fullName.length > 100)) return reply({ error: "Name must be between 1 and 100 characters" }, 400);
      const attributes: Record<string, unknown> = {};
      if (password) attributes.password = password;
      if (fullName !== undefined) {
        const { data: existing, error: getError } = await admin.auth.admin.getUserById(targetId);
        if (getError || !existing.user) return reply({ error: "User not found" }, 404);
        attributes.user_metadata = { ...(existing.user.user_metadata ?? {}), full_name: fullName };
      }
      const { error: updateError } = await admin.auth.admin.updateUserById(targetId, attributes);
      if (updateError) return reply({ error: "Profile update failed" }, 500);
      return reply({ updated: true });
    }

    if (action === "delete") {
      const targetId = String(body.user_id ?? "");
      const { data: target, error } = await admin.from("user_roles")
        .select("role").eq("user_id", targetId).maybeSingle();
      if (error || !target) return reply({ error: "User not found" }, 404);
      if (targetId === actorId || target.role === "OWNER")
        return reply({ error: "Cannot delete this account" }, 403);
      if (actorRole === "MANAGER" && target.role !== "EMPLOYEE")
        return reply({ error: "Managers may delete employees only" }, 403);
      if (actorRole === "DEPUTY" && target.role === "DEPUTY")
        return reply({ error: "Only the owner may delete a deputy" }, 403);

      // auth.users has ON DELETE CASCADE foreign keys to user_roles and user_permissions.
      // Delete Auth first so a failed Auth deletion leaves all staff rows intact.
      const { error: authDeleteError } = await admin.auth.admin.deleteUser(targetId);
      if (authDeleteError) return reply({ error: "Account deletion failed" }, 500);
      return reply({ deleted: true });
    }

    return reply({ error: "Unknown action" }, 400);
  }),
};