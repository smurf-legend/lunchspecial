import { Metadata } from "next";
import VenueBadgeFinder from "@/components/VenueBadgeFinder";

// Not indexed — this is a utility page for venues already listed on the
// site, not something worth surfacing in search results for "lunchspecial
// badge" or similar.
export const metadata: Metadata = {
  title: "Get Your Featured Badge | LunchSpecial",
  robots: { index: false, follow: true },
};

export default function VenueBadgePage() {
  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Get your &ldquo;Featured on LunchSpecial&rdquo; badge</h1>
      <p className="text-sm text-gray-500 mb-4">
        Free for any venue listed on LunchSpecial. Add the badge to your website or socials to link back to your
        listing — no tracking scripts, just an image and a link.
      </p>

      <VenueBadgeFinder />
    </div>
  );
}
