// Cloudflare Pages Function: POST /api/admin-auth
// Verifies Admin username & password against Firebase RTDB /admin_config on the server
// so zero Firebase Admin credentials ever appear in admin.html source code.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

const FB_API_KEY = "AIzaSyBBxi7QaM883aP3buWFiKHKKxs4JiO9pxE";
const FB_RTDB_URL = "https://fhhh-b569e-default-rtdb.firebaseio.com";
const FB_ADMIN_EMAIL = "admin.falah@falahbarber.app";

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet() {
  return new Response(
    JSON.stringify({ ok: true, service: "Falah Al-Hassan Web Admin Auth" }),
    { status: 200, headers: corsHeaders }
  );
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const inputUser = String(body.username || "").trim();
    const inputPass = String(body.password || "").trim();

    if (!inputUser || !inputPass) {
      return new Response(
        JSON.stringify({ ok: false, error: "يرجى إدخال اسم المستخدم وكلمة المرور" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const fbAdminPass = (env.FB_ADMIN_PASS || "FH#Admin2026!Secure").trim();

    // 1. Sign in to Firebase Auth as the silent Admin account
    const authRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: FB_ADMIN_EMAIL,
          password: fbAdminPass,
          returnSecureToken: true
        })
      }
    );
    const authData = await authRes.json();
    if (!authRes.ok || !authData.idToken) {
      return new Response(
        JSON.stringify({ ok: false, error: "تعذر توثيق جلسة الخادم مع Firebase" }),
        { status: 500, headers: corsHeaders }
      );
    }

    // 2. Read live /admin_config from Firebase RTDB
    const cfgRes = await fetch(`${FB_RTDB_URL}/admin_config.json?auth=${encodeURIComponent(authData.idToken)}`);
    const cfg = cfgRes.ok ? (await cfgRes.json()) : null;

    const expectedUser = (cfg && cfg.username) ? String(cfg.username).trim() : "falah.alhassan";
    const expectedPass = (cfg && cfg.password) ? String(cfg.password).trim() : "Barber@2026!";

    // 3. Verify credentials
    if (inputUser.toLowerCase() !== expectedUser.toLowerCase() || inputPass !== expectedPass) {
      return new Response(
        JSON.stringify({ ok: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة" }),
        { status: 401, headers: corsHeaders }
      );
    }

    // Initialize /admin_config if missing
    if (!cfg || !cfg.username) {
      await fetch(`${FB_RTDB_URL}/admin_config.json?auth=${encodeURIComponent(authData.idToken)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: expectedUser, password: expectedPass })
      });
    }

    // 4. Return authenticated Firebase session details (strictly after password match)
    return new Response(
      JSON.stringify({
        ok: true,
        username: expectedUser,
        fbEmail: FB_ADMIN_EMAIL,
        fbPass: fbAdminPass
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: "خطأ في الاتصال بالخادم" }),
      { status: 500, headers: corsHeaders }
    );
  }
}
