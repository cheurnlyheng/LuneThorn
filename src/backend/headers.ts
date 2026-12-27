// Shared by the local server, static Pages export and Pages Functions.
export const responseHeaders = {
  "Content-Security-Policy":
    "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;
