import { useCallback, useEffect, useState } from "react"

const left = (end, now) => Math.max(0, Math.ceil((end - now) / 1000))

export function useOtpTimer() {
  const [clock, setClock] = useState({ expires: 0, resend: 0, now: 0 })
  const startTimers = useCallback(({ expiresIn = 120, resendAfter = 60 }) => {
    const now = Date.now()
    setClock({ expires: now + expiresIn * 1000, resend: now + resendAfter * 1000, now })
  }, [])
  const expiresLeft = left(clock.expires, clock.now)
  const resendLeft = left(clock.resend, clock.now)
  const running = expiresLeft > 0 || resendLeft > 0

  useEffect(() => {
    if (!running) return undefined
    const refresh = () => setClock(current => ({ ...current, now: Date.now() }))
    const timer = setInterval(refresh, 1000)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [running, clock.expires])

  return { expiresLeft, resendLeft, startTimers, expired: () => Date.now() >= clock.expires }
}
