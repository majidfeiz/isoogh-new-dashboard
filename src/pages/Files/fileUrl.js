export function resolveFileUrl(file) {
  const raw = file?.arvan_status === 1 && file.arvan_url ? file.arvan_url : file?.url
  if (typeof raw !== "string" || !raw.trim()) return ""
  try {
    const url = new URL(raw, window.location.origin)
    if (url.username || url.password) return ""
    if (url.protocol === "https:" || (url.protocol === "http:" && url.origin === window.location.origin)) return url.href
  } catch {
    return ""
  }
  return ""
}
