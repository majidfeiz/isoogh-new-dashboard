import { apiDelete, apiGet, apiPost, apiPatch } from "../helpers/httpClient.jsx"
import { normalizeSubmissionAnswers } from "../helpers/incomingSubmissionUtils.js"
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx"

const options = { silent: true }
const unwrap = (response) => response?.data?.data ?? response?.data

/**
 * @typedef {Object} IncomingCdr
 * @property {number|null} historyId
 * @property {string} cuid
 * @property {'incoming'|null} type
 * @property {string|null} disposition
 * @property {number} durationSeconds
 * @property {number} waitSeconds
 * @property {string|null} record Provider record name; never used as a playback URL.
 * @property {string|null} startedAt
 * @property {string|null} endedAt
 *
 * @typedef {Object} IncomingAudioFile
 * @property {number|null} id
 * @property {string} name
 * @property {string} url
 */
const INCOMING_CALL_DESTINATIONS = ["consultant", "supporter", "voice"]
export const INCOMING_CALL_DISPOSITIONS = ["ANSWERED", "NO ANSWER", "BUSY", "FAILED"]
export const INCOMING_CALL_SORT_FIELDS = ["startedAt", "endedAt", "durationSeconds", "status"]
export const normalizeIncomingCallPriorities = (priorities) => [
  ...new Set([
    ...(Array.isArray(priorities) ? priorities : []),
    ...INCOMING_CALL_DESTINATIONS,
  ].filter((item) => INCOMING_CALL_DESTINATIONS.includes(item))),
].slice(0, INCOMING_CALL_DESTINATIONS.length)
const schoolIdOf = (schoolId) => {
  const value = Number(schoolId)
  if (!Number.isInteger(value) || value <= 0) throw new Error("انتخاب مجموعه الزامی است")
  return value
}
const pageResult = (response, page, limit) => {
  const payload = unwrap(response) || {}
  const items = Array.isArray(payload) ? payload : payload.items || payload.data || []
  const meta = payload.meta || payload.pagination || {}
  return {
    items,
    pagination: {
      page: Number(meta.page ?? page), limit: Number(meta.limit ?? limit),
      total: Number(meta.total ?? items.length),
      lastPage: Number(meta.lastPage ?? Math.max(1, Math.ceil(Number(meta.total || items.length) / Number(meta.limit || limit)))),
    },
  }
}

const safeAudioUrl = (value) => {
  const url = typeof value === "string" ? value.trim() : ""
  if (!url) return ""
  if (url.startsWith("/")) return url
  try { return ["http:", "https:", "blob:"].includes(new URL(url).protocol) ? url : "" } catch (_) { return "" }
}

const normalizeIncomingCdr = (cdr) => {
  if (!cdr || typeof cdr !== "object") return null
  return {
    historyId: cdr.historyId ?? cdr.history_id ?? null,
    cuid: cdr.cuid ?? "",
    type: cdr.type ?? null,
    disposition: cdr.disposition ?? null,
    durationSeconds: cdr.durationSeconds ?? cdr.duration_seconds ?? null,
    waitSeconds: cdr.waitSeconds ?? cdr.wait_seconds ?? null,
    record: cdr.record ?? null,
    startedAt: cdr.startedAt ?? cdr.started_at ?? null,
    endedAt: cdr.endedAt ?? cdr.ended_at ?? null,
  }
}

const normalizeIncomingAudio = (audio = {}) => ({
  id: audio.id ?? null,
  name: audio.name ?? "",
  url: safeAudioUrl(audio.url),
})

