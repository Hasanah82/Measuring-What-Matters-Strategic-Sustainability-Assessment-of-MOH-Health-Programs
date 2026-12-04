import { notFound } from "next/navigation";
import { DomainPage } from "@/components/DomainPage";
import { parseDomainParam } from "@/lib/steps";

export default async function AssessmentPage({ params }: PageProps<"/assessment/[domain]">) {
  const { domain } = await params;
  const n = parseDomainParam(domain);
  if (n === null) notFound();
  return <DomainPage n={n} />;
}
