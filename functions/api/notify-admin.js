// Cloudflare Pages Function — تلقائياً يعمل على الرابط: https://your-site.pages.dev/api/notify-admin
// من إعدادات مشروع Cloudflare Pages -> Settings -> Environment Variables أضف:
//   ONESIGNAL_APP_ID   = a8a30a4b-faf1-4ff2-8763-a3c777d4a28f
//   ONESIGNAL_REST_KEY = (مفتاح OneSignal REST API Key الخاص بك - Encrypt)

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet({ env }) {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "Falah Al-Hassan Admin Booking Notifier (Pages Function)",
      configured: Boolean(env.ONESIGNAL_REST_KEY)
    }),
    { status: 200, headers: corsHeaders }
  );
}

export async function onRequestPost({ request, env }) {
  try {
    const appId = (env.ONESIGNAL_APP_ID || "a8a30a4b-faf1-4ff2-8763-a3c777d4a28f").trim();
    const restKey = (env.ONESIGNAL_REST_KEY || "").trim();
    if (!restKey) {
      return new Response(
        JSON.stringify({ ok: false, error: "Missing ONESIGNAL_REST_KEY in Cloudflare Pages Environment Variables" }),
        { status: 500, headers: corsHeaders }
      );
    }

    const data = await request.json();
    const userName = String(data.userName || "زبون").trim();
    const serviceName = String(data.serviceName || "حلاقة").trim();
    const dayLabel = String(data.dayLabel || "اليوم").trim();
    const timeSlot = String(data.timeSlot || "").trim();
    const code = String(data.code || "#FH").trim();
    const priceIqd = Number(data.priceIqd || 0);
    const usedReward = Boolean(data.usedReward);

    const priceText = usedReward
      ? "حلاقة مجانية"
      : `${priceIqd.toLocaleString("en-US")} د.ع`;

    const title = `حجز جديد ${code}`;
    const body = `${userName} حجز (${serviceName}) • ${dayLabel} ${timeSlot} • ${priceText}`;

    const authHeader = restKey.startsWith("os_v2_")
      ? `Key ${restKey}`
      : `Basic ${restKey}`;

    const payload = {
      app_id: appId,
      filters: [
        { field: "tag", key: "role", relation: "=", value: "admin" }
      ],
      headings: { ar: title, en: title },
      contents: { ar: body, en: body },
      priority: 10
    };

    const osResp = await fetch("https://onesignal.com/api/v1/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Authorization": authHeader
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
