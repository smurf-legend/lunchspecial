import { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SpecialCard from "@/components/SpecialCard";
import NearMeFinder from "@/components/NearMeFinder";
import { SITE_URL } from "@/lib/site";
import { specialSlug } from "@/lib/slugify";
import { getHomeSpecialsCached, getLiveSuburbsCached } from "@/lib/cachedQueries";
import { buildBreadcrumbJsonLd, buildDealListJsonLd, safeJsonLd } from "@/lib/structuredData";

// Google can't run a browser geolocation prompt, so this page's crawlable
// body is a plain, server-rendered "popular right now" list — the actual
// near-me behaviour (NearMeFinder below) is a progressive enhancement for
// real visitors on top of that, not a replacement for it.
const PAGE_SIZE = 20;
const ORDER_BY = [{ score: "desc" }, { createdAt: "desc" }] as const;

function activeWhere() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return { OR: [{ expiresAt: null }, { expiresAt: { gte: today } }] };
}

const title = "Lunch Specials Near Me in Sydney | LunchSpecial";
const description =
  "Searching for lunch specials near me? Share your location (or pick your suburb) and see the closest checked-by-hand lunch deals in Sydney right now.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/lunch-specials-near-me" },
  openGraph: { title, description, url: "/lunch-specials-near-me", siteName: "LunchSpecial", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export default async function LunchSpecialsNearMePage() {
  const where = { AND: [{ hidden: false, needsReview: false }, activeWhere()] };

  const [{ specials }, suburbs, favorites] = await Promise.all([
    getHomeSpecialsCached(where, ORDER_BY, 0, PAGE_SIZE),
    getLiveSuburbsCached(),
    (async () => {
      const session = await getServerSession(authOptions);
      const userId = (session?.user as any)?.id as string | undefined;
      return userId ? prisma.favorite.findMany({ where: { userId }, select: { specialId: true } }) : [];
    })(),
  ]);
  const favoritedIds = new Set(favorites.map((f) => f.specialId));
  const sortedSuburbs = [...suburbs].sort((a, b) => a.name.localeCompare(b.name));

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Lunch Specials Near Me", url: `${SITE_URL}/lunch-specials-near-me` },
  ]);
  const itemListJsonLd = buildDealListJsonLd({
    listName: "Lunch specials near me in Sydney",
    deals: specials.map((special) => ({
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

      <h1 className="text-xl font-bold mb-1">Lunch specials near me</h1>
      <p className="text-sm text-gray-500 mb-4">
        Share your location and we&rsquo;ll show the closest lunch specials in Sydney, checked by hand — or pick
        your suburb if you&rsquo;d rather not.
      </p>

      <NearMeFinder suburbs={sortedSuburbs} />

      <h2 className="text-sm font-semibold text-gray-500 mb-2">Popular lunch specials in Sydney right now</h2>
      <div className="flex flex-col gap-3">
        {specials.map((special) => (
          <SpecialCard
            key={special.id}
            special={special as any}
            isFavorited={favoritedIds.has(special.id)}
          />
        ))}
      </div>
    </div>
  );
}
