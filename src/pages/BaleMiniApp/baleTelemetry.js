import { sendBaleClientLog } from "../../services/baleService.jsx"
import { sanitizeBaleTelemetry } from "./baleAdapter.js"

const sent = new Set()
const timestamps = []

export function logBaleClientEvent(event, { level = "info", context = {} } = {}) {
  const now = Date.now()
  while (timestamps.length && timestamps[0] < now - 60000) timestamps.shift()
  if (!"question_option_label_missing call_start_clicked call_start_succeeded call_start_failed render_error route_rendered api_failed boot_started sdk_ready exchange_succeeded bootstrap_succeeded navigation_missing bootstrap_failed exchange_failed sdk_failed".split(" ").includes(event)) return
  const { stage, route, status, sdkSupported } = sanitizeBaleTelemetry(context)
  const safeContext = {
    stage: ["call", "render", "exchange", "sdk", "bootstrap"].includes(stage) ? stage : undefined,
    route: ["/", "/call-room"].includes(route) ? route : undefined,
    status: Number.isInteger(status) && status >= 0 && status <= 599 ? status : undefined,
    sdkSupported: typeof sdkSupported === "boolean" ? sdkSupported : undefined,
  }
  const key = `${event}:${safeContext.stage || ""}:${safeContext.route || ""}`
  if (sent.has(key) || timestamps.length >= 30) return
  sent.add(key)
  timestamps.push(now)
  sendBaleClientLog({ level: ["warning", "error"].includes(level) ? level : "info", event, message: event, context: safeContext })
}

export function resetBaleTelemetryForTests() {
  sent.clear()
  timestamps.splice(0, timestamps.length)
}
