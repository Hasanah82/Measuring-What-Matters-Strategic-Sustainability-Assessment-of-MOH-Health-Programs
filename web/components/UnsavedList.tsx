"use client";

import { useState } from "react";
import { unsavedAsText, type UnsavedItem } from "@/lib/unsaved";

/**
 * Shows unsaved changes so the user can review and copy them.
 * "Copy all" uses the computer's own clipboard; nothing is sent anywhere.
 */
export function UnsavedList({ items }: { items: UnsavedItem[] }) {
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const text = unsavedAsText(items);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className="mt-3 rounded-md border border-slate-300 bg-white p-3 text-slate-900">
      <p className="font-medium">Your unsaved changes</p>
      <dl className="mt-2 space-y-2">
        {items.map((i, n) => (
          <div key={n}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">{i.label}</dt>
            <dd className="whitespace-pre-wrap break-words">{i.value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={copy}
        className="mt-3 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
      >
        Copy all
      </button>
      <span role="status" className="ml-2 text-sm">
        {copied === "yes" && "Copied. Paste it somewhere safe before reloading."}
        {copied === "failed" && "Could not copy automatically. Select the text above and copy it."}
      </span>
    </div>
  );
}
