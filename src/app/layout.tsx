import "./globals.css";
import { Suspense } from "react";
import Link from "next/link";
import Providers from "./providers";
import NavAuth from "@/components/NavAuth";
import LocationSearch from "@/components/LocationSearch";
import { GoogleAnalytics } from "@next/third-parties/google";
import { getCategoriesCached, getQualifyingLandingPagesCached } from "@/lib/cachedQueries";

// Leads with "lunch specials" and "near you"/"Sydney" because those are the
// actual top search queries (per the Search Console digest), not "lunch
// deals" — see the SEO titles doc. Counts are real as of 11 Dec 2026
// (558 live deals, 134 suburbs with a local special); update them here if
// they drift far from that.
const title = "Lunch Specials Near You in Sydney: 500+ Deals | LunchSpecial";
const description =
  "Today's lunch specials across Sydney, from $8 toasties to $25 hotpot buffets. 558 deals in 134+ suburbs, each checked by hand. Find one near you.";

export const metadata = {
  metadataBase: new URL("https://lunchspecial.com.au"),
  title,
  description,
  openGraph: { title, description, siteName: "LunchSpecial", type: "website" },
  twitter: { card: "summary_large_image", title, description },
  verification: {
    google: "3H9GppUjzAo1EO_QjQho5Php3072xTz5B-EaeZkkbz8",
    other: { "msvalidate.01": "70B4AE1710D721677B39FA3944956C82" },
  },
};

// Matches the brand red (#CD1C18) — the color mobile browser chrome/tab
// bars pick up around the page.
export const viewport = {
  themeColor: "#CD1C18",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Fetched here (not just on the homepage) so the cuisine dropdown can live
  // in the header search bar, which every page renders via this layout —
  // the dropdown itself only actually shows on "/" (see LocationSearch),
  // but the data has to be available wherever the client component mounts.
  const categories = await getCategoriesCached();
  // Only the price tiers, not all ten landing pages — the footer is a
  // persistent nav aid on every page, not the full discovery block the
  // homepage already shows (see page.tsx); the weekday pages are reachable
  // from there, the /suburbs directory and the sitemap.
  const footerLandingPages = (await getQualifyingLandingPagesCached()).filter((p) => p.kind === "price");
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900">
        <Providers>
          {/* Sticky only from sm up — now that the header also carries the
              search bar (two rows, not one), staying pinned on mobile ate a
              disproportionate chunk of the viewport while scrolling a
              special's details. Desktop has room to spare, so it stays
              pinned there. transform-gpu forces the sticky header onto its
              own GPU-composited layer — without it, some WebKit-based
              in-app browsers (e.g. the WhatsApp/Instagram in-app browser)
              fail to repaint it correctly after scrolling to the bottom and
              back up, leaving a stuck gray rectangle until the page is
              reloaded. */}
          <header className="bg-orange-600 text-white sm:sticky sm:top-0 z-10 shadow transform-gpu">
            <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
              <Link href="/" className="text-xl font-bold">LunchSpecial</Link>
              <nav className="flex flex-wrap gap-x-3 gap-y-1.5 text-sm font-medium items-center">
                <Link href="/">Specials</Link>
                <Link href="/lunch-specials-near-me">Near Me</Link>
                <Link href="/table-talk">Table Talk</Link>
                <Link href="/post">Add a Special</Link>
                <NavAuth />
              </nav>
            </div>
            {/* Suspense boundary because LocationSearch reads useSearchParams()
                client-side — without it, every page using this layout (not
                just the homepage, which was already dynamic from reading
                searchParams server-side) would be forced out of static
                rendering just to show the search bar. */}
            <div className="max-w-5xl mx-auto px-4 pb-3">
              <Suspense fallback={<div className="h-[42px]" />}>
                <LocationSearch categories={categories} />
              </Suspense>
            </div>
          </header>
          <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
          {/* text-gray-500, not -400: Lighthouse flagged gray-400-on-white
              as failing WCAG AA contrast (ratio ~2.5:1, needs 4.5:1). */}
          <footer className="max-w-5xl mx-auto px-4 py-6 text-sm text-gray-500 flex flex-wrap gap-4">
            <span>© {new Date().getFullYear()} LunchSpecial</span>
            <Link href="/suburbs" className="hover:text-gray-600">
              Browse by Suburb
            </Link>
            <Link href="/christmas-lunch-specials" className="hover:text-gray-600">
              Christmas Lunch Specials
            </Link>
            {footerLandingPages.map((p) => (
              <Link key={p.slug} href={`/deals/${p.slug}`} className="hover:text-gray-600">
                Lunch {p.label}
              </Link>
            ))}
            <Link href="/privacy" className="hover:text-gray-600">
              Privacy Policy
            </Link>
          </footer>
        </Providers>
      </body>
      {process.env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />}
    </html>
  );
}
