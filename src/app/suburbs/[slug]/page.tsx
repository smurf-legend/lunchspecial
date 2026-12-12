import { getServerSession } from "next-auth";
import { Metadata } from "next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SpecialCard from "@/components/SpecialCard";
import { notFound } from "next/navigation";
import { SITE_URL } from "@/lib/site";
import { buildBreadcrumbJsonLd, buildDealListJsonLd, safeJsonLd } from "@/lib/structuredData";
import { specialSlug } from "@/lib/slugify";
import {
  getSuburbBySlugCached,
  getSuburbHasLocalSpecialCached,
  getSuburbSpecialsCached,
  getNearbySuburbsCached,
  getSuburbsBySlugsCached,
} from "@/lib/cachedQueries";
import { SUBURB_DISPLAY_NAMES, SUBURB_INTROS } from "@/lib/suburbContent";
import { isExpired } from "@/lib/dealStatus";
import { formatPrice } from "@/lib/dealSeo";
import NewsletterSignup from "@/components/NewsletterSignup";
import Link from "next/link";

// "CBD" alone is ambiguous outside Sydney and reads oddly in a title or
// heading — the SEO titles doc's rule is to always display "Sydney CBD".
// The production Suburb row is still named plain "CBD" until the
// cbd/sydney merge migration is actually run, so this keeps the page
// correct in the meantime; it's a no-op once that row is renamed.
function suburbDisplayName(suburb: { name: string; slug: string }): string {
  if (suburb.name === "CBD") return "Sydney CBD";
  return SUBURB_DISPLAY_NAMES[suburb.slug] ?? suburb.name;
}

// Lowest usable single price among the deals shown, for the title/
// description — percentage-off-only deals have no absolute price to
// compare, so they're skipped. A specialPrice of exactly 0 (a free add-on
// like "Free Soup Base with Hotpot Order", not a standalone priced deal)
// is skipped too — "Deals from $0" reads as broken, not as a bargain.
function pricedList<T extends { specialPrice: number | null; priceRangeMin: number | null }>(specials: T[]) {
  return specials
    .map((special) => ({ special, price: special.specialPrice ?? special.priceRangeMin }))
    .filter((p): p is { special: T; price: number } => p.price != null && p.price > 0);
}

function cheapestPriced(specials: { specialPrice: number | null; priceRangeMin: number | null; title: string }[]) {
  const priced = pricedList(specials);
  if (priced.length === 0) return null;
  return priced.reduce((min, p) => (p.price < min.price ? p : min));
}

// One-line generated intro for suburbs with no curated copy in
// suburbContent.ts — just enough to be useful (how many deals, roughly
// what they cost), not a placeholder paragraph.
function generatedIntro(name: string, specials: { specialPrice: number | null; priceRangeMin: number | null }[]) {
  const count = specials.length;
  if (count === 0) return null;
  const priced = pricedList(specials);
  if (priced.length === 0) {
    return `${count} lunch special${count === 1 ? "" : "s"} in ${name} right now, each checked by hand.`;
  }
  const min = Math.min(...priced.map((p) => p.price));
  const max = Math.max(...priced.map((p) => p.price));
  const range = min === max ? formatPrice(min) : `${formatPrice(min)} to ${formatPrice(max)}`;
  return `${count} lunch special${count === 1 ? "" : "s"} in ${name} right now, from ${range}, each checked by hand.`;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const suburb = await getSuburbBySlugCached(params.slug);
  if (!suburb) return {};

  const canonical = `/suburbs/${suburb.slug}`;

  // A suburb with no locally-posted special still renders a page (chain-wide
  // deals like Rashays show up everywhere), but that body content is
  // identical across every other suburb without a local listing — indexing
  // it just duplicates thousands of near-identical pages. noindex until it
  // earns its first real local special; follow stays true so link equity
  // still flows through to pages that are worth indexing.
  const [specials, hasLocalSpecial] = await Promise.all([
    getSuburbSpecialsCached(suburb.id),
    getSuburbHasLocalSpecialCached(suburb.id),
  ]);

  const count = specials.length;
  const cheapest = cheapestPriced(specials);
  const name = suburbDisplayName(suburb);

  let title: string;
  let description: string;

  if (count === 0) {
    title = `${name} Lunch Specials | LunchSpecial`;
    description = `Lunch specials in ${name} ${suburb.postcode}, checked by hand. New deals are added as they're posted.`;
  } else if (count === 1 && cheapest) {
    title = `${name} Lunch Special: ${cheapest.special.title} $${cheapest.price.toFixed(2)}`;
    description = `1 lunch special in ${name} ${suburb.postcode} right now: ${cheapest.special.title.toLowerCase()} from $${cheapest.price.toFixed(
      2
    )}. Prices, days and menu, checked by hand.`;
  } else if (cheapest) {
    const minWhole = Math.floor(cheapest.price);
    title = `${name} Lunch Specials: ${count} Deals from $${minWhole} | LunchSpecial`;
    if (title.length > 60) title = `${name} Lunch Specials: ${count} Deals from $${minWhole}`;
    description = `${count} lunch specials in ${name} ${suburb.postcode} right now, from $${cheapest.price.toFixed(
      2
    )} ${cheapest.special.title.toLowerCase()}. Prices, days and menus for each deal, checked by hand.`;
  } else {
    // count > 0 but every deal is percentage-off-only, so there's no price to lead with.
    title = `${name} Lunch Specials: ${count} Deals | LunchSpecial`;
    description = `${count} lunch specials in ${name} ${suburb.postcode} right now. Prices, days and menus for each deal, checked by hand.`;
  }

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, siteName: "LunchSpecial", type: "website" },
    twitter: { card: "summary_large_image", title, description },
    robots: hasLocalSpecial ? undefined : { index: false, follow: true },
  };
}

