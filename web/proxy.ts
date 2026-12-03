import { NextRequest, NextResponse } from "next/server";
import { buildCsp } from "./lib/csp";

/**
 * Runs before each page (HTML document) is sent. It makes a fresh random
 * security token (nonce) for that page and attaches the Content Security
 * Policy header. It does not read, receive, log or store any request body
 * or assessment data.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, process.env.NODE_ENV === "development");

  // Next.js reads the nonce from this request header and adds it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Every request, including prefetches, except the app's built files and
  // icon (fixed files that contain no page). No exceptions by header.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
