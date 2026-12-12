import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { idFromSlug } from "@/lib/slugify";
import ClaimListingForm from "@/components/ClaimListingForm";

export default async function ClaimListingPage({ params }: { params: { id: string } }) {
  const special = await prisma.special.findUnique({
    where: { id: idFromSlug(params.id) },
    select: { id: true, title: true, venueName: true, hidden: true },
  });

  if (!special || special.hidden) notFound();

  return (
    <div className="max-w-md mx-auto bg-white p-6 rounded-lg border flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold">Claim this listing</h1>
        <p className="text-sm text-gray-500 mt-1">
          Run <strong>{special.venueName}</strong>? Let us know what's changed about "{special.title}" —
          price, hours, or anything else — and we'll update it.
        </p>
      </div>
      <ClaimListingForm specialId={special.id} />
    </div>
  );
}
