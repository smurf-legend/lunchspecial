"use client";

import { useEffect, useRef } from "react";

// Renders nothing until NEXT_PUBLIC_BEEHIIV_FORM_ID is set — Clark hasn't
// wired up the real form id in Vercel yet. Once it is (no code change
// needed), Beehiiv's v3 loader script finds the script tag below by its
// data-beehiiv-form attribute and, for an inline-type form, inserts the
// rendered form as that script tag's next DOM sibling — so the form
// appears exactly where this component renders, nowhere else.
//
// The script tag is inserted imperatively (document.createElement +
// appendChild) instead of as JSX, on purpose: a JSX <script src async>
// gets hoisted into <head> by React's built-in resource deduplication,
// and next/script always re-appends its script element to the end of
// <body>. Both break Beehiiv's sibling-insertion positioning and move the
// form away from this box (confirmed locally with both before landing on
// this approach).
function BeehiivForm({ formId }: { formId: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container || container.querySelector("script[data-beehiiv-form]")) return;

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://subscribe-forms.beehiiv.com/v3/loader.js";
    script.setAttribute("data-beehiiv-form", formId);
    container.appendChild(script);
  }, [formId]);

  return <div ref={ref} />;
}

export default function NewsletterSignup({ className = "" }: { className?: string }) {
  const formId = process.env.NEXT_PUBLIC_BEEHIIV_FORM_ID;
  if (!formId) return null;

  return (
    <div className={`bg-white border border-gray-200 rounded-lg p-4 ${className}`}>
      <p className="font-semibold text-sm mb-1">Get the best lunch deals in your inbox</p>
      <p className="text-sm text-gray-500 mb-3">
        A weekly email with the best new lunch specials in Sydney. No spam, unsubscribe anytime.
      </p>
      <BeehiivForm formId={formId} />
    </div>
  );
}
