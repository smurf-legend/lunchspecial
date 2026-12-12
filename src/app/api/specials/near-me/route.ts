import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const MAX_RADIUS_KM = 50;
const MAX_RESULTS = 20;

// POST /api/specials/near-me {lat, lng} — the dedicated /lunch-specials-near-me
// page's "Find deals near you" button. Separate from /api/suburbs/nearest
// (which only ever returns the single closest suburb, for the homepage's
// silent auto-redirect): this returns actual specials, sorted by distance,
// so the page can show real results rather than bounce the visitor
// somewhere else. Only ever fires from an explicit button click after a
// real browser geolocation prompt, so — unlike every other query in
// cachedQueries.ts — this is deliberately never cached: a crawler has no
// lat/lng to send, so it can't hit this route at all, and caching by
// coordinate would be a cache entry per visitor for no reuse.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "lat and lng are required" }, { status: 400 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const ranked = await prisma.$queryRaw<{ id: string; distanceKm: number }[]>`
    SELECT sp.id,
      MIN(
        6371 * acos(
          least(1, greatest(-1,
            cos(radians(${lat})) * cos(radians(s.latitude)) * cos(radians(s.longitude) - radians(${lng}))
            + sin(radians(${lat})) * sin(radians(s.latitude))
          ))
        )
      ) AS "distanceKm"
    FROM "Special" sp
    JOIN "SpecialSuburb" ss ON ss."specialId" = sp.id
    JOIN "Suburb" s ON s.id = ss."suburbId"
    WHERE sp.hidden = false AND sp."needsReview" = false
      AND (sp."expiresAt" IS NULL OR sp."expiresAt" >= ${today})
      AND s.latitude IS NOT NULL AND s.longitude IS NOT NULL
    GROUP BY sp.id
    HAVING MIN(
      6371 * acos(
        least(1, greatest(-1,
          cos(radians(${lat})) * cos(radians(s.latitude)) * cos(radians(s.longitude) - radians(${lng}))
          + sin(radians(${lat})) * sin(radians(s.latitude))
        ))
      )
    ) <= ${MAX_RADIUS_KM}
    ORDER BY "distanceKm" ASC
    LIMIT ${MAX_RESULTS}
  `;

  if (ranked.length === 0) {
    return NextResponse.json({ specials: [] });
  }

  const rows = await prisma.special.findMany({
    where: { id: { in: ranked.map((r) => r.id) } },
    include: {
      suburbs: { include: { suburb: true } },
      categories: { include: { category: true } },
      _count: { select: { comments: true } },
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const distanceById = new Map(ranked.map((r) => [r.id, Math.round(r.distanceKm * 10) / 10]));

  const specials = ranked
    .map((r) => byId.get(r.id))
    .filter((s): s is NonNullable<typeof s> => !!s)
    .map((s) => ({ ...s, distanceKm: distanceById.get(s.id) }));

  return NextResponse.json({ specials });
}
