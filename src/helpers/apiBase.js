export function resolveApiBase(hostname, runtime, build) {
  const clean = value => String(value || "").trim().replace(/\/+$/, "")
  const configured = clean(runtime) || clean(build)
  if (hostname.toLowerCase().replace(/\.$/, "") !== "newdash.isoogh.ir") {
    return configured || "https://apiv2.isoogh.ir"
  }
  // The test dashboard must never inherit the dashboard fallback.
  try {
    const url = new URL(configured)
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return ""
    return configured
  } catch {
    return ""
  }
}
