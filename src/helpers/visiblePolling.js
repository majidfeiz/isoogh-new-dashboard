// Each subscriber owns its timer. A cancelled request can never schedule its successor.
export function startVisiblePolling({ request, interval, fallback, paused = false, onData, onState }) {
  let timer
  let pending
  let stopped = false
  let failures = 0
  const available = () => !document.hidden && navigator.onLine !== false
  const cancel = () => {
    clearTimeout(timer)
    pending?.abort()
    pending = null
  }
  const run = async () => {
    if (stopped || pending || !available()) return
    clearTimeout(timer)
    const controller = new AbortController()
    pending = controller
    onState?.("loading")
    let delay = fallback
    try {
      const result = await request(controller.signal)
      if (controller.signal.aborted) return
      const seconds = Number(result?.[interval])
      if (Number.isFinite(seconds) && seconds > 0) delay = seconds
      failures = 0
      onData?.(result)
      onState?.("ready")
    } catch (error) {
      if (controller.signal.aborted) return
      const status = error?.response?.status
      if (status === 401 || status === 403) {
        stopped = true
        onState?.("denied")
        return
      }
      delay = Math.min(60, fallback * 2 ** failures++)
      onState?.("stale")
    } finally {
      if (pending === controller) {
        pending = null
        if (!stopped && !paused && available()) timer = setTimeout(run, delay * 1000)
      }
    }
  }
  const sync = () => {
    if (stopped) return
    if (!available()) {
      cancel()
      onState?.("offline")
    } else if (paused) {
      onState?.("paused")
    } else if (!pending) {
      clearTimeout(timer)
      timer = setTimeout(run, 0)
    }
  }
  document.addEventListener("visibilitychange", sync)
  window.addEventListener("online", sync)
  window.addEventListener("offline", sync)
  sync()
  return {
    refresh: run,
    stop() {
      stopped = true
      cancel()
      document.removeEventListener("visibilitychange", sync)
      window.removeEventListener("online", sync)
      window.removeEventListener("offline", sync)
    },
  }
}
