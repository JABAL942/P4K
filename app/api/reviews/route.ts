/** Google Places rating. Works only when the owner provides credentials; it never returns sample data. */
export const dynamic = 'force-dynamic';
export async function GET() {
  const key = process.env.GOOGLE_PLACES_API_KEY, id = process.env.GOOGLE_PLACE_ID;
  if (!key || !id) return Response.json({ configured: false });
  try {
    const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}`, { headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'rating,userRatingCount' }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`Places answered ${r.status}`);
    const p = await r.json() as { rating?: number; userRatingCount?: number };
    return Response.json({ configured: true, rating: p.rating, count: p.userRatingCount });
  } catch (e) { console.error('Google Places:', e instanceof Error ? e.message : e); return Response.json({ configured: false }, { status: 502 }); }
}
