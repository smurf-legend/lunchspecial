import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendClaimRequestEmail } from "@/lib/mail";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

const claimSchema = z.object({
  specialId: z.string().min(1),
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.string().trim().email("Enter a valid email").max(200),
  message: z.string().trim().min(1, "Let us know what's changed").max(1000),
  // Hidden field real visitors never fill in — same honeypot pattern as /api/tips.
  company: z.string().max(0).optional().or(z.literal("")),
});

// POST /api/claims — "Claim this listing" on a special's detail page. No
// verification that the submitter actually runs the venue (there's no way
// to check that here) — it lands as a pending ClaimRequest for an admin to
// read and act on by hand, same trust level as a suggested-tip submission.
export async function POST(req: NextRequest) {
  const { allowed } = await checkRateLimit(`claims:${getClientIp(req)}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!allowed) {
    return NextResponse.json({ error: "Too many submissions — try again later" }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = claimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  if (parsed.data.company) {
    // Honeypot tripped — pretend success so the bot doesn't learn anything.
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const special = await prisma.special.findUnique({
    where: { id: parsed.data.specialId },
    select: { id: true, title: true, venueName: true, hidden: true },
  });
  if (!special || special.hidden) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  const claim = await prisma.claimRequest.create({
    data: {
      specialId: special.id,
      name: parsed.data.name,
      email: parsed.data.email,
      message: parsed.data.message,
    },
  });

  await sendClaimRequestEmail({
    specialId: special.id,
    specialTitle: special.title,
    venueName: special.venueName,
    name: claim.name,
    email: claim.email,
    message: claim.message,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
