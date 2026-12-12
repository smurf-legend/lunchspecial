"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import SpecialCard from "@/components/SpecialCard";

type NearMeSpecial = Parameters<typeof SpecialCard>[0]["special"] & { distanceKm: number };

export default function NearMeFinder({ suburbs }: { suburbs: { name: string; slug: string }[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "denied" | "empty" | "error">("idle");
  const [results, setResults] = useState<NearMeSpecial[]>([]);

  function findNearMe() {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setStatus("denied");
      return;
    }
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/specials/near-me", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          });
          const data = await res.json();
          const specials: NearMeSpecial[] = data.specials ?? [];
          setResults(specials);
          setStatus(specials.length > 0 ? "done" : "empty");
        } catch {
          setStatus("error");
        }
      },
      () => setStatus("denied"),
      { timeout: 8000, maximumAge: 10 * 60 * 1000 }
    );
  }

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={findNearMe}
          disabled={status === "loading"}
          className="px-4 py-2 rounded-full bg-orange-600 text-white text-sm font-medium hover:bg-orange-700 disabled:opacity-60"
        >
          {status === "loading" ? "Finding deals near you…" : "📍 Find deals near me"}
        </button>

        <label className="text-sm text-gray-500 flex items-center gap-2">
          or pick your suburb
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) router.push(`/suburbs/${e.target.value}`);
            }}
            className="border rounded-lg px-2 py-1.5 text-sm text-gray-700"
          >
            <option value="" disabled>
              Choose a suburb…
            </option>
            {suburbs.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {status === "denied" && (
        <p className="text-sm text-gray-500 mt-2">
          Couldn&rsquo;t get your location — pick your suburb above instead, or browse everything below.
        </p>
      )}
      {status === "error" && (
        <p className="text-sm text-gray-500 mt-2">Something went wrong — try again, or pick your suburb above.</p>
      )}
      {status === "empty" && (
        <p className="text-sm text-gray-500 mt-2">
          No live specials within 50km of you yet — here&rsquo;s what&rsquo;s popular across Sydney instead.
        </p>
      )}

      {status === "done" && (
        <div className="mt-4">
          <h2 className="text-sm font-semibold text-gray-500 mb-2">Closest to you</h2>
          <div className="flex flex-col gap-3">
            {results.map((special) => (
              <div key={special.id}>
                <p className="text-xs text-gray-400 mb-1">{special.distanceKm} km away</p>
                <SpecialCard special={special} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
