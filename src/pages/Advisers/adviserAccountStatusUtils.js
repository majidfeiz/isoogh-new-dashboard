export const adviserSchool = (adviser, schoolId) => (adviser?.schools || []).find((school) => String(school?.id ?? school?.schoolId ?? school?.school_id) === String(schoolId)) || null
const membershipActive = school => {
  const value = school?.is_active ?? school?.isActive
  if ([true, 1, "1", "true"].includes(value)) return true
  if ([false, 0, "0", "false"].includes(value)) return false
  return null
}

export const adviserAccountActive = (adviser, schoolId) =>
  schoolId ? membershipActive(adviserSchool(adviser, schoolId)) : null

export const adviserAccountStatus = (adviser, schoolId) => {
  if (schoolId) {
    const active = adviserAccountActive(adviser, schoolId)
    return active == null ? "unknown" : active ? "active" : "inactive"
  }
  if (["active", "inactive", "mixed", "unassigned"].includes(adviser.status)) return adviser.status
  if (!Array.isArray(adviser.schools)) return "unknown"
  if (!adviser.schools.length) return "unassigned"
  const values = new Set(adviser.schools.map(membershipActive))
  if (values.has(true) && values.has(false)) return "mixed"
  if (values.has(null)) return "unknown"
  return values.has(true) ? "active" : "inactive"
}

export const withAdviserAccountStatus = (adviser, schoolId, isActive) => ({
  ...adviser,
  schools: (adviser?.schools || []).map((school) => String(school?.id ?? school?.schoolId ?? school?.school_id) === String(schoolId)
    ? { ...school, is_active: Boolean(isActive), isActive: Boolean(isActive) }
    : school),
})
export const adviserAccountErrorMessage = (error) => {
  const message = error?.response?.data?.message ?? error?.response?.data?.error
  if (Array.isArray(message)) return message.join("، ")
  if (message) return message
  if (error?.response?.status === 403) return "اجازه تغییر وضعیت حساب این مشاور را ندارید."
  if (error?.response?.status === 404) return "مشاور یا مجموعه موردنظر یافت نشد."
  return "تغییر وضعیت حساب مشاور انجام نشد."
}
export const INACTIVE_CONFIRMATION = "با غیرفعال‌سازی، ایجاد تماس ورودی و خروجی جدید برای این مشاور در این مجموعه مسدود می‌شود. سوابق حذف نمی‌شوند و تماس جاری یا تماس‌های از قبل در صف قطع نخواهند شد. ادامه می‌دهید؟"
