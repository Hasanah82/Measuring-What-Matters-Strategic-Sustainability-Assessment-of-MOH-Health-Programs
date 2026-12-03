"use client";

import { useState } from "react";
import { unsavedAsText, type UnsavedItem } from "@/lib/unsaved";

/**
 * Shows unsaved changes so the user can review and copy them.
 * "Copy all" puts the text on this computer's clipboard. The app sends
 * nothing anywhere, but the operating system may sync the clipboard to
 * the user's other devices.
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
        {copied === "yes" &&
          "Copied to this computer's clipboard. Paste it somewhere safe before reloading. (Some computers sync the clipboard to other devices.)"}
        {copied === "failed" && "Could not copy automatically. Select the text above and copy it."}
      </span>
    </div>
  );
}
