const studentFields = {
  adviserId: "مشاور",
  capacity: "سقف دانش‌آموز",
  activeCount: "مصرف یکتا",
  remainingCapacity: "ظرفیت آزاد",
  requested: "تعداد در درخواست پس از حذف اعضای همین فرم",
  existingStudents: "مشترک با فرم‌های ماه",
  newStudents: "مصرف جدید",
  projected: "مجموع پس از درخواست",
  overCapacityBy: "مازاد",
}
const adviserFields = {
  capacity: "سقف مشاوران مجموعه",
  usedBefore: "مصرف قبلی",
  newAdvisers: "مشاوران جدید",
  requested: "مجموع مشاوران یکتای نیازمند ظرفیت پس از درخواست",
  additionalAdvisers: "کسری کل",
}
export const isStudentConflict = (code) =>
  ["MONTHLY_STUDENT_LIMIT", "ADVISER_CAPACITY_INVOICE_REQUIRED"].includes(code)

export function adviserCapacityConflict(error) {
  if (error?.response?.status !== 409) return null
  const body = error.response.data ?? {}
  const payload = body.code || body.message ? body : (body.data ?? body)
  const { code, period, caseId, message, selection } = payload
  const adviser = code === "MONTHLY_ADVISER_LIMIT"
  const student = isStudentConflict(code)
  const server = Array.isArray(message) ? message.join("، ") : typeof message === "string" ? message : ""
  const parts = [server]
  if (adviser || student) {
    if (period) parts.push("ماه " + (period.jalaliLabel ?? period))
    if (!(student && payload.requested === 0 && server)) {
      for (const [field, label] of Object.entries(adviser ? adviserFields : studentFields)) {
        if (payload[field] != null) parts.push(label + " " + payload[field])
      }
    }
    if (adviser && selection?.removeCount != null)
      parts.push("تعداد لازم برای برداشتن تیک در درخواست قبلی " + selection.removeCount)
  }
  if (caseId != null) parts.push("کد پیگیری " + caseId)
  return { payload, message: parts.filter(Boolean).join(" · ") || "ثبت درخواست ممکن نشد." }
}

export function notifyCapacityChanged(formId) {
  window.dispatchEvent(
    new CustomEvent("adviser-form-capacity:refresh", { detail: { formId: String(formId) } }),
  )
}
