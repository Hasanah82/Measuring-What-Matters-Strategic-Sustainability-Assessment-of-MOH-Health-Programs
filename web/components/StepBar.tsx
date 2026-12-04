"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STEPS } from "@/lib/steps";

/** Profile → Assessment → Summary → Decision, shown on every page. */
export function StepBar() {
  const pathname = usePathname();

  return (
    <nav aria-label="Assessment steps" className="border-b border-slate-200 bg-white print:hidden">
      <ol className="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-4 py-3 text-sm">
        {STEPS.map((step, i) => {
          const section = "/" + step.href.split("/")[1];
          const current = pathname === section || pathname.startsWith(section + "/");
          return (
            <li key={step.href} className="flex items-center gap-1">
              {i > 0 && <span aria-hidden="true" className="px-1 text-slate-400">→</span>}
              <Link
                href={step.href}
                aria-current={current ? "step" : undefined}
                className={
                  "rounded-md px-3 py-1.5 font-medium " +
                  (current
                    ? "bg-teal-700 text-white"
                    : "text-slate-700 hover:bg-slate-100")
                }
              >
                <span className="mr-1 text-xs opacity-75">{i + 1}.</span>
                {step.label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
