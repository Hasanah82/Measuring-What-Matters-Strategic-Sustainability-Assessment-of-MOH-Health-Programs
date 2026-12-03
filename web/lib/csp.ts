/**
 * The Content Security Policy (CSP) for the app.
 *
 * It tells the browser: this app may only load things from, and connect
 * to, its own website ('self'). No outside addresses, analytics, fonts,
 * scripts or frames. See SYSTEM_DESIGN.md section 5.
 *
 * Inline scripts and styles must carry a nonce: a random security token
 * made fresh for each page (HTML document) the server sends. Next.js adds
 * it to its own scripts, so code injected into the page cannot run.
 */
export function buildCsp(nonce: string, isDev: boolean): string {
  const directives = [
    // Anything not listed below: own website only.
    "default-src 'self'",
    // Scripts: files from the app's own website, or inline scripts with
    // this page's nonce. No 'strict-dynamic', so a trusted script cannot
    // pull in scripts from other websites.
    // 'unsafe-eval' is added in local development only (React debugging needs it).
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ""}`,
    // Styles: own website, and inline styles only with this page's nonce.
    // Local development allows inline styles so hot reloading works.
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // Where the app may send or fetch data: own website only.
    "connect-src 'self'",
    // Images: own website, plus images made inside the browser itself.
    "img-src 'self' blob: data:",
    // Fonts: own website only (no Google Fonts or other outside fonts).
    "font-src 'self'",
    // Audio/video, background workers and the app manifest: own website only.
    "media-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    // No plug-ins (Flash, Java and the like).
    "object-src 'none'",
    // No frames inside the app, and no website may frame the app.
    "frame-src 'none'",
    "frame-ancestors 'none'",
    // Injected code cannot change where relative links point.
    "base-uri 'none'",
    // Forms may not submit anywhere, not even to the app's own server.
    // Assessment forms in later tickets save inside the browser only.
    "form-action 'none'",
    // Live site: always use the secure (https) version of any address.
    // Not used in local development, which runs on plain http.
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];
  return directives.join("; ");
}
