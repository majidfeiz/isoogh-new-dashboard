const countryFields = ["iranInitial", "iranRepeat", "foreignInitial", "foreignRepeat"]
export const FLOW_INFO = {
  captcha: ["دریافت کپچا", "حداکثر تعداد دریافت تصویر کپچا از هر IP در بازه تعیین‌شده"],
  login: ["تلاش ورود", "حداکثر تعداد ارسال فرم ورود از هر IP"],
  verify_otp: ["بررسی کد OTP", "حداکثر تعداد تلاش بررسی کد یک‌بارمصرف"],
  forgot_password: ["درخواست فراموشی رمز", "حداکثر تعداد درخواست شروع بازیابی رمز"],
  reset_password: ["ثبت رمز عبور جدید", "حداکثر تعداد تلاش نهایی reset password"],
}
export const TIME_FACTORS = { second: 1, minute: 60, hour: 3600, day: 86400 }
export const TIME_LABELS = { second: "ثانیه", minute: "دقیقه", hour: "ساعت", day: "روز" }
export const toSeconds = (value, unit) => Number(value) * TIME_FACTORS[unit]
export const displayTime = (seconds, units) => {
  const allowed = units || ["second", "minute", "hour"]
  const unit = [...allowed].reverse().find((key) => Number(seconds) % TIME_FACTORS[key] === 0) || allowed[0]
  return { value: Number(seconds) / TIME_FACTORS[unit], unit }
}
export const hydrateSettings = (data) => ({
  countryPolicy: data.countryPolicy ? { ...data.countryPolicy } : undefined,
  rateLimits: Object.fromEntries(Object.keys(FLOW_INFO).map((key) => [key, { limit: data.rateLimits?.[key]?.limit ?? "", window: displayTime(data.rateLimits?.[key]?.windowSeconds ?? 60, ["second", "minute", "hour"]) }])),
  initialFailureThreshold: data.initialFailureThreshold ?? "", repeatFailureThreshold: data.repeatFailureThreshold ?? "",
  initialBan: displayTime(data.initialBanSeconds ?? 60, ["minute", "hour", "day"]), repeatBan: displayTime(data.repeatBanSeconds ?? 60, ["minute", "hour", "day"]),
  strikeResetDays: data.strikeResetDays ?? "",
})
export const settingsPayload = (form) => ({
  ...(form.countryPolicy ? { countryPolicy: {
    enabled: form.countryPolicy.enabled,
    ...Object.fromEntries(countryFields.map(key => [key, Number(form.countryPolicy[key])])),
  } } : {}),
  rateLimits: Object.fromEntries(Object.keys(FLOW_INFO).map((key) => [key, { limit: Number(form.rateLimits[key].limit), windowSeconds: toSeconds(form.rateLimits[key].window.value, form.rateLimits[key].window.unit) }])),
  initialFailureThreshold: Number(form.initialFailureThreshold), repeatFailureThreshold: Number(form.repeatFailureThreshold),
  initialBanSeconds: toSeconds(form.initialBan.value, form.initialBan.unit), repeatBanSeconds: toSeconds(form.repeatBan.value, form.repeatBan.unit), strikeResetDays: Number(form.strikeResetDays),
})
const validInt = (value, min, max) => Number.isInteger(Number(value)) && value !== "" && Number(value) >= min && Number(value) <= max
export const validateSettings = (form) => {
  const errors = {}
  Object.keys(FLOW_INFO).forEach((key) => {
    if (!validInt(form.rateLimits[key].limit, 1, 1000)) errors[`${key}.limit`] = "عدد صحیح بین ۱ تا ۱۰۰۰ وارد کنید."
    if (!validInt(toSeconds(form.rateLimits[key].window.value, form.rateLimits[key].window.unit), 10, 86400)) errors[`${key}.windowSeconds`] = "بازه باید بین ۱۰ تا ۸۶۴۰۰ ثانیه باشد."
  })
  if (!validInt(form.initialFailureThreshold, 1, 20)) errors.initialFailureThreshold = "عدد صحیح بین ۱ تا ۲۰ وارد کنید."
  if (!validInt(form.repeatFailureThreshold, 1, 20)) errors.repeatFailureThreshold = "عدد صحیح بین ۱ تا ۲۰ وارد کنید."
  if (!validInt(toSeconds(form.initialBan.value, form.initialBan.unit), 60, 604800)) errors.initialBanSeconds = "مدت باید بین ۶۰ تا ۶۰۴۸۰۰ ثانیه باشد."
  if (!validInt(toSeconds(form.repeatBan.value, form.repeatBan.unit), 60, 2592000)) errors.repeatBanSeconds = "مدت باید بین ۶۰ تا ۲۵۹۲۰۰۰ ثانیه باشد."
  if (!validInt(form.strikeResetDays, 1, 365)) errors.strikeResetDays = "عدد صحیح بین ۱ تا ۳۶۵ وارد کنید."
  if (form.countryPolicy) countryFields.forEach(key => {
    if (!validInt(form.countryPolicy[key], 1, 20)) errors[key] = "عدد صحیح بین ۱ تا ۲۰ وارد کنید."
  })
  return errors
}
