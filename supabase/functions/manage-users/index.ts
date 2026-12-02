import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const VALID_ROLES = ["DEPUTY", "MANAGER", "EMPLOYEE"];
const VALID_PERMS = ["orders", "services", "reviews", "reports", "settings"];

interface ManageRequest {
  action: "me" | "list" | "create" | "change_role" | "update_permissions" | "delete";
  user_id?: string;
  email?: string;
  password?: string;
  role?: string;
  permissions?: Record<string, boolean>;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "missing bearer token" }, 401);
    }
    const accessToken = authHeader.slice("Bearer ".length).trim();

    // Service client: bypasses RLS for privileged staff-row operations.
    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } }
    );

    // Authenticated client bound to the caller's token.
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        auth: { persistSession: false },
        global: { headers: { Authorization: authHeader } },
      }
    );

    // Verify the caller's identity from the token, never from the body.
    const { data: userData, error: userError } = await userClient.auth.getUser(accessToken);
    if (userError || !userData?.user) {
      return json({ authenticated: false }, 401);
    }
    const callerId = userData.user.id;

    let body: ManageRequest;
    try {
      body = await req.json();
    } catch {
      body = { action: "me" };
    }

    // Resolve the caller's staff row from the DATABASE.
    const { data: callerRow, error: callerError } = await serviceClient
      .from("staff_accounts")
      .select("user_id, email, role, permissions, is_active")
      .eq("user_id", callerId)
      .maybeSingle();

    if (callerError) {
      return json({ error: "database error" }, 500);
    }

    const callerRole = callerRow?.is_active ? callerRow.role : null;

    if (body.action === "me") {
      return json({
        authenticated: true,
        user_id: callerId,
        email: userData.user.email,
        role: callerRole,
        permissions: callerRow?.is_active ? callerRow.permissions : {},
      });
    }

    if (!callerRole) {
      return json({ error: "لا تملك صلاحية الوصول" }, 403);
    }

    switch (body.action) {
      case "list": {
        const { data, error } = await serviceClient
          .from("staff_accounts")
          .select("user_id, email, role, permissions, is_active, created_at")
          .order("created_at", { ascending: true });
        if (error) return json({ error: "database error" }, 500);
        return json({ authenticated: true, role: callerRole, staff: data });
      }

      case "create": {
        const email = (body.email ?? "").trim().toLowerCase();
        const password = body.password ?? "";
        const role = body.role ?? "EMPLOYEE";

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return json({ error: "البريد الإلكتروني غير صالح" }, 400);
        }
        if (password.length < 8) {
          return json({ error: "كلمة المرور يجب أن تتكون من 8 أحرف على الأقل" }, 400);
        }
        if (!VALID_ROLES.includes(role)) {
          return json({ error: "دور غير صالح" }, 400);
        }
        if (role === "DEPUTY" && callerRole !== "OWNER") {
          return json({ error: "المالك فقط ينشئ حسابات نائب" }, 403);
        }
        if (callerRole === "EMPLOYEE") {
          return json({ error: "الموظف لا يملك صلاحية إدارة المستخدمين" }, 403);
        }

        // Normalize permissions: unknown or non-grantable keys are dropped
        // server-side; the DB function filters again against the hierarchy.
        const requestedPerms = Object.entries(body.permissions ?? {})
          .filter(([k, v]) => v === true && VALID_PERMS.includes(k))
          .map(([k]) => k);
        const permsJson = Object.fromEntries(requestedPerms.map((k) => [k, true]));

        // Hierarchy + permission filtering enforced inside the DB function.
        await serviceClient.rpc("set_config", {
          name: "app.acting_staff_role",
          value: callerRole,
        });

        const { data: createdAuth, error: createError } =
          await serviceClient.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { email_verified: true },
          });

        if (createError) {
          const msg = createError.message?.includes("already")
            ? "هذا البريد مستخدم بالفعل"
            : "تعذر إنشاء الحساب";
          return json({ error: msg }, 400);
        }

        const newUserId = createdAuth.user!.id;

        const { error: rpcError } = await serviceClient.rpc(
          "create_staff_account",
          { p_user_id: newUserId, p_email: email, p_role: role, p_permissions: permsJson }
        );

        if (rpcError) {
          // Roll back the auth user so no orphaned login remains.
          await serviceClient.auth.admin.deleteUser(newUserId);
          return json({ error: rpcError.message }, 403);
        }

        return json({ authenticated: true, ok: true, user_id: newUserId });
      }

      case "change_role": {
        const targetId = body.user_id ?? "";
        const newRole = body.role ?? "";
        if (!targetId || !VALID_ROLES.includes(newRole)) {
          return json({ error: "طلب غير صالح" }, 400);
        }

        await serviceClient.rpc("set_config", {
          name: "app.acting_staff_role",
          value: callerRole,
        });

        const { error } = await serviceClient.rpc("change_staff_role", {
          p_user_id: targetId,
          p_new_role: newRole,
        });
        if (error) return json({ error: error.message }, 403);
        return json({ authenticated: true, ok: true });
      }

      case "update_permissions": {
        const targetId = body.user_id ?? "";
        if (!targetId) return json({ error: "طلب غير صالح" }, 400);

        const requestedPerms = Object.entries(body.permissions ?? {})
          .filter(([k, v]) => v === true && VALID_PERMS.includes(k))
          .map(([k]) => k);
        const permsJson = Object.fromEntries(requestedPerms.map((k) => [k, true]));

        await serviceClient.rpc("set_config", {
          name: "app.acting_staff_role",
          value: callerRole,
        });

        const { error } = await serviceClient.rpc("update_staff_permissions", {
          p_user_id: targetId,
          p_permissions: permsJson,
        });
        if (error) return json({ error: error.message }, 403);
        return json({ authenticated: true, ok: true });
      }

      case "delete": {
        const targetId = body.user_id ?? "";
        if (!targetId) return json({ error: "طلب غير صالح" }, 400);
        if (targetId === callerId) {
          return json({ error: "لا يمكن حذف حسابك الخاص" }, 403);
        }

        // Read target role first for OWNER protection before touching auth.
        const { data: targetRow } = await serviceClient
          .from("staff_accounts")
          .select("role")
          .eq("user_id", targetId)
          .maybeSingle();

        if (!targetRow) return json({ error: "الحساب غير موجود" }, 404);
        if (targetRow.role === "OWNER") {
          return json({ error: "لا يمكن حذف حساب المالك" }, 403);
        }

        await serviceClient.rpc("set_config", {
          name: "app.acting_staff_role",
          value: callerRole,
        });

        const { error } = await serviceClient.rpc("delete_staff_account", {
          p_user_id: targetId,
        });
        if (error) return json({ error: error.message }, 403);

        // Remove the login as well; staff row is removed by the RPC.
        await serviceClient.auth.admin.deleteUser(targetId);

        return json({ authenticated: true, ok: true });
      }

      default:
        return json({ error: "طلب غير معروف" }, 400);
    }
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "خطأ غير متوقع" }, 500);
  }
});
