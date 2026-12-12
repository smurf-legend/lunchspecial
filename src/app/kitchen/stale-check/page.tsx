import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import MarkCheckedButton from "@/components/MarkCheckedButton";

const STALE_DAYS = 60;

export default async function StaleCheckPage() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;

  if (!session?.user) {
    return (
      <div className="max-w-md mx-auto bg-white p-6 rounded-lg border text-center">
        <p className="mb-3">You need to be logged in to view this page.</p>
        <Link href="/login" className="text-orange-600 underline font-medium">
          Log in
        </Link>
      </div>
    );
  }

  if (role !== "admin") {
    return (
      <div className="max-w-md mx-auto bg-white p-6 rounded-lg border text-center">
        <p>You don't have access to the admin panel.</p>
      </div>
    );
  }

  const cutoff = new Date(Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000);

  const specials = await prisma.special.findMany({
    where: { hidden: false, OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: cutoff } }] },
    orderBy: [{ lastCheckedAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }],
    include: { suburbs: { include: { suburb: true } } },
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Accuracy sweep</h1>
        <p className="text-sm text-gray-500">
          {specials.length} listing{specials.length === 1 ? "" : "s"} not confirmed in the last {STALE_DAYS} days
          — never checked, or last checked before {cutoff.toLocaleDateString("en-AU")}. Open each one, confirm
          the price/hours are still right (fix anything that's changed), then "Mark checked" to clear it.
        </p>
      </div>

      <div className="bg-white rounded-lg border divide-y">
        {specials.map((special) => (
          <div key={special.id} className="flex items-center justify-between flex-wrap p-3 text-sm gap-3">
            <div>
              <Link
                href={`/kitchen/specials/${special.id}/edit`}
                className="font-medium hover:text-orange-600"
              >
                {special.title}
              </Link>
              <p className="text-gray-500 text-xs">
                {special.venueName} ·{" "}
                {special.chainWide
                  ? "All Stores"
                  : special.suburbs[0]?.suburb.name ?? "no suburb"}{" "}
                ·{" "}
                {special.lastCheckedAt
                  ? `Last checked ${special.lastCheckedAt.toLocaleDateString("en-AU")}`
                  : "Never checked"}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Link
                href={`/kitchen/specials/${special.id}/edit`}
                className="text-gray-700 text-xs font-medium border rounded px-3 py-1.5 hover:bg-gray-50 shrink-0"
              >
                Edit
              </Link>
              <MarkCheckedButton specialId={special.id} />
            </div>
          </div>
        ))}
        {specials.length === 0 && (
          <p className="text-gray-400 text-sm p-4">Everything's been checked in the last {STALE_DAYS} days.</p>
        )}
      </div>
    </div>
  );
}
