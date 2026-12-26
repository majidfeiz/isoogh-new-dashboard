export function archiveWarning(error, bulk = false) {
  const response = error?.response
  const body = response?.data
  if (response?.status !== 409 || (body?.code ?? body?.data?.code) !== "ARCHIVE_STATE_UNCONFIRMED") return null
  return bulk
    ? "نتیجه قطعی نیست. ممکن است بخشی از فایل ثبت شده باشد. پیش از ارسال مجدد، گزارش ورود فایل و وضعیت حساب و دانش‌آموز را بررسی کنید."
    : "وضعیت نهایی تأیید نشد. پیش از تکرار عملیات، وضعیت حساب کاربر و دانش‌آموز را بررسی کنید."
}