export const normalizeIncomingCall = (item = {}) => {
  const cdr = normalizeIncomingCdr(item.cdr)
  const audioFiles = (Array.isArray(item.audioFiles ?? item.audio_files) ? (item.audioFiles ?? item.audio_files) : [])
    .filter(Boolean)
    .map(normalizeIncomingAudio)
    .filter((audio) => audio.url)
  return {
    ...item,
    phoneOnly: (item.phoneOnly ?? item.phone_only) === true || Number(item.phoneOnly ?? item.phone_only) === 1,
    callerNumber: item.src ?? item.callerNumber ?? item.caller ?? item.from ?? "",
    disposition: item.disposition ?? cdr?.disposition ?? null,
    isUnknownCaller: item.isUnknownCaller ?? !item.student,
    destination: item.dst ?? item.destination ?? item.to ?? "",
    destinationType: item.destinationType ?? item.destination_type ?? "",
    durationSeconds: cdr?.durationSeconds ?? item.durationSeconds ?? item.duration_seconds ?? item.duration,
    startedAt: item.startedAt ?? cdr?.startedAt ?? item.started_at ?? item.createdAt ?? item.created_at,
    answeredAt: item.answeredAt ?? item.answered_at,
    endedAt: item.endedAt ?? cdr?.endedAt ?? item.ended_at,
    supporterId: item.supporterId ?? item.supporter_id,
    uniqueId: item.uniqueId ?? item.unique_id ?? item.cuid ?? item.routing_key,
    appName: item.appName ?? item.app_name ?? "",
    student: item.student || null,
    adviser: item.adviser || null,
    supporter: item.supporter || null,
    incomingSupportForm: item.incomingSupportForm ?? null,
    supportForm: item.supportForm ?? item.support_form ?? null,
    cdr,
    audioFiles,
  }
}

const cleanText = (value) => typeof value === "string" ? value.trim() : value
const dateBoundary = (date, nextDay = false) => {
  if (!date) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date))
  if (!match) {
    const value = new Date(date)
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString()
  }
  const value = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + (nextDay ? 1 : 0))
  return Number.isNaN(value.getTime()) ? undefined : value.toISOString()
}

export const buildIncomingCallParams = (params = {}, includePagination = true) => {
  const sortBy = INCOMING_CALL_SORT_FIELDS.includes(params.sortBy) ? params.sortBy : "startedAt"
  const sortOrder = params.sortOrder === "ASC" ? "ASC" : "DESC"
  const hasRange = Boolean(params.from && params.to)
  return {
    ...(params.allSchools === true && !params.schoolId ? {} : { schoolId: schoolIdOf(params.schoolId) }),
    ...(includePagination ? { page: Number(params.page) || 1, limit: Number(params.limit) || 20 } : {}),
    search: cleanText(params.search) || undefined,
    disposition: INCOMING_CALL_DISPOSITIONS.includes(params.disposition) ? params.disposition : undefined,
    adviserName: cleanText(params.adviserName) || undefined,
    supporterName: cleanText(params.supporterName) || undefined,
    ssn: cleanText(params.ssn) || undefined,
    username: cleanText(params.username) || undefined,
    formId: params.formId ? Number(params.formId) : undefined,
    from: hasRange ? dateBoundary(params.from) : undefined,
    to: hasRange ? dateBoundary(params.to, true) : undefined,
    sortBy,
    sortOrder,
  }
}

export const getIncomingCallSettings = async (schoolId) => unwrap(await apiGet(getApiUrl(API_ROUTES.incomingCalls.settings), { params: { schoolId: schoolIdOf(schoolId) }, ...options }))
const supportFormIdOf = id => {
  const value = Number(id)
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error("شناسه فرم نامعتبر است")
  return value
}
export const getIncomingSupportForm = async (schoolId, signal, supportFormId) => {
  const params = { schoolId: schoolIdOf(schoolId) }
  if (supportFormId != null) params.supportFormId = supportFormIdOf(supportFormId)
  return unwrap(await apiGet(getApiUrl(API_ROUTES.incomingCalls.supportForm), { params, signal, ...options }))
}
export const getIncomingSupportForms = async ({ schoolId, search = "", page = 1, limit = 20, archived = false, signal } = {}) => {
  const safePage = Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1
  const safeLimit = Number.isInteger(Number(limit)) ? Math.min(100, Math.max(1, Number(limit))) : 20
  const params = new URLSearchParams({ schoolId: String(schoolIdOf(schoolId)), page: String(safePage), limit: String(safeLimit) })
  if (archived) params.set("status", "archived")
  if (search.trim()) params.set("search", search.trim())
  const response = await apiGet(getApiUrl(API_ROUTES.incomingCalls.supportForms), { params, signal, ...options })
  const payload = response.data.data
  return { items: payload.items, pagination: payload.meta }
}
const formPath = (id, archive = false) => {
  if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) throw new Error("شناسه فرم نامعتبر است")
  const routes = API_ROUTES.incomingCalls
  return getApiUrl(archive ? routes.archiveIncomingForm(id) : routes.incomingForm(id))
}
export const getIncomingFormDetails = async (id, schoolId, signal) =>
  unwrap(await apiGet(formPath(id), { params: { schoolId: schoolIdOf(schoolId) }, signal, ...options }))
