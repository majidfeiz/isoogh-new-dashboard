// src/services/sessionService.jsx

import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx"
import { apiGet, apiDelete, apiPost } from "../helpers/httpClient.jsx"

import { clearAuthData, getAccessToken } from "../helpers/authStorage.jsx"

async function revoke(request, includeCurrent = false) {
  const token = getAccessToken()
  const data = dataOf(await request)
  if (token && token === getAccessToken() && (data.currentSessionRevoked ?? includeCurrent) === true) {
    clearAuthData()
    window.location.replace("/login")
  }
  return data
}

const dataOf = (response) => response?.data?.data ?? response?.data ?? {}

// نشست‌های خودم
export async function getMySessions() {
  const url = getApiUrl(API_ROUTES.auth.sessions)
  const response = await apiGet(url)
  return response?.data?.data ?? []
}

export async function revokeMySession(sessionId) {
  const url = getApiUrl(API_ROUTES.auth.session(sessionId))
  return revoke(apiDelete(url))
}

// ادمین: نشست‌های یک کاربر خاص
export async function getUserSessions(userId) {
  const url = getApiUrl(API_ROUTES.auth.adminUserSessions(userId))
  const response = await apiGet(url)
  return response?.data?.data ?? []
}

export async function revokeAdminSession(sessionId) {
  const url = getApiUrl(API_ROUTES.auth.adminSession(sessionId))
  return revoke(apiDelete(url))
}

export async function revokeAllUserSessions(userId) {
  const url = getApiUrl(API_ROUTES.auth.adminUserSessions(userId))
  return revoke(apiDelete(url))
}

export async function getAdminSessions(params = {}) {
  const data = dataOf(await apiGet(getApiUrl(API_ROUTES.auth.adminSessions), { params: { search: params.search || undefined, userId: params.userId || undefined, page: params.page || 1, limit: params.limit || 20 } }))
  const items = data.items ?? data.data ?? (Array.isArray(data) ? data : []); const meta = data.meta ?? data.pagination ?? {}
  return { items, pagination: { page: meta.page ?? params.page ?? 1, limit: meta.limit ?? params.limit ?? 20, total: meta.total ?? items.length, lastPage: meta.lastPage ?? 1 } }
}
export async function revokeAllSessions(includeCurrentSession = false) {
  return revoke(apiPost(getApiUrl(API_ROUTES.auth.adminRevokeAllSessions), { includeCurrentSession: includeCurrentSession === true }), includeCurrentSession)
}
