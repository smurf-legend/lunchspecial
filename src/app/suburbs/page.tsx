import { Metadata } from "next";
import Link from "next/link";
import { getLiveSuburbsCached } from "@/lib/cachedQueries";
import { SUBURB_DISPLAY_NAMES } from "@/lib/suburbContent";
import { SITE_URL } from "@/lib/site";
import { buildBreadcrumbJsonLd, buildLinkListJsonLd, safeJsonLd } from "@/lib/structuredData";

const title = "Lunch Specials by Suburb in Sydney | LunchSpecial";
const description =
  "Browse Sydney lunch specials by suburb: the CBD, Surry Hills, Parramatta, Chatswood and every other suburb with a live deal, each checked by hand.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/suburbs" },
  openGraph: { title, description, url: "/suburbs", siteName: "LunchSpecial", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

function suburbDisplayName(suburb: { name: string; slug: string }): string {
  if (suburb.name === "CBD") return "Sydney CBD";
  return SUBURB_DISPLAY_NAMES[suburb.slug] ?? suburb.name;
}

export default async function SuburbsDirectoryPage() {
  const suburbs = await getLiveSuburbsCached();
  const sorted = [...suburbs].sort((a, b) =>
    suburbDisplayName(a).localeCompare(suburbDisplayName(b))
  );

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Suburbs", url: `${SITE_URL}/suburbs` },
  ]);
  const itemListJsonLd = buildLinkListJsonLd({
    listName: "Lunch specials by suburb",
    items: sorted.map((suburb) => ({
      url: `${SITE_URL}/suburbs/${suburb.slug}`,
      name: suburbDisplayName(suburb),
    })),
  });

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }} />
      <h1 className="text-xl font-bold mb-1">Lunch specials by suburb</h1>
      <p className="text-sm text-gray-500 mb-4">
        {sorted.length} suburbs with a live lunch special right now.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {sorted.map((suburb) => (
          <Link
            key={suburb.slug}
            href={`/suburbs/${suburb.slug}`}
            className="flex items-baseline justify-between gap-2 text-sm px-3 py-2 rounded border border-gray-200 text-gray-700 hover:bg-gray-50"
          >
            <span>{suburbDisplayName(suburb)}</span>
            <span className="text-gray-400 text-xs">{suburb.dealCount}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
