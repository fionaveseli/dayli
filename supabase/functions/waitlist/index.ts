// Adds an email from the website (/site) to the waitlist table.
// Public: deploy with --no-verify-jwt. Writes with the service role that Supabase
// provides to every Edge Function; nothing else is stored, not even the IP address.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  let body: { email?: unknown; website?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    // handled below
  }
  // Hidden "website" field: people leave it empty, bots fill it. Pretend it worked.
  if (typeof body.website === 'string' && body.website) return json({ ok: true });
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email))
    return json({ error: 'Please enter a valid email address.' }, 400);

  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return json({ error: 'The waitlist is not set up yet.' }, 503);

  // Already on the list counts as success, so the site never says who has signed up.
  const res = await fetch(`${url}/rest/v1/waitlist?on_conflict=email`, {
    method: 'POST',
    headers: {
      apikey: key,
      // A legacy service_role key is a JWT and goes here too; a new sb_secret_ key does not.
      ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal',
    },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) return json({ error: 'Could not add you right now.' }, 502);
  return json({ ok: true });
});
