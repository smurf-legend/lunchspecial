import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { specialSlug } from "@/lib/slugify";

// GET /api/venue-badge/search?q=text — lets a venue find their own listing(s)
// by name on /venue-badge, so the badge snippet can link straight to it. Only
// ever searches venueName (not title/description) — a venue knows their own
// name, not how we phrased their deal.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  if (!q || q.length < 2) return NextResponse.json({ specials: [] });

  const specials = await prisma.special.findMany({
    where: { hidden: false, needsReview: false, venueName: { contains: q, mode: "insensitive" } },
    orderBy: { venueName: "asc" },
    take: 10,
    select: { id: true, title: true, venueName: true, address: true },
  });

  return NextResponse.json({
    specials: specials.map((s) => ({
      venueName: s.venueName,
      address: s.address,
      title: s.title,
      slug: specialSlug(s),
    })),
  });
}
