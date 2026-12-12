"use client";
import { useState } from "react";
import { SITE_URL } from "@/lib/site";

type Match = { venueName: string; address: string | null; title: string; slug: string };

export default function VenueBadgeFinder() {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Match | null>(null);
  const [copied, setCopied] = useState(false);

  async function search(q: string) {
    setQuery(q);
    setSelected(null);
    if (q.trim().length < 2) {
      setMatches([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/venue-badge/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setMatches(data.specials ?? []);
    } finally {
      setLoading(false);
    }
  }

  const listingUrl = selected ? `${SITE_URL}/specials/${selected.slug}` : "";
  const snippet = selected
    ? `<a href="${listingUrl}" target="_blank" rel="noopener">\n  <img src="${SITE_URL}/badge-featured.svg" alt="Featured on LunchSpecial" width="200" height="50" />\n</a>`
    : "";

  async function copySnippet() {
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <label htmlFor="venue-badge-search" className="block text-sm font-medium mb-1">
        Your venue name
      </label>
      <input
        id="venue-badge-search"
        type="text"
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder="e.g. Nonna's Kitchen"
        className="w-full border rounded-lg px-3 py-2 mb-2"
      />

      {loading && <p className="text-sm text-gray-500">Searching…</p>}

      {!loading && query.trim().length >= 2 && matches.length === 0 && (
        <p className="text-sm text-gray-500">
          No listing found for &ldquo;{query}&rdquo;. Check the spelling, or{" "}
          <a href="/post" className="text-orange-600 hover:underline">
            add your special
          </a>{" "}
          if you&rsquo;re not listed yet.
        </p>
      )}

      {matches.length > 0 && !selected && (
        <div className="border rounded-lg divide-y">
          {matches.map((m) => (
            <button
              key={m.slug}
              type="button"
              onClick={() => setSelected(m)}
              className="w-full text-left px-3 py-2 hover:bg-gray-50"
            >
              <span className="font-medium">{m.venueName}</span>
              <span className="text-sm text-gray-500"> — {m.title}</span>
              {m.address && <span className="block text-xs text-gray-400">{m.address}</span>}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="mt-4 border border-gray-200 rounded-lg p-4 bg-white">
          <p className="text-sm text-gray-500 mb-3">
            Badge for <span className="font-medium text-gray-900">{selected.venueName}</span> — links to{" "}
            <a href={listingUrl} target="_blank" rel="noopener" className="text-orange-600 hover:underline">
              your listing
            </a>
            .
          </p>

          <div className="mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/badge-featured.svg" alt="Featured on LunchSpecial" width={200} height={50} />
          </div>

          <textarea
            readOnly
            value={snippet}
            rows={4}
            className="w-full border rounded-lg px-3 py-2 text-xs font-mono bg-gray-50"
            onFocus={(e) => e.currentTarget.select()}
          />

          <button
            type="button"
            onClick={copySnippet}
            className="mt-2 text-sm font-medium border rounded-full px-4 py-1.5 hover:bg-gray-50"
          >
            {copied ? "Copied!" : "Copy code"}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setMatches([]);
              setQuery("");
            }}
            className="mt-2 ml-2 text-sm text-gray-500 hover:underline"
          >
            Search again
          </button>
        </div>
      )}
    </div>
  );
}
