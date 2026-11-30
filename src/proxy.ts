import { NextResponse, type NextRequest } from "next/server";

// Layer 1 of 3 (SECURITY.md S6, S12): security headers, per-request CSP nonce, and a fast cookie-presence
// gate. No DB here; layouts (requireUser/requireStaff) and services (assertCan) do the real checks.

const SESSION_COOKIES = ["__Secure-roomvault.session_token", "roomvault.session_token"];
const USER_AREA = /^\/(dashboard|bookings|settings|notifications)(\/|$)/;
const STAFF_AREA = /^\/admin(\/|$)/;

function securityHeaders(res: NextResponse, csp: string) {
  const h = res.headers;
  h.set("Content-Security-Policy", csp);
  h.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  h.set("Cross-Origin-Opener-Policy", "same-origin");
  h.set("Cross-Origin-Resource-Policy", "same-origin");
  return res;
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";

  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes (timeline positions, Radix) need 'unsafe-inline'; a style nonce would disable it.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self' https://*.pusher.com wss://*.pusher.com https://challenges.cloudflare.com`,
    `frame-src https://challenges.cloudflare.com`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    ...(isDev ? [] : [`upgrade-insecure-requests`]),
  ].join("; ");

  const { pathname, search } = request.nextUrl;
  const hasSession = SESSION_COOKIES.some((n) => request.cookies.has(n));

  if (!hasSession && USER_AREA.test(pathname)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return securityHeaders(NextResponse.redirect(url), csp);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  // Staff area without any session: render the ordinary 404, indistinguishable from a missing page.
  if (!hasSession && STAFF_AREA.test(pathname)) {
    return securityHeaders(NextResponse.rewrite(new URL("/__not-found", request.url), { request: { headers: requestHeaders } }), csp);
  }

  return securityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|icon.svg|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
