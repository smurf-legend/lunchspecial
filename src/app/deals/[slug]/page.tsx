import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SpecialCard from "@/components/SpecialCard";
import { SITE_URL } from "@/lib/site";
import { buildBreadcrumbJsonLd, buildDealListJsonLd, safeJsonLd } from "@/lib/structuredData";
import { specialSlug } from "@/lib/slugify";
import { getHomeSpecialsCached } from "@/lib/cachedQueries";
import {
  getLandingPageDef,
  landingPageWhere,
  landingPageHeading,
  MIN_ACTIVE_DEALS,
  type LandingPageDef,
} from "@/lib/dealLandingPages";

const PAGE_SIZE = 20;

// These pages only ever show live, currently-running deals — a city-wide
// "under $15" or "Friday" list is long enough already without padding it
// with expired rows (unlike a suburb page, where a handful of expired
// deals for that one suburb are still worth showing, marked, for context).
//
// Floored to the start of today (not `new Date()` at call time) because
// this value flows into getHomeSpecialsCached's cache key — a timestamp
// that changes every millisecond would mean every single request is a
// cache miss, defeating the 7-day cache this whole page relies on. A deal
// that expires today still shows until midnight, which matches the
// day-level granularity expiresAt is already displayed at (formatExpiry).
function activeWhere() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return { OR: [{ expiresAt: null }, { expiresAt: { gte: today } }] };
}

function baseWhere(def: LandingPageDef, chainWide: boolean) {
  return {
    AND: [{ hidden: false, needsReview: false, chainWide }, landingPageWhere(def), activeWhere()],
  };
}

const ORDER_BY = [{ score: "desc" }, { createdAt: "desc" }] as const;

// Total active count (local + chain-wide), via the same cached query the
// page itself uses — a plain prisma.special.count() here would bypass the
// cache entirely and run on every request, which is exactly the kind of
// direct DB hit the 7-day cache exists to avoid (see cachedQueries.ts).
async function activeCount(def: LandingPageDef): Promise<number> {
  const [local, chainWide] = await Promise.all([
    getHomeSpecialsCached(baseWhere(def, false), ORDER_BY, 0, PAGE_SIZE),
    getHomeSpecialsCached(baseWhere(def, true), ORDER_BY, 0, 10),
  ]);
  return local.totalMatching + chainWide.totalMatching;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const def = getLandingPageDef(params.slug);
  if (!def) return {};

  const count = await activeCount(def);
  if (count < MIN_ACTIVE_DEALS) return { robots: { index: false, follow: true } };

  const heading = landingPageHeading(def);
  const canonical = `/deals/${def.slug}`;
  let title = `${heading}: ${count} Deals | LunchSpecial`;
  if (title.length > 60) title = `${heading}: ${count} Deals`;
  const when =
    def.kind === "price" ? def.label.toLowerCase() : def.kind === "flag" ? def.whenPhrase : `on ${def.label}s`;
  const description = `${count} lunch specials ${when} across Sydney right now, checked by hand. Prices, days and venues for each deal.`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, siteName: "LunchSpecial", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function DealLandingPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { page?: string };
}) {
  const def = getLandingPageDef(params.slug);
  if (!def) notFound();

  const count = await activeCount(def);
  if (count < MIN_ACTIVE_DEALS) notFound();

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id as string | undefined;

  const [{ specials: localSpecials, totalMatching: localTotal }, { specials: chainWideSpecials }, favorites] =
    await Promise.all([
      getHomeSpecialsCached(baseWhere(def, false), ORDER_BY, (page - 1) * PAGE_SIZE, PAGE_SIZE),
      getHomeSpecialsCached(baseWhere(def, true), ORDER_BY, 0, 10),
      userId ? prisma.favorite.findMany({ where: { userId }, select: { specialId: true } }) : [],
    ]);
  const favoritedIds = new Set(favorites.map((f) => f.specialId));

  const heading = landingPageHeading(def);
  const totalPages = Math.max(1, Math.ceil(localTotal / PAGE_SIZE));

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: heading, url: `${SITE_URL}/deals/${def.slug}` },
  ]);
  const itemListJsonLd = buildDealListJsonLd({
    listName: heading,
    deals: [...localSpecials, ...chainWideSpecials].map((special) => ({
      url: `${SITE_URL}/specials/${specialSlug(special)}`,
      name: special.title,
      venueName: special.venueName,
      price: special.specialPrice,
      priceRangeMin: special.priceRangeMin,
      priceRangeMax: special.priceRangeMax,
    })),
  });

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }} />
      <h1 className="text-xl font-bold mb-1">{heading}</h1>
      <p className="text-sm text-gray-500 mb-4">{count} lunch specials right now, checked by hand.</p>

      <div className="flex flex-col gap-3">
        {localSpecials.map((special) => (
          <SpecialCard
            key={special.id}
            special={special as any}
            isFavorited={favoritedIds.has(special.id)}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-4 text-sm">
          {page > 1 ? (
            <a href={`/deals/${def.slug}?page=${page - 1}`} className="text-orange-600 hover:underline">
              ← Previous
            </a>
          ) : (
            <span />
          )}
          <span className="text-gray-400">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <a href={`/deals/${def.slug}?page=${page + 1}`} className="text-orange-600 hover:underline">
              Next →
            </a>
          ) : (
            <span />
          )}
        </div>
      )}

      {chainWideSpecials.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-gray-500 mb-2">Available at every location</h2>
          <div className="flex flex-col gap-3">
            {chainWideSpecials.map((special) => (
              <SpecialCard key={special.id} special={special as any} isFavorited={favoritedIds.has(special.id)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