export const updateIncomingForm = async (id, { schoolId, title, questions }) =>
  unwrap(await apiPatch(formPath(id), { schoolId: schoolIdOf(schoolId), title: title.trim(), questions }, options))
export const archiveIncomingForm = async (id, schoolId) =>
  unwrap(await apiPatch(formPath(id, true), { schoolId: schoolIdOf(schoolId) }, options))
export const deleteIncomingForm = async (id, schoolId) =>
  unwrap(await apiDelete(formPath(id), { params: { schoolId: schoolIdOf(schoolId) }, ...options }))

export const saveIncomingSupportForm = async (payload) => unwrap(await apiPost(getApiUrl(API_ROUTES.incomingCalls.supportForm), { schoolId: schoolIdOf(payload.schoolId), title: payload.title.trim(), questions: payload.questions }, options))
export const setDefaultIncomingSupportForm = async (schoolId, supportFormId) => unwrap(await apiPatch(getApiUrl(API_ROUTES.incomingCalls.supportFormDefault), { schoolId: schoolIdOf(schoolId), supportFormId: Number(supportFormId) }, options))
export const getIncomingCallerProfile = async (callId, schoolId) => unwrap(await apiGet(getApiUrl(API_ROUTES.incomingCalls.callerProfile(callId)), { params: { schoolId: schoolIdOf(schoolId) }, ...options }))
export const updateIncomingCallSettings = async (schoolId, settings) => {
  const voiceDestination = settings?.voiceDestination?.trim()
  const payload = {
    schoolId: schoolIdOf(schoolId),
    priorities: normalizeIncomingCallPriorities(settings?.priorities),
    ...(voiceDestination ? { voiceDestination } : {}),
  }
  return unwrap(await apiPatch(getApiUrl(API_ROUTES.incomingCalls.settings), payload, options))
}
export const getIncomingSupporters = async (schoolId, signal) => {
  const response = await apiGet(getApiUrl(API_ROUTES.incomingCalls.supporters), { params: { schoolId: schoolIdOf(schoolId) }, signal, ...options })
  const payload = response.data.data
  return { items: payload.items.map(source => {
    const item = { ...source }
    delete item.password
    return { ...item, name: item.name ?? item.user?.name ?? null, phone: item.phone ?? item.user?.phone ?? null, username: item.username ?? item.user?.username ?? null }
  }) }
}
export const createIncomingSupporter = async (schoolId, supporter) => unwrap(await apiPost(getApiUrl(API_ROUTES.incomingCalls.supporters), { ...supporter, schoolId: schoolIdOf(schoolId) }, options))
export const updateIncomingSupporter = async (id, schoolId, supporter) => unwrap(await apiPatch(getApiUrl(API_ROUTES.incomingCalls.supporter(id)), { ...supporter, schoolId: schoolIdOf(schoolId) }, options))
const normalizeAvailability = (data, schoolId) => ({
  actorType: data?.actorType ?? data?.actor_type ?? "",
  schoolId: Number(data?.schoolId ?? data?.school_id ?? schoolId),
  isAvailable: Number(data?.isAvailable ?? data?.is_available) === 1,
  isPhoneAvailable: Number(data?.isPhoneAvailable ?? data?.is_phone_available) === 1,
})
export const getIncomingAvailability = async (schoolId, signal) => {
  const id = schoolIdOf(schoolId)
  const response = await apiGet(getApiUrl(API_ROUTES.incomingCalls.availability), {
    params: { schoolId: id }, signal, ...options,
  })
  return normalizeAvailability(unwrap(response), id)
}
export const currentIncomingCall = async (schoolId, signal) => {
  const response = await apiGet(getApiUrl(API_ROUTES.incomingCalls.availability + "/current-call"), {
    params: { schoolId: schoolIdOf(schoolId) }, signal, ...options,
  })
  return unwrap(response)?.call ?? null
}

