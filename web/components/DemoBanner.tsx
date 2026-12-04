"use client";

import { DEMO_BANNER } from "@/lib/demo";
import { useAssessment } from "./AssessmentProvider";

/** Shown on every page while the fictional PeKa Sihat demo is loaded. */
export function DemoBanner() {
  const { snap } = useAssessment();
  if (!snap.record?.isDemo) return null;
  return (
    <p
      role="note"
      className="print:hidden border-b-2 border-violet-400 bg-violet-100 px-4 py-2 text-center text-sm font-semibold text-violet-950"
    >
      {DEMO_BANNER}
    </p>
  );
}
