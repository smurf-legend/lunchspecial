"use client";
import { useState } from "react";
import Link from "next/link";

export default function ClaimListingForm({ specialId }: { specialId: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [company, setCompany] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await fetch("/api/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ specialId, name, email, message, company }),
    });

    setSubmitting(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      const fieldError = data?.error?.fieldErrors && (Object.values(data.error.fieldErrors) as string[][])[0]?.[0];
      setError(fieldError || data?.error || "Something went wrong sending that — mind trying again?");
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="text-center flex flex-col gap-3">
        <p className="text-lg font-semibold">Got it, thanks! 🙌</p>
        <p className="text-sm text-gray-500">We'll check this and update the listing if it checks out.</p>
        <Link href="/" className="text-orange-600 underline font-medium text-sm">
          Back to specials
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}
        aria-hidden="true"
      >
        <label>
          Company
          <input type="text" tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
        </label>
      </div>

      <div>
        <label htmlFor="claim-name" className="block text-sm font-medium mb-1">Your name</label>
        <input
          id="claim-name"
          type="text"
          required
          className="w-full border rounded px-3 py-2 text-sm"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="claim-email" className="block text-sm font-medium mb-1">Your email</label>
        <input
          id="claim-email"
          type="email"
          required
          className="w-full border rounded px-3 py-2 text-sm"
          placeholder="you@venue.com.au"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="claim-message" className="block text-sm font-medium mb-1">What's changed?</label>
        <textarea
          id="claim-message"
          className="w-full border rounded px-3 py-2 text-sm"
          rows={5}
          required
          placeholder="e.g. The price is now $18, not $15. Hours are now 11:30-2:30."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="bg-orange-600 text-white font-medium px-4 py-2 rounded hover:bg-orange-700 disabled:opacity-50"
      >
        {submitting ? "Sending..." : "Send request"}
      </button>
    </form>
  );
}
