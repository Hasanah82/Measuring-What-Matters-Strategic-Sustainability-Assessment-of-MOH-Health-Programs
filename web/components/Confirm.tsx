"use client";

import { useEffect, useId, useRef } from "react";

/**
 * An "Are you sure?" box shown on the page before anything is replaced,
 * deleted or discarded. Escape cancels. When it closes, focus goes back
 * to the button that opened it.
 */
export function Confirm({
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    heading.current?.focus();
    return () => {
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-desc`}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
      className="mt-4 rounded-md border-2 border-red-300 bg-red-50 p-4 text-slate-900"
    >
      <h3 id={`${id}-title`} ref={heading} tabIndex={-1} className="font-semibold">
        {title}
      </h3>
      <div id={`${id}-desc`} className="mt-1 text-sm">
        {children}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-md bg-red-800 px-4 py-2 text-sm font-medium text-white hover:bg-red-900"
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
