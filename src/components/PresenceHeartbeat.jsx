import { useEffect } from "react"
import { useAuth } from "../context/AuthContext.jsx"
import { heartbeat } from "../services/liveMonitorService.js"
import { startVisiblePolling } from "../helpers/visiblePolling.js"

export default function PresenceHeartbeat() {
  const { user } = useAuth()
  useEffect(() => {
    if (!user?.id) return
    const poll = startVisiblePolling({ request: heartbeat, interval: "nextHeartbeatSeconds", fallback: 30 })
    return poll.stop
  }, [user?.id])
  return null
}
