export function resolveApiBase(hostname, runtime, build) {
  const clean = value => String(value || "").trim().replace(/\/+$/, "")
  const configured = clean(runtime) || clean(build)
  const host = hostname.toLowerCase().replace(/\.$/, "")
  if (host === "panel.isoogh.ir" && !configured) return "https://apiv2.isoogh.ir"
  if (!["newdash.isoogh.ir", "panel.isoogh.ir"].includes(host)) {
    return configured || "https://apiv2.isoogh.ir"
  }
  // The test dashboard must never inherit the dashboard fallback.
  try {
    if (!/^https:\/\//i.test(configured) || /[\s\\]/.test(configured)) return ""
    const url = new URL(configured)
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return ""
    return configured
  } catch {
    return ""
  }
}