export const endOwnIncomingCall = async (schoolId, callId) => {
  if (!Number.isSafeInteger(callId) || callId <= 0) throw new Error("شناسه تماس معتبر نیست")
  const response = await apiPatch(getApiUrl(API_ROUTES.incomingCalls.availability + "/" + callId + "/end-call"),
    { schoolId: schoolIdOf(schoolId) }, options)
  return unwrap(response)
}

const patchAvailability = async (schoolId, isAvailable, config, phone) => {
  const id = schoolIdOf(schoolId)
  const response = await apiPatch(getApiUrl(API_ROUTES.incomingCalls.availability), {
    schoolId: id, ...(phone ? { mode: "phone" } : {}), isAvailable: Boolean(isAvailable),
  }, config)
  return normalizeAvailability(unwrap(response), id)
}
export const setIncomingAvailability = (schoolId, isAvailable, config = options) =>
  patchAvailability(schoolId, isAvailable, config, false)
export const setIncomingPhoneAvailability = (schoolId, isAvailable, config = options) =>
  patchAvailability(schoolId, isAvailable, config, true)
const serializeReportParams = (params) => {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => { if (value != null) query.set(key, String(value)) })
  return query.toString()
}

export const getIncomingCalls = async (params = {}) => {
  const requestParams = buildIncomingCallParams(params)
  const result = pageResult(await apiGet(getApiUrl(API_ROUTES.incomingCalls.list), { params: requestParams, paramsSerializer: { serialize: serializeReportParams }, signal: params.signal, ...options }), requestParams.page, requestParams.limit)
  return {
    ...result,
    items: result.items.map(normalizeIncomingCall).filter((item) => !item.cdr?.type || item.cdr.type === "incoming"),
  }
}
const downloadFilename = (header, fallback) => {
  const encoded = String(header || "").match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  const plain = String(header || "").match(/filename="?([^";]+)"?/i)?.[1]
  try { return decodeURIComponent(encoded || plain || fallback) } catch (_) { return fallback }
}
export const exportIncomingCalls = async (format, params = {}) => {
  const route = format === "xlsx" ? API_ROUTES.incomingCalls.exportXlsx : API_ROUTES.incomingCalls.exportCsv
  const response = await apiGet(getApiUrl(route), {
    signal: params.signal, params: buildIncomingCallParams(params, false), paramsSerializer: { serialize: serializeReportParams }, responseType: "blob", timeout: 60000, ...options,
  })
  return {
    blob: response.data,
    filename: downloadFilename(response.headers?.["content-disposition"], `incoming-calls.${format === "xlsx" ? "xlsx" : "csv"}`),
  }
}
export const saveIncomingCallsExport = ({ blob, filename }, documentRef = document, urlApi = window.URL) => {
  const url = urlApi.createObjectURL(blob); const link = documentRef.createElement("a")
  link.href = url; link.download = filename; documentRef.body.appendChild(link); link.click(); link.remove(); urlApi.revokeObjectURL(url)
}
export const saveIncomingCallResult = async (id, { schoolId, result, note }) => unwrap(await apiPatch(getApiUrl(API_ROUTES.incomingCalls.result(id)), { schoolId: schoolIdOf(schoolId), result: result.trim(), note: note?.trim() || undefined }, options))
export const getIncomingStudents = async ({ schoolId, search = "", page = 1, limit = 15, signal }) => pageResult(await apiGet(getApiUrl(API_ROUTES.incomingCalls.students), { params: { schoolId: schoolIdOf(schoolId), search: search.trim() || undefined, page, limit }, signal, ...options }), page, limit)
export const createIncomingStudent = async (payload) => unwrap(await apiPost(getApiUrl(API_ROUTES.incomingCalls.students), { ...payload, schoolId: schoolIdOf(payload.schoolId) }, options))
export const submitIncomingSupportForm = async (callId, payload) => unwrap(await apiPost(getApiUrl(API_ROUTES.incomingCalls.supportFormSubmissions(callId)), { schoolId: schoolIdOf(payload.schoolId), studentId: Number(payload.studentId), supportFormId: supportFormIdOf(payload.supportFormId), result: payload.result.trim(), note: payload.note?.trim() || undefined, answers: payload.answers }, options))
export const getIncomingStudentProfile = async (id, schoolId, signal) => unwrap(await apiGet(getApiUrl(API_ROUTES.incomingCalls.studentProfile(id)), { params: { schoolId: schoolIdOf(schoolId) }, signal, ...options }))
export const getIncomingStudentTimeline = async (id, schoolId, signal) => unwrap(await apiGet(getApiUrl(API_ROUTES.incomingCalls.studentTimeline(id)), { params: { schoolId: schoolIdOf(schoolId) }, signal, ...options }))
export const getIncomingStudentSupporterForms = async (id, schoolId, signal) => unwrap(await apiGet(getApiUrl(API_ROUTES.incomingCalls.studentSupporterForms(id)), { params: { schoolId: schoolIdOf(schoolId) }, signal, ...options }))

