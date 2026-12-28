// Keep Vercel and unrelated cookies out of the API.
const tokenName = "__Secure-lunethorn.";
export default async function relay(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const origin = process.env.LUNETHORN_API_ORIGIN;
  const secret = process.env.LUNETHORN_PROXY_SECRET;
  if (!origin || !secret)
    return res.status(503).json({ error: "API is not configured." });
  const route = req.query.route;
  if (
    typeof route !== "string" ||
    !/^[a-z]+(?:-[a-z]+)*(?:\/[a-z0-9-]+)*(?:\.pcm)?$/.test(route)
  )
    return res.status(404).json({ error: "Unknown route." });
  const callback = route === "auth/callback/google";
  const query = new URLSearchParams();
  if (callback)
    for (const key of ["code", "state", "error", "iss"])
      if (typeof req.query[key] === "string") query.set(key, req.query[key]);
  const media = route.startsWith("media/");
  if (
    media || callback
      ? req.method !== "GET"
      : req.method !== "POST" ||
        !req.headers["content-type"]?.startsWith("application/json") ||
        req.headers.origin !== "https://" + req.headers.host
  )
    return res.status(403).json({ error: "Invalid request." });
  const cookie = (req.headers.cookie || "")
    .split(/;\s*/)
    .filter((c) => c.startsWith(tokenName))
    .join("; ");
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
    const upstream = await fetch(
      origin + "/api/" + route + (callback ? "?" + query : ""),
      {
        method: req.method,
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(25000),
        body: media || callback ? undefined : JSON.stringify(req.body ?? {}),
      },
    );
    const cookies = upstream.headers
      .getSetCookie()
      .filter((c) => c.startsWith(tokenName));
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    if (callback)
      return res.redirect(
        302,
        upstream.headers.get("location") === "/profile"
          ? "/profile"
          : "/profile?google=failed",
      );
    res.setHeader(
      "Content-Type",
      media && upstream.ok ? "application/octet-stream" : "application/json",
    );
    res.status(upstream.status).send(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.status(502).json({ error: "Could not reach Lunethorn. Try again." });
  }
}