// Active deals first (newest/highest-scored within that), expired last —
// a suburb page mixing both in score order meant a dead deal could outrank
// a live one near the top. Stable within each group: Array.prototype.sort
// is stable in Node/V8, so ties keep the score/createdAt order the query
// already applied.
function activeFirst<T extends { expiresAt: Date | string | null }>(specials: T[]): T[] {
  return [...specials].sort((a, b) => Number(isExpired(a.expiresAt)) - Number(isExpired(b.expiresAt)));
}

const NEARBY_COUNT = 4;

export default async function SuburbPage({ params }: { params: { slug: string } }) {
  const suburb = await getSuburbBySlugCached(params.slug);
  if (!suburb) notFound();

  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id as string | undefined;

  const curated = SUBURB_INTROS[suburb.slug];

  const [allSpecials, favorites, nearbyCurated, nearbyGenerated] = await Promise.all([
    getSuburbSpecialsCached(suburb.id),
    userId ? prisma.favorite.findMany({ where: { userId }, select: { specialId: true } }) : [],
    curated ? getSuburbsBySlugsCached(curated.nearby) : Promise.resolve([]),
    !curated && suburb.latitude != null && suburb.longitude != null
      ? getNearbySuburbsCached(suburb.id, suburb.latitude, suburb.longitude, NEARBY_COUNT)
      : Promise.resolve([]),
  ]);
  const favoritedIds = new Set(favorites.map((f) => f.specialId));

  const name = suburbDisplayName(suburb);
  const intro = curated?.intro ?? generatedIntro(name, allSpecials);
  const nearby = curated ? nearbyCurated : nearbyGenerated;

  // Chain-wide deals (e.g. Chargrill Charlie's "All Stores") show on every
  // suburb page identically — split into their own strip at the bottom so
  // the top of the page leads with venues actually local to this suburb.
  const localSpecials = activeFirst(allSpecials.filter((s) => !s.chainWide));
  const chainWideSpecials = activeFirst(allSpecials.filter((s) => s.chainWide));

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name, url: `${SITE_URL}/suburbs/${suburb.slug}` },
  ]);

  const itemListJsonLd = buildDealListJsonLd({
    listName: `Lunch specials in ${name}`,
    deals: allSpecials.map((special) => ({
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
      <h1 className="text-xl font-bold mb-1">Lunch specials in {name}</h1>
      <p className="text-sm text-gray-500 mb-4">{suburb.postcode}, {suburb.state}</p>
      {intro && <p className="text-sm text-gray-700 mb-4 leading-relaxed">{intro}</p>}
      <div className="flex flex-col gap-3">
        {localSpecials.map((special) => (
          <SpecialCard
            key={special.id}
            special={special as any}
            contextSuburbSlug={suburb.slug}
            isFavorited={favoritedIds.has(special.id)}
          />
        ))}
        {allSpecials.length === 0 && (
          <p className="text-gray-500 text-center py-12">
            No lunch specials in {name} yet — be the first to post one.
          </p>
        )}
      </div>

      {chainWideSpecials.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-gray-500 mb-2">Available at every location</h2>
          <div className="flex flex-col gap-3">
            {chainWideSpecials.map((special) => (
              <SpecialCard
                key={special.id}
                special={special as any}
                contextSuburbSlug={suburb.slug}
                isFavorited={favoritedIds.has(special.id)}
              />
            ))}
          </div>
        </div>
      )}

      {nearby.length > 0 && (
        <div className="mt-8 pt-4 border-t border-gray-200">
          <h2 className="text-sm font-semibold text-gray-500 mb-2">Lunch specials nearby</h2>
          <div className="flex flex-wrap gap-2">
            {nearby.map((n) => (
              <Link
                key={n.slug}
                href={`/suburbs/${n.slug}`}
                className="text-sm px-3 py-1.5 rounded-full border border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                {SUBURB_DISPLAY_NAMES[n.slug] ?? n.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <NewsletterSignup className="mt-8" />
    </div>
  );
}
