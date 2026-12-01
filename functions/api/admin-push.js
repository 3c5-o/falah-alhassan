// Cloudflare Pages Function: POST /api/admin-push
// Verifies Firebase Admin ID token, then dispatches OneSignal notifications securely
// (keeps ONESIGNAL_REST_KEY 100% hidden from the browser).

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Content-Type": "application/json; charset=utf-8"
};

const FB_API_KEY = "AIzaSyBBxi7QaM883aP3buWFiKHKKxs4JiO9pxE";
const FB_RTDB_URL = "https://fhhh-b569e-default-rtdb.firebaseio.com";
const FB_ADMIN_EMAIL = "admin.falah@falahbarber.app";

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet({ env }) {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "Falah Al-Hassan Web Admin Push Gateway",
      configured: Boolean(env.ONESIGNAL_REST_KEY)
    }),
    { status: 200, headers: corsHeaders }
  );
}

export async function onRequestPost({ request, env }) {
  try {
    const authHeaderIn = request.headers.get("Authorization") || "";
    const idToken = authHeaderIn.replace(/^Bearer\s+/i, "").trim();
    if (!idToken) {
      return new Response(
        JSON.stringify({ ok: false, error: "Unauthorized: Missing Admin token" }),
        { status: 401, headers: corsHeaders }
      );
    }

    // 1. Verify Firebase ID Token belongs strictly to Admin
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FB_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    const lookupData = await lookupRes.json();
    const userEmail = lookupData?.users?.[0]?.email || "";
    if (!lookupRes.ok || userEmail.toLowerCase() !== FB_ADMIN_EMAIL) {
      return new Response(
        JSON.stringify({ ok: false, error: "Forbidden: Invalid Admin session" }),
        { status: 403, headers: corsHeaders }
      );
    }

    // 2. Resolve OneSignal App ID & REST Key (Cloudflare Env first, fallback to /admin_config)
    let appId = (env.ONESIGNAL_APP_ID || "a8a30a4b-faf1-4ff2-8763-a3c777d4a28f").trim();
    let restKey = (env.ONESIGNAL_REST_KEY || "").trim();

    if (!restKey) {
      const cfgRes = await fetch(`${FB_RTDB_URL}/admin_config.json?auth=${encodeURIComponent(idToken)}`);
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        if (cfg?.onesignalAppId) appId = String(cfg.onesignalAppId).trim();
        if (cfg?.onesignalRestKey) restKey = String(cfg.onesignalRestKey).trim();
      }
    }

    if (!restKey) {
      return new Response(
        JSON.stringify({ ok: false, error: "مفتاح OneSignal REST API غير مضبوط" }),
        { status: 500, headers: corsHeaders }
      );
    }

    // 3. Build OneSignal Payload
    const data = await request.json();
    const mode = String(data.mode || "user").trim();
    const uid = String(data.uid || "").trim();
    const title = String(data.title || "حلاقة فلاح الحسن").trim();
    const message = String(data.message || "").trim();
    if (!message) {
      return new Response(
        JSON.stringify({ ok: false, error: "نص الإشعار فارغ" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const osAuth = restKey.startsWith("os_v2_") ? `Key ${restKey}` : `Basic ${restKey}`;
    const payload = {
      app_id: appId,
      headings: { ar: title, en: title },
      contents: { ar: message, en: message },
      chrome_web_icon: "https://falah-alhassan.pages.dev/assets/icon-192.png",
      url: "https://falah-alhassan.pages.dev/app.html",
      priority: 10
    };

    if (mode === "all") {
      payload.included_segments = ["Subscribed Users"];
    } else {
      if (!uid) {
        return new Response(
          JSON.stringify({ ok: false, error: "معرف المستخدم مفقود" }),
          { status: 400, headers: corsHeaders }
        );
      }
      payload.include_external_user_ids = [uid];
      payload.channel_for_external_user_ids = "push";
    }

    const osResp = await fetch("https://onesignal.com/api/v1/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Authorization": osAuth
      },
      body: JSON.stringify(payload)
    });
    const osJson = await osResp.json();
    return new Response(
      JSON.stringify({ ok: osResp.ok, status: osResp.status, onesignal: osJson }),
      { status: osResp.ok ? 200 : osResp.status, headers: corsHeaders }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: String(err) }),
      { status: 500, headers: corsHeaders }
    );
  }
}
