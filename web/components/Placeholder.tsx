/** An empty page: its title and "Coming soon". Filled in by later tickets. */
export function Placeholder({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
      <p className="mt-3 text-slate-600">Coming soon.</p>
      {children}
    </section>
  );
}
