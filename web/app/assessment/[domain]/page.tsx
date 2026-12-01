import Link from "next/link";
import { notFound } from "next/navigation";
import { Placeholder } from "@/components/Placeholder";
import { DOMAIN_NUMBERS } from "@/lib/steps";

export default async function AssessmentPage({
  params,
}: PageProps<"/assessment/[domain]">) {
  const { domain } = await params;
  const n = Number(domain);
  if (!DOMAIN_NUMBERS.includes(n as (typeof DOMAIN_NUMBERS)[number])) notFound();

  return (
    <Placeholder title={`Step 2: Sustainability assessment, domain ${n} of 5`}>
      <nav aria-label="Domains" className="mt-6">
        <ul className="flex flex-wrap gap-2 text-sm">
          {DOMAIN_NUMBERS.map((d) => (
            <li key={d}>
              <Link
                href={`/assessment/${d}`}
                aria-current={d === n ? "page" : undefined}
                className={
                  "inline-block rounded-md border px-3 py-1.5 " +
                  (d === n
                    ? "border-teal-700 bg-teal-50 font-semibold text-teal-900"
                    : "border-slate-300 bg-white hover:bg-slate-100")
                }
              >
                Domain {d}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Placeholder>
  );
}
