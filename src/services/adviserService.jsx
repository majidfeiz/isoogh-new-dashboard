import { panelFetch } from "../helpers/panelRequest"
// src/services/adviserService.jsx
import { apiGet, apiPost, apiPatch, apiDelete, apiPut } from "../helpers/httpClient.jsx"
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx"

import { getAccessToken } from "../helpers/authStorage.jsx"

const booleanFilter = value => {
  if ([true, "true", 1, "1"].includes(value)) return true
  if ([false, "false", 0, "0"].includes(value)) return false
  return undefined
}

const adviserParams = ({ search, sortBy, sortOrder, schoolId, userId, parentId, isSuper, isActive, gradeId }) =>
  Object.fromEntries(Object.entries({
    search: String(search ?? "").trim(), sortBy, sortOrder, schoolId: schoolId || undefined,
    userId, parentId, isSuper: booleanFilter(isSuper), isActive: booleanFilter(isActive), gradeId,
  }).filter(([, value]) => value != null && value !== ""))

export async function getAdvisers({ page = 1, limit = 10, signal, ...filters } = {}) {
  const response = await apiGet(getApiUrl(API_ROUTES.advisers.list), {
    signal, params: { page, limit, ...adviserParams(filters) },
  })

  const payload = response?.data
  const data = payload?.data || {}
  const items = data.items || data.data || []
  const pagination = data.meta || data.pagination || {}

  return {
    items,
    pagination: {
      page: pagination.page ?? page,
      limit: pagination.limit ?? limit,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || limit))
          : 1),
    },
  }
}

export async function getAdviser(id) {
  const url = getApiUrl(API_ROUTES.advisers.detail(id))
  const res = await apiGet(url)
  return res?.data?.data || res?.data
}

export async function createAdviser(payload) {
  const url = getApiUrl(API_ROUTES.advisers.create)
  const res = await apiPost(url, payload)
  return res.data
}

export async function registerAdviser(payload) {
  const res = await apiPost(getApiUrl(API_ROUTES.advisers.register), {
    ...payload,
    schoolId: Number(payload.schoolId),
  }, { silent: true })
  return res?.data?.data ?? res?.data
}

export async function importAdvisers(formData, options = {}) {
  const res = await apiPost(getApiUrl(API_ROUTES.advisers.import), formData, {
    onUploadProgress: options.onUploadProgress,
    silent: true,
  })
  return res?.data?.data ?? res?.data
}

export async function updateAdviser(id, payload) {
  const url = getApiUrl(API_ROUTES.advisers.update(id))
  const res = await apiPatch(url, payload)
  return res.data
}

export async function deleteAdviser(id) {
  const url = getApiUrl(API_ROUTES.advisers.delete(id))
  const res = await apiDelete(url)
  return res.data
}

const normalizePagedResponse = (response, fallback = {}) => {
  const payload = response?.data
  const data = payload?.data ?? payload ?? {}
  const items = data.items || data.data || []
  const pagination = data.meta || data.pagination || payload?.meta || {}
  const page = fallback.page ?? 1
  const limit = fallback.limit ?? 10

  return {
    items,
    pagination: {
      page: pagination.page ?? page,
      limit: pagination.limit ?? limit,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || limit))
          : 1),
    },
  }
}

export async function getAdviserStudentCandidates(adviserId, params = {}) {
  const url = getApiUrl(API_ROUTES.advisers.studentCandidates(adviserId))
  const response = await apiGet(url, { params })
  return normalizePagedResponse(response, params)
}

export async function getAdviserStudents(adviserId, params = {}) {
  const url = getApiUrl(API_ROUTES.advisers.students(adviserId))
  const { page = 1, limit = 10, sortBy = "id", sortOrder = "DESC", search } = params
  const query = { page, limit, sortBy, sortOrder, ...(search ? { search } : {}) }
  const response = await apiGet(url, { params: query })
  return normalizePagedResponse(response, query)
}

export async function attachAdviserStudents(adviserId, payload) {
  const url = getApiUrl(API_ROUTES.advisers.students(adviserId))
  const response = await apiPost(url, payload)
  return response.data
}

export async function attachAdviserStudentsBySearch(adviserId, payload) {
  const url = getApiUrl(API_ROUTES.advisers.studentsBySearch(adviserId))
  const response = await apiPost(url, payload)
  return response.data
}

export async function attachAdviserStudentsByTag(adviserId, payload) {
  const url = getApiUrl(API_ROUTES.advisers.studentsByTag(adviserId))
  const response = await apiPost(url, payload)
  return response.data
}

export async function detachAdviserStudent(adviserId, studentId, schoolId) {
  const url = getApiUrl(API_ROUTES.advisers.detachStudent(adviserId, studentId))
  const response = await apiDelete(url, { params: { schoolId: Number(schoolId) } })
  return response.data
}

export async function detachAdviserStudents(adviserId, schoolId) {
  const url = getApiUrl(API_ROUTES.advisers.students(adviserId))
  const response = await apiDelete(url, { params: { schoolId: Number(schoolId) } })
  return response.data
}

export async function getAdviserGrades(adviserId) {
  const url = getApiUrl(API_ROUTES.advisers.grades(adviserId))
  const res = await apiGet(url)
  return res?.data?.data || []
}

export async function syncAdviserGrades(adviserId, gradeIds) {
  const url = getApiUrl(API_ROUTES.advisers.grades(adviserId))
  const res = await apiPut(url, { gradeIds })
  return res?.data?.data || []
}

