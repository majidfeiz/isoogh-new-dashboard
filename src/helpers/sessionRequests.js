let session = new AbortController()

export function sessionSignal(signal) {
  if (!signal) return session.signal
  return typeof AbortSignal.any === "function" ? AbortSignal.any([signal, session.signal]) : signal
}

export function resetSessionRequests() {
  const previous = session
  session = new AbortController()
  previous.abort()
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i)
      if (key?.startsWith("list:")) sessionStorage.removeItem(key)
    }
  } catch {
    // Browser storage can be disabled.
  }
}
