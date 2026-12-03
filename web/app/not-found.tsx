import Link from "next/link";

/**
 * Our own "not found" page. Next.js's built-in one uses inline styles,
 * which the strict security policy (rightly) blocks.
 */
export default function NotFound() {
  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">Page not found</h1>
      <p className="mt-3 text-slate-600">
        This page does not exist.{" "}
        <Link href="/" className="text-teal-800 underline">
          Go to Home
        </Link>
      </p>
    </section>
  );
}