export const incomingCallErrorMessage = (error, conflictMessage) => {
  if (error?.response?.status === 403) return "به اطلاعات خارج از مجموعه انتخاب‌شده دسترسی ندارید."
  if (error?.response?.status === 409 && error.response.data?.code === "REGISTRATION_IN_PROGRESS") {
    return "ثبت این حساب در حال انجام است. پیش از تلاش مجدد، دانش‌آموز را جستجو کنید."
  }
  if (error?.response?.status === 409 && conflictMessage) return conflictMessage
  const data = error?.response?.data
  const message = data?.message ?? data?.error
  return Array.isArray(message) ? message.join("، ") : message || error?.message || "انجام درخواست ناموفق بود."
}

/** @returns {Promise<{items: import("./incomingCallService.types").IncomingSupportFormSubmissionItem[], pagination: {page: number, limit: number, total: number}}>} */
export const getMyIncomingSubmissions = async ({
  schoolId, allSchools = false, page = 1, limit = 20, callId, formId, search, from, to,
  supporterId, supporterName, signal,
}) => {
  const params = {
    ...(allSchools === true && !schoolId ? {} : { schoolId: schoolIdOf(schoolId) }),
    page, limit, callId: callId || undefined, formId: formId || undefined,
    search: search?.trim() || undefined, from: from || undefined, to: to || undefined,
    ...(Number(supporterId) > 0 ? { supporterId: Number(supporterId) } : {}),
    ...(supporterName?.trim() ? { supporterName: supporterName.trim() } : {}),
  }
  const response = await apiGet(getApiUrl(API_ROUTES.incomingCalls.mySubmissions), { params, signal, ...options })
  const data = unwrap(response)
  return {
    items: (data?.items || []).map(item => ({
      answerSessionId: item.answerSessionId, incomingCallId: item.incomingCallId,
      schoolId: item.schoolId, schoolName: item.schoolName ?? null,
      supporterId: item.supporterId, supporterName: item.supporterName ?? null,
      submittedByUserId: item.submittedByUserId, canEdit: item.canEdit === true,
      studentId: item.studentId, studentName: item.studentName ?? null,
      supportFormId: item.supportFormId, supportFormTitle: item.supportFormTitle ?? null,
      submittedAt: item.submittedAt,
    })),
    pagination: data?.meta || { page, limit, total: 0 },
  }
}
export const getMyIncomingSubmission = async (id, schoolId, signal) => {
  const data = unwrap(await apiGet(getApiUrl(API_ROUTES.incomingCalls.mySubmission(id)), { params: { schoolId: schoolIdOf(schoolId) }, signal, ...options }))
  return normalizeSubmissionAnswers(data)
}
export const updateMyIncomingSubmission = async (id, schoolId, answers, signal) => unwrap(await apiPatch(getApiUrl(API_ROUTES.incomingCalls.mySubmission(id)), { schoolId: schoolIdOf(schoolId), answers }, { ...options, signal }))

const xlsxMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
const exportId = value => {
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value))) throw new Error("شناسه گزارش نامعتبر است.")
  return Number(value)
}

const exportRequest = (report, filters) => {
  const routes = API_ROUTES.incomingCalls
  const aggregate = report === "submissions" && filters.allSchools === true && !filters.schoolId
  const params = aggregate ? {} : { schoolId: exportId(filters.schoolId) }
  const request = (route, name) => ({ route, params, fallback: `incoming-${name}.xlsx` })
  if (report === "submissions" || report === "students") {
    const keys = report === "students" ? ["search"] : ["search", "supporterName", "from", "to"]
    for (const key of keys) {
      const value = cleanText(filters[key])
      if (value) params[key] = value
    }
  }
  switch (report) {
    case "submissions":
      for (const key of ["supporterId", "callId", "formId"]) {
        const value = cleanText(filters[key])
        if (value != null && value !== "") params[key] = exportId(value)
      }
      return request(routes.submissionsXlsx, "submissions")
    case "submission":
      if (typeof filters.sessionId !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(filters.sessionId)) {
        throw new Error("شناسه نشست پاسخ‌نامه نامعتبر است.")
      }
      return request(routes.submissionXlsx(filters.sessionId), "submission")
    case "students": return request(routes.studentsXlsx, "students")
    case "supporters": return request(routes.supportersXlsx, "supporters")
    case "timeline": return request(routes.studentTimelineXlsx(exportId(filters.studentId)), "student-timeline")
    case "forms": return request(routes.studentFormsXlsx(exportId(filters.studentId)), "student-forms")
    default: throw new Error("نوع گزارش نامعتبر است.")
  }
}

const exportErrorMessage = async error => {
  if (["ECONNABORTED", "ETIMEDOUT"].includes(error?.code)) return "مهلت دریافت فایل به پایان رسید. دوباره تلاش کنید."
  if (!error?.response) return "ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید."
  const { status } = error.response
  let data = error.response.data
  if (data instanceof Blob) {
    try {
      const text = data.text ? await data.text() : await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = reject
        reader.readAsText(data)
      })
      data = JSON.parse(text)
    } catch { data = null }
  }
  const message = data?.message ?? data?.data?.message ?? data?.error
  const detail = Array.isArray(message) ? message.join("، ") : typeof message === "string" ? message : ""
  const description = status === 403 ? "اجازه دریافت این گزارش را ندارید."
    : status === 404 ? "گزارش درخواستی یافت نشد." : "دریافت فایل اکسل ناموفق بود."
  return [description, detail].filter(Boolean).join(" ")
}

export const exportIncomingXlsx = async (report, filters, signal) => {
  const { route, params, fallback } = exportRequest(report, filters)
  let response
  try {
    response = await apiGet(getApiUrl(route), {
      params, signal, responseType: "blob", timeout: 60000, skipErrorLog: true, ...options,
    })
  } catch (error) {
    throw new Error(await exportErrorMessage(error))
  }
  const blob = response.data
  const type = (blob?.type || response.headers?.["content-type"] || "").split(";")[0].toLowerCase()
  if (!(blob instanceof Blob) || !blob.size || type !== xlsxMime || response.status >= 400) {
    throw new Error(await exportErrorMessage({ response }))
  }
  return {
    blob,
    filename: downloadFilename(response.headers?.["content-disposition"] ?? response.headers?.["Content-Disposition"], fallback),
  }
}
