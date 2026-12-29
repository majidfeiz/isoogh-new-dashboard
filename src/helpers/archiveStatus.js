export function archiveWarning(error, bulk = false) {
  const response = error?.response
  const body = response?.data
  if (response?.status !== 409 || (body?.code ?? body?.data?.code) !== "ARCHIVE_STATE_UNCONFIRMED") return null
  return bulk
    ? "نتیجه قطعی نیست. ممکن است بخشی از فایل ثبت شده باشد. پیش از ارسال مجدد، گزارش ورود فایل و وضعیت حساب و دانش‌آموز را بررسی کنید."
    : "وضعیت نهایی تأیید نشد. پیش از تکرار عملیات، وضعیت حساب کاربر و دانش‌آموز را بررسی کنید."
}

const archiveMessages = new Map([
  ["account_archived_only", "حساب کاربر آرشیو است، پرونده دانش‌آموز فعال است."],
  ["student_archived_only", "حساب کاربر فعال است، پرونده دانش‌آموز آرشیو است."],
  ["missing_account", "حساب مرتبط با دانش‌آموز پیدا نشد."],
  ["multiple_students", "چند پرونده دانش‌آموز به این حساب متصل است."],
])

export function archiveMismatch(status) {
  return archiveMessages.get(status) || null
}
