// Relays the board's Ask questions to Claude, so the Claude key lives here as a Worker
// secret and never in the public page. It only answers the board's own address, only
// for the models and lengths the board uses.
const ALLOWED_ORIGINS = ['https://biggsie.github.io'];
const MODELS = ['claude-sonnet-5-6', 'claude-haiku-5-5'];
const MAX_TOKENS = 600;
const MAX_BODY = 200_000; // bytes; the board's data plus a short chat

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
const reply = (status, body, headers) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.includes(origin)) return reply(403, { error: { message: 'This relay only answers the Truckee board.' } }, {});
    const h = cors(origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (request.method !== 'POST') return reply(405, { error: { message: 'POST only.' } }, h);
    if (!env.ANTHROPIC_API_KEY) return reply(500, { error: { message: 'The relay has no Claude key yet.' } }, h);

    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, { error: { message: 'Question too long.' } }, h);
    let body;
    try { body = JSON.parse(text); } catch { return reply(400, { error: { message: 'Not JSON.' } }, h); }
    if (!MODELS.includes(body.model)) return reply(400, { error: { message: 'Model not allowed.' } }, h);
    const out = { model: body.model, max_tokens: Math.min(Number(body.max_tokens) || MAX_TOKENS, MAX_TOKENS), system: body.system, messages: body.messages };

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(out),
    });
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', ...h } });
  },
};
