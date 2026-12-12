"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ClaimStatusButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function markResolved() {
    setBusy(true);
    const res = await fetch(`/api/admin/claims/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "resolved" }),
    });
    setBusy(false);
    if (res.ok) router.refresh();
  }

  return (
    <button
      disabled={busy}
      onClick={markResolved}
      title="I've actioned this (or decided not to) — clears it from the pending list"
      className="bg-orange-600 text-white text-xs font-medium px-3 py-1.5 rounded hover:bg-orange-700 disabled:opacity-50 shrink-0"
    >
      {busy ? "Saving..." : "Mark resolved"}
    </button>
  );
}
