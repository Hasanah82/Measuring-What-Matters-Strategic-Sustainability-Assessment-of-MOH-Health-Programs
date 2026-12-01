/**
 * The Content Security Policy (CSP) for the app.
 *
 * It tells the browser: this app may only load things from, and send
 * things to, its own website ('self'). No outside addresses, analytics,
 * fonts or scripts. See SYSTEM_DESIGN.md section 5.
 *
 * Scripts and styles must carry a fresh random "nonce" (a one-time
 * password) that changes on every page visit, so injected code cannot run.
 */
export function buildCsp(nonce: string, isDev: boolean): string {
  const directives = [
    // Anything not listed below: own website only.
    "default-src 'self'",
    // Scripts: own website, and only if they carry this visit's nonce.
    // 'unsafe-eval' is added in local development only (React debugging needs it).
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Styles: own website, and inline styles only with this visit's nonce.
    // Local development allows inline styles so hot reloading works.
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // Where the app may send or fetch data: own website only.
    "connect-src 'self'",
    // Images: own website, plus images made inside the browser itself.
    "img-src 'self' blob: data:",
    // Fonts: own website only (no Google Fonts or other outside fonts).
    "font-src 'self'",
    // No plug-ins (Flash, Java and the like).
    "object-src 'none'",
    // Stops injected code from changing where links point.
    "base-uri 'self'",
    // Forms may only submit to the app itself.
    "form-action 'self'",
    // No other website may show this app inside a frame.
    "frame-ancestors 'none'",
    // Always use the secure (https) version of any address.
    "upgrade-insecure-requests",
  ];
  return directives.join("; ");
}
