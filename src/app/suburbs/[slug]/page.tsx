import { getServerSession } from "next-auth";
import { Metadata } from "next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SpecialCard from "@/components/SpecialCard";
import { notFound } from "next/navigation";
import { SITE_URL } from "@/lib/site";
import { buildBreadcrumbJsonLd, buildSuburbItemListJsonLd, safeJsonLd } from "@/lib/structuredData";
import { specialSlug } from "@/lib/slugify";
import { getSuburbBySlugCached, getSuburbHasLocalSpecialCached, getSuburbSpecialsCached } from "@/lib/cachedQueries";

// "CBD" alone is ambiguous outside Sydney and reads oddly in a title or
// heading — the SEO titles doc's rule is to always display "Sydney CBD".
// The production Suburb row is still named plain "CBD" until the
// cbd/sydney merge migration is actually run, so this keeps the page
// correct in the meantime; it's a no-op once that row is renamed.
function suburbDisplayName(suburb: { name: string }): string {
  return suburb.name === "CBD" ? "Sydney CBD" : suburb.name;
}

// Lowest usable single price among the deals shown, for the title/
// description — percentage-off-only deals have no absolute price to
// compare, so they're skipped. A specialPrice of exactly 0 (a free add-on
// like "Free Soup Base with Hotpot Order", not a standalone priced deal)
// is skipped too — "Deals from $0" reads as broken, not as a bargain.
function cheapestPriced(specials: { specialPrice: number | null; priceRangeMin: number | null; title: string }[]) {
  const priced = specials
    .map((special) => ({ special, price: special.specialPrice ?? special.priceRangeMin }))
    .filter((p): p is { special: typeof specials[number]; price: number } => p.price != null && p.price > 0);
  if (priced.length === 0) return null;
  return priced.reduce((min, p) => (p.price < min.price ? p : min));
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

export default async function SuburbPage({ params }: { params: { slug: string } }) {
  const suburb = await getSuburbBySlugCached(params.slug);
  if (!suburb) notFound();

  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id as string | undefined;

  const [specials, favorites] = await Promise.all([
    getSuburbSpecialsCached(suburb.id),
    userId ? prisma.favorite.findMany({ where: { userId }, select: { specialId: true } }) : [],
  ]);
  const favoritedIds = new Set(favorites.map((f) => f.specialId));

  const name = suburbDisplayName(suburb);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name, url: `${SITE_URL}/suburbs/${suburb.slug}` },
  ]);

  const itemListJsonLd = buildSuburbItemListJsonLd({
    suburbName: name,
    deals: specials.map((special) => ({
      url: `${SITE_URL}/specials/${specialSlug(special)}`,
      name: `${special.title} at ${special.venueName}`,
    })),
  });

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }} />
      <h1 className="text-xl font-bold mb-1">Lunch specials in {name}</h1>
      <p className="text-sm text-gray-500 mb-4">{suburb.postcode}, {suburb.state}</p>
      <div className="flex flex-col gap-3">
        {specials.map((special) => (
          <SpecialCard
            key={special.id}
            special={special as any}
            contextSuburbSlug={suburb.slug}
            isFavorited={favoritedIds.has(special.id)}
          />
        ))}
        {specials.length === 0 && (
          <p className="text-gray-500 text-center py-12">
            No lunch specials in {name} yet — be the first to post one.
          </p>
        )}
      </div>
    </div>
  );
}
