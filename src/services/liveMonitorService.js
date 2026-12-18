import http, { apiGet } from "../helpers/httpClient.jsx"
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx"

const options = { silent: true, skipErrorLog: true, timeout: 20000 }
const unwrap = response => response.data?.data ?? response.data

export async function heartbeat(signal) {
  const response = await http.post(getApiUrl(API_ROUTES.auth.heartbeat), undefined, { ...options, signal })
  return unwrap(response)
}

export async function getLiveMonitor({ schoolId, status, role, search, page, limit }, signal) {
  const params = {
    page: Math.max(1, Math.trunc(Number(page)) || 1),
    limit: Math.min(100, Math.max(1, Math.trunc(Number(limit ?? 20)) || 1)),
  }
  if (Number.isSafeInteger(Number(schoolId)) && Number(schoolId) > 0) params.schoolId = Number(schoolId)
  if (["online", "offline", "on_call"].includes(status)) params.status = status
  if (["adviser", "supporter", "manager", "teacher", "student", "assistant", "parent", "data_manager"].includes(role)) params.role = role
  if (search?.trim()) params.search = search.trim().slice(0, 100)
  return unwrap(await apiGet(getApiUrl(API_ROUTES.liveMonitor), { ...options, params, signal }))
}
