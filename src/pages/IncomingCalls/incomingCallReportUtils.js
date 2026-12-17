export const INCOMING_CALL_RESULT_OPTIONS = [
  { value: "ALL", label: "همه" },
  { value: "ANSWERED", label: "پاسخ‌داده‌شده" },
  { value: "NO ANSWER", label: "بدون پاسخ" },
  { value: "BUSY", label: "اشغال" },
  { value: "FAILED", label: "ناموفق" },
]
const INCOMING_CALL_SORT_FIELDS = ["startedAt", "endedAt", "durationSeconds", "status"]

const positiveInt = (value, fallback) => { const number = Number(value); return Number.isInteger(number) && number > 0 ? number : fallback }
export const parseIncomingCallQuery = (params) => ({
  schoolId: params.get("schoolId") || "", page: positiveInt(params.get("page"), 1),
  limit: [10, 20, 50, 100].includes(Number(params.get("limit"))) ? Number(params.get("limit")) : 20,
  search: params.get("search") || "",
  disposition: INCOMING_CALL_RESULT_OPTIONS.some(({ value }) => value === params.get("disposition")) ? params.get("disposition") : "ALL",
  adviserName: params.get("adviserName") || "", supporterName: params.get("supporterName") || "",
  ssn: params.get("ssn") || "", username: params.get("username") || "", formId: params.get("formId") || "",
  from: params.get("from") || "", to: params.get("to") || "",
  sortBy: INCOMING_CALL_SORT_FIELDS.includes(params.get("sortBy")) ? params.get("sortBy") : "startedAt",
  sortOrder: params.get("sortOrder") === "ASC" ? "ASC" : "DESC",
})
export const serializeIncomingCallQuery = (query) => { const result = new URLSearchParams(); Object.entries(query).forEach(([key, value]) => { if (key !== "status" && value !== "" && value != null && !(key === "disposition" && value === "ALL") && !(key === "page" && Number(value) === 1)) result.set(key, String(value)) }); return result }
export const incomingCallRangeError = ({ from, to }) => Boolean(from) !== Boolean(to) ? "تاریخ شروع و پایان باید با هم انتخاب شوند." : from && to && from > to ? "تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد." : ""
export const statusView = (status) => {
  const normalized = String(status || "").trim().toLowerCase().replace(/_/g, " ")
  return ({ routing: ["در حال مسیریابی", "info"], answered: ["پاسخ داده‌شده", "success"], missed: ["از دست‌رفته", "danger"], "no answer": ["بدون پاسخ", "warning"], busy: ["مشغول", "info"], failed: ["ناموفق", "danger"], voice: ["پیام صوتی", "warning"], ended: ["پایان‌یافته", "secondary"] }[normalized] || [status || "نامشخص", "secondary"])
}

export const validIncomingId = value => /^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value))

export const studentProfilePath = (studentId, schoolId) =>
  validIncomingId(studentId) && validIncomingId(schoolId)
    ? `/incoming-calls/students/${studentId}?schoolId=${schoolId}`
    : null
