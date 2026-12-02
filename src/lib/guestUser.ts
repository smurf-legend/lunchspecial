import { prisma } from "@/lib/prisma";

// Shared system account that owns every guest (no-account) submission.
// It has no password, so nobody can log in as it, which is what stops guests
// from editing their posts afterwards. Created on first use.
const GUEST_EMAIL = "guest@lunchspecial.com.au";
const GUEST_NAME = "Guest";

export async function getGuestUserId(): Promise<string> {
  const user = await prisma.user.upsert({
    where: { email: GUEST_EMAIL },
    update: {},
    create: { email: GUEST_EMAIL, name: GUEST_NAME },
    select: { id: true },
  });
  return user.id;
}
