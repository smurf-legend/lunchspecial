"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MarkCheckedButton({ specialId }: { specialId: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function handleClick() {
    setSaving(true);
    const res = await fetch(`/api/admin/specials/${specialId}/checked`, { method: "PATCH" });
    setSaving(false);
    if (res.ok) router.refresh();
  }

  return (
    <button
      disabled={saving}
      onClick={handleClick}
      title="Confirms the price, hours and details are still accurate today"
      className="bg-orange-600 text-white text-xs font-medium px-3 py-1.5 rounded hover:bg-orange-700 disabled:opacity-50 shrink-0"
    >
      {saving ? "Saving..." : "Mark checked"}
    </button>
  );
}
