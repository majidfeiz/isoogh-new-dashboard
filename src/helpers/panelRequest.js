import { sessionSignal } from "./sessionRequests"
import { getAccessToken } from "./authStorage.jsx"
import { API_BASE_URL } from "../helpers/apiRoutes.jsx"

export function isPanelApi({ url, baseURL }, api = API_BASE_URL) {
  if (!api) return false
  try {
    const base = new URL(api, window.location.origin)
    const target = new URL(url || "", new URL(baseURL || base, base))
    return ["https:", "http:"].includes(target.protocol) &&
      target.origin === base.origin && !target.username && !target.password &&
      !/\/external-api\/v1(?:\/|$)/i.test(target.pathname)
  } catch {
    return false
  }
}

// fetch resolves relative URLs against the page, unlike the Axios instance.
export function panelFetch(url, options = {}) {
  const headers = { ...options.headers }
  if (!isPanelApi({ url, baseURL: window.location.href })) {
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === "authorization") delete headers[key]
    }
  }
  const authorization = headers.Authorization
  const signal = authorization ? sessionSignal(options.signal) : options.signal
  return fetch(url, { ...options, signal, headers, credentials: "omit" }).then(response => {
    if (authorization && authorization !== `Bearer ${getAccessToken()}`) {
      throw new DOMException("نشست درخواست تغییر کرده است", "AbortError")
    }
    return response
  })
}
