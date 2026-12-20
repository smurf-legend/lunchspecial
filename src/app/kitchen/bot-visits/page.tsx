import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export default async function BotVisitsPage() {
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

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 30);
  since.setUTCHours(0, 0, 0, 0);

  const [byBot, topPaths] = await Promise.all([
    prisma.botVisit.groupBy({
      by: ["bot"],
      where: { date: { gte: since } },
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } },
    }),
    prisma.botVisit.groupBy({
      by: ["path"],
      where: { date: { gte: since } },
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } },
      take: 20,
    }),
  ]);

  const total = byBot.reduce((sum, b) => sum + (b._sum.count ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">AI bot visits</h1>
        <p className="text-sm text-gray-500">Last 30 days · {total} hit{total === 1 ? "" : "s"} total</p>
      </div>

      <section>
        <h2 className="font-bold text-lg mb-3">By bot</h2>
        <div className="bg-white rounded-lg border divide-y">
          {byBot.map((b) => (
            <div key={b.bot} className="flex justify-between p-3 text-sm">
              <span className="font-medium">{b.bot}</span>
              <span className="text-gray-500">{b._sum.count ?? 0} hits</span>
            </div>
          ))}
          {byBot.length === 0 && (
            <p className="text-gray-400 text-sm p-4">No bot visits recorded yet.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-bold text-lg mb-3">Top pages crawled</h2>
        <div className="bg-white rounded-lg border divide-y">
          {topPaths.map((p) => (
            <div key={p.path} className="flex justify-between gap-4 p-3 text-sm">
              <span className="font-mono text-xs text-gray-700 truncate">{p.path}</span>
              <span className="text-gray-500 shrink-0">{p._sum.count ?? 0} hits</span>
            </div>
          ))}
          {topPaths.length === 0 && (
            <p className="text-gray-400 text-sm p-4">No bot visits recorded yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
