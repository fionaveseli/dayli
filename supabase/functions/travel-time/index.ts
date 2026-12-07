// Journey time for a "time to leave" reminder, with traffic (car) or timetables (transit).
// Uses the Google Routes API; the key lives only in the Supabase secret GOOGLE_MAPS_API_KEY.
// Supabase checks the caller's sign-in before this runs. Places are not stored.

type Place = string | { lat: number; lng: number };
const MODES: Record<string, string> = {
  drive: 'DRIVE',
  transit: 'TRANSIT',
  walk: 'WALK',
  cycle: 'BICYCLE',
};

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

function waypoint(p: unknown) {
  if (typeof p === 'string' && p.trim() && p.length <= 300) return { address: p.trim() };
  const q = p as { lat?: unknown; lng?: unknown } | null;
  if (q && typeof q.lat === 'number' && typeof q.lng === 'number')
    return { location: { latLng: { latitude: q.lat, longitude: q.lng } } };
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const key = Deno.env.get('GOOGLE_MAPS_API_KEY');
  if (!key) return json({ error: 'Travel times are not set up yet.' }, 503);

  let body: { from?: Place; to?: Place; mode?: string; departAt?: string } = {};
  try {
    body = await req.json();
  } catch {
    // handled below
  }
  const origin = waypoint(body.from);
  const destination = waypoint(body.to);
  const travelMode = MODES[body.mode ?? 'drive'];
  if (!origin || !destination || !travelMode)
    return json({ error: 'Say where from, where to and how.' }, 400);

  // Traffic and timetables need a time in the future; otherwise leave it out (now).
  const when = body.departAt ? new Date(body.departAt) : null;
  const future = when && !isNaN(when.getTime()) && when.getTime() > Date.now() + 60_000;
  const route = {
    origin,
    destination,
    travelMode,
    ...(travelMode === 'DRIVE' ? { routingPreference: 'TRAFFIC_AWARE' } : {}),
    ...(future && (travelMode === 'DRIVE' || travelMode === 'TRANSIT')
      ? { departureTime: when!.toISOString() }
      : {}),
  };

  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'routes.duration',
    },
    body: JSON.stringify(route),
  });
  if (!res.ok) return json({ error: 'Could not work out the journey right now.' }, 502);
  const data = await res.json();
  const secs = parseInt(String(data?.routes?.[0]?.duration ?? ''), 10);
  if (!Number.isFinite(secs)) return json({ error: 'No route found between those places.' }, 404);
  return json({ min: Math.max(1, Math.round(secs / 60)) });
});