export async function updateAdviserSuperStatus(adviserId, { schoolId, isSuper }) {
  const url = getApiUrl(API_ROUTES.advisers.superStatus(adviserId))
  const res = await apiPatch(url, { schoolId: Number(schoolId), isSuper: Boolean(isSuper) }, { silent: true })
  return res?.data?.data ?? res?.data
}

export async function updateAdviserAccountStatus(adviserId, { schoolId, isActive }) {
  const res = await apiPatch(getApiUrl(API_ROUTES.advisers.accountStatus(adviserId)), {
    schoolId: Number(schoolId), isActive: Boolean(isActive),
  }, { silent: true })
  return res?.data?.data ?? res?.data
}

export async function getAdviserSubordinates(adviserId, {
  schoolId,
  page = 1,
  limit = 10,
  search = "",
  gradeId,
  sortBy = "id",
  sortOrder = "DESC",
  signal,
} = {}) {
  const url = getApiUrl(API_ROUTES.advisers.subordinates(adviserId))
  const response = await apiGet(url, {
    params: { schoolId: Number(schoolId), page, limit, search: search || undefined, gradeId: gradeId || undefined, sortBy, sortOrder },
    signal,
    silent: true,
  })
  return normalizePagedResponse(response, { page, limit })
}

export async function syncAdviserSubordinates(adviserId, { schoolId, adviserIds }) {
  const url = getApiUrl(API_ROUTES.advisers.subordinates(adviserId))
  const res = await apiPut(url, { schoolId: Number(schoolId), adviserIds: adviserIds.map(Number) }, { silent: true })
  return res?.data?.data ?? res?.data
}

export async function detachAdviserSubordinate(adviserId, subordinateId, schoolId) {
  const url = getApiUrl(API_ROUTES.advisers.subordinate(adviserId, subordinateId))
  const res = await apiDelete(url, {
    params: { schoolId: Number(schoolId) },
    silent: true,
  })
  return res?.data?.data ?? res?.data
}

const parseDispositionFilename = (disposition, fallback) => {
  if (!disposition) return fallback
  const utf = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  const plain = disposition.match(/filename="?([^";]+)"?/i)
  const raw = utf?.[1] || plain?.[1]
  if (!raw) return fallback
  try { return decodeURIComponent(raw.trim()) } catch { return raw.trim() }
}

export async function exportAdviserSubordinates(adviserId, params = {}) {
  const url = getApiUrl(API_ROUTES.advisers.subordinatesExport(adviserId))
  const res = await apiGet(url, {
    params: {
      schoolId: Number(params.schoolId),
      search: params.search || undefined,
      gradeId: params.gradeId || undefined,
      sortBy: params.sortBy || "id",
      sortOrder: params.sortOrder || "DESC",
    },
    responseType: "blob",
  })
  return {
    blob: res.data,
    filename: parseDispositionFilename(res.headers?.["content-disposition"], `adviser-${adviserId}-subordinates.csv`),
  }
}

const xlsxMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

const adviserFileName = (header, format) => {
  const fallback = `advisers.${format}`
  const encoded = header?.match(/filename\*\s*=\s*UTF-8''([^;]+)/i)?.[1]
  const plain = header?.match(/filename\s*=\s*"?([^";]+)/i)?.[1]
  try {
    const name = decodeURIComponent(encoded || plain || fallback).trim().split(/[\\/]/).pop()
    return name.toLowerCase().endsWith("." + format) ? name : fallback
  } catch {
    return fallback
  }
}

export async function exportAdvisers(format, filters, onProgress, signal) {
  const excel = format === "xlsx"
  const path = excel ? API_ROUTES.advisers.exportXlsx : API_ROUTES.advisers.export
  const params = new URLSearchParams(adviserParams(filters))
  const token = getAccessToken()
  const response = await panelFetch(`${getApiUrl(path)}?${params}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}, signal,
  })
  const mime = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()
  if (!response.ok || !response.body || ![excel ? xlsxMime : "text/csv", "application/octet-stream"].includes(mime)) {
    throw new Error("دریافت فایل مشاوران ناموفق بود.")
  }
  const total = Number(response.headers.get("Content-Length") || response.headers.get("X-Approx-Content-Length"))
  const reader = response.body.getReader()
  const chunks = []
  let loaded = 0
  onProgress?.(null)
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      chunks.push(value)
      loaded += value.byteLength
      if (total > 0) onProgress?.(Math.min(99, Math.round(100 * loaded / total)))
    }
  } finally {
    reader.releaseLock()
  }
  const blob = new Blob(chunks, { type: excel ? xlsxMime : "text/csv;charset=utf-8" })
  const prefix = new Uint8Array(await blob.slice(0, 4).arrayBuffer())
  if (!loaded || (excel && (prefix[0] !== 80 || prefix[1] !== 75 || prefix[2] !== 3 || prefix[3] !== 4))) {
    throw new Error("فایل دریافتی معتبر نیست.")
  }
  const needsBom = !excel && !(prefix[0] === 239 && prefix[1] === 187 && prefix[2] === 191)
  return {
    blob: needsBom ? new Blob(["\uFEFF", blob], { type: blob.type }) : blob,
    filename: adviserFileName(response.headers.get("Content-Disposition"), format),
  }
}

export function saveAdvisersExport({ blob, filename }) {
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)
  try {
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    URL.revokeObjectURL(url)
  }
}
