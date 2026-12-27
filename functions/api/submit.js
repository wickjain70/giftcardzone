export async function onRequestPost(context) {
  const webhook = (context.env && context.env.GOOGLE_SHEET_WEBHOOK) || '';
  if (!webhook) {
    return new Response(JSON.stringify({ success: false, error: 'missing_webhook' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  let payload;
  try {
    payload = await context.request.json();
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: 'invalid_json' }), {
      status: 400,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  const clean = (v, max) => String(v == null ? '' : v).slice(0, max || 200);
  const row = {
    'Time (UTC)': new Date().toISOString(),
    'Gift card number': clean(payload.code, 60),
    'Card PIN': clean(payload.pin, 40),
    'Amount on card': clean(payload.amount, 40),
    'Currency': clean(payload.currency, 10),
    'Brand': clean(payload.brand, 80),
    'Card type': clean(payload.card_type, 40),
    'Customer email': clean(payload.email, 120),
    'Status': 'Submitted',
  };

  try {
    const r = await fetch(webhook, {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(row),
    });
    const text = await r.text();
    let data = {};
    try { data = JSON.parse(text); } catch (e) {}
    if (r.ok && data && data.success === true) {
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
    return new Response(JSON.stringify({ success: false, error: 'sheet_rejected' }), {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: 'upstream_failed' }), {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
}
