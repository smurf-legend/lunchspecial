import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bustSpecialsCache } from "@/lib/bustCache";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user || role !== "admin") return null;
  return session;
}

// PATCH /api/admin/specials/[id]/checked — the "Mark checked" action from
// the monthly accuracy sweep (/kitchen/stale-check) and from the regular
// admin listing/edit screens. Sets lastCheckedAt to now; no body needed.
export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const special = await prisma.special.update({
    where: { id: params.id },
    data: { lastCheckedAt: new Date() },
  });

  bustSpecialsCache();
  return NextResponse.json({ special });
}
