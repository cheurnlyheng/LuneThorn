// Only the protected Vercel preview can reach the private application API.
// Forward the app cookie only. Vercel sign-in and bypass cookies stay here.
const tokenName = "__Secure-lunethorn.session_token=";
export default async function relay(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const origin = process.env.LUNETHORN_API_ORIGIN;
  const secret = process.env.LUNETHORN_PROXY_SECRET;
  if (!origin || !secret)
    return res.status(503).json({ error: "API is not configured." });
  const route = req.query.route;
  if (
    typeof route !== "string" ||
    !/^[a-z]+(?:\/[a-z0-9-]+)*(?:\.pcm)?$/.test(route)
  )
    return res.status(404).json({ error: "Unknown route." });
  const media = route.startsWith("media/");
  if (
    media
      ? req.method !== "GET"
      : req.method !== "POST" ||
        !req.headers["content-type"]?.startsWith("application/json") ||
        req.headers.origin !== "https://" + req.headers.host
  )
    return res.status(403).json({ error: "Invalid request." });
  const cookie = (req.headers.cookie || "")
    .split(/;\s*/)
    .find((c) => c.startsWith(tokenName));
  const headers = {
    "x-lunethorn-key": secret,
    "x-listener-ip": String(
      req.headers["x-vercel-forwarded-for"] ||
        req.headers["x-real-ip"] ||
        "unknown",
    ).split(",")[0],
    "Content-Type": "application/json",
  };
  if (cookie) headers.cookie = cookie;
  try {
    const upstream = await fetch(origin + "/api/" + route, {
      method: req.method,
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(25000),
      body: media ? undefined : JSON.stringify(req.body ?? {}),
    });
    const cookies = upstream.headers
      .getSetCookie()
      .filter((c) => c.startsWith(tokenName));
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    res.setHeader(
      "Content-Type",
      media && upstream.ok ? "application/octet-stream" : "application/json",
    );
    res.status(upstream.status).send(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.status(502).json({ error: "Could not reach Lunethorn. Try again." });
  }
}
