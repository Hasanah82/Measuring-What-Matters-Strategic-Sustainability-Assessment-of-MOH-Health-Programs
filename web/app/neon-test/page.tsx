/**
 * PRACTICE PAGE ONLY (branch `neon-exercise`, never merged to main).
 *
 * Shows whether the app's server can reach the Neon test database.
 * It runs one harmless query (the database's current time) and sends
 * NO assessment data. It takes no input from the visitor.
 *
 * It uses Neon's HTTPS query service with the built-in `fetch`, so no
 * new package is added. The connection string comes from the
 * DATABASE_URL setting in Vercel and is never sent to the browser.
 * Errors are shown as a generic message only (SYSTEM_DESIGN.md section 5).
 */

type Check = { ok: true; time: string } | { ok: false; reason: string };

async function checkNeon(): Promise<Check> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return { ok: false, reason: "DATABASE_URL is not set in Vercel." };
  }

  let host: string;
  try {
    host = new URL(connectionString).hostname;
  } catch {
    return { ok: false, reason: "DATABASE_URL is not a valid address." };
  }

  // Neon answers on its "api." address; older projects also answer on the
  // database address itself. Try both.
  const endpoints = [
    `https://${host.replace(/^[^.]+\./, "api.")}/sql`,
    `https://${host}/sql`,
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Neon-Connection-String": connectionString,
        },
        body: JSON.stringify({ query: "select now() as time", params: [] }),
        cache: "no-store",
      });
      if (!response.ok) continue;
      const data = (await response.json()) as { rows?: { time?: unknown }[] };
      const time = data.rows?.[0]?.time;
      if (time !== undefined) return { ok: true, time: String(time) };
    } catch {
      // Try the next address.
    }
  }
  return { ok: false, reason: "Could not reach the Neon database." };
}

export default async function NeonTestPage() {
  const result = await checkNeon();

  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">
        Neon connection test (practice only)
      </h1>
      {result.ok ? (
        <p className="mt-3 text-lg text-teal-800">
          Connected to Neon ✓ Database time: {result.time}
        </p>
      ) : (
        <p className="mt-3 text-lg text-red-700">
          Not connected ✗ {result.reason}
        </p>
      )}
      <p className="mt-3 text-slate-600">
        This page only checks the connection. No assessment data is sent or
        stored.
      </p>
    </section>
  );
}
