import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import ClaimStatusButton from "@/components/ClaimStatusButton";

export default async function ClaimsPage() {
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

  const claims = await prisma.claimRequest.findMany({
    orderBy: { createdAt: "desc" },
    include: { special: { select: { id: true, title: true, venueName: true } } },
  });

  const pending = claims.filter((c) => c.status === "pending");
  const resolved = claims.filter((c) => c.status !== "pending");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Claim requests</h1>
        <p className="text-sm text-gray-500">
          Venues asking to update their own listing's price or hours — not verified as the actual venue,
          so check before changing anything. Edit the listing directly, then mark resolved.
        </p>
      </div>

      <div className="bg-white rounded-lg border divide-y">
        {pending.map((c) => (
          <div key={c.id} className="flex items-start justify-between flex-wrap p-3 text-sm gap-3">
            <div className="min-w-0">
              <Link
                href={`/kitchen/specials/${c.special.id}/edit`}
                className="font-medium hover:text-orange-600"
              >
                {c.special.venueName} — {c.special.title}
              </Link>
              <p className="whitespace-pre-line mt-1">{c.message}</p>
              <p className="text-gray-400 text-xs mt-1">
                {c.name} ({c.email}) · {c.createdAt.toLocaleString()}
              </p>
            </div>
            <ClaimStatusButton id={c.id} />
          </div>
        ))}
        {pending.length === 0 && (
          <p className="text-gray-400 text-sm p-4">No pending claim requests right now.</p>
        )}
      </div>

      {resolved.length > 0 && (
        <details className="bg-white rounded-lg border">
          <summary className="p-3 text-sm font-medium cursor-pointer">
            Resolved ({resolved.length})
          </summary>
          <div className="divide-y border-t">
            {resolved.map((c) => (
              <div key={c.id} className="flex items-center justify-between flex-wrap p-3 text-sm gap-3">
                <p className="text-gray-500 line-clamp-1">
                  {c.special.venueName} — {c.message}
                </p>
                <span className="text-xs font-medium px-2 py-0.5 rounded shrink-0 bg-gray-100 text-gray-500">
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
