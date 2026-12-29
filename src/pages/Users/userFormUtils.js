import { toUserCreatePayload, validateCreateUserPayload } from "../../services/userCreateContract.js"

const USER_WRITABLE_FIELDS = ["name", "email", "username", "ssn", "phone"]

export function normalizeDigits(value) {
  return String(value ?? "").replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 1776)).replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 1632))
}

export function isAdminUser(user) {
  return (user?.roles || []).some((role) => {
    const name = String(role?.name || role?.slug || role?.label || "").toLowerCase()
    return ["admin", "super_admin", "super-admin", "super admin"].includes(name)
  })
}

export function withAccountType(form = {}, accountType) {
  const next = { ...form, accountType }
  if (accountType === "student") delete next.isSuperAdviser
  return next
}

export function buildUserPayload(form = {}, { isEdit = false, isAdmin = false } = {}) {
  if (!isEdit) return toUserCreatePayload(form, { includeSchoolIds: isAdmin })
  const payload = USER_WRITABLE_FIELDS.reduce((result, field) => {
    const value = field === "phone" || field === "ssn" ? normalizeDigits(form[field]).trim() : String(form[field] ?? "").trim()
    result[field] = value || null
    return result
  }, {})
  if (String(form.password ?? "").length > 0) payload.password = form.password
  if (isAdmin) payload.schoolIds = (form.schoolIds || []).map(Number).filter((id) => Number.isInteger(id) && id > 0)
  return payload
}

export function userDetailsToForm(user = {}) {
  return {
    name: user.name || "",
    email: user.email || "",
    username: user.username || "",
    ssn: user.ssn || "",
    phone: user.phone || "",
    password: "",
    confirmPassword: "",
    accountType: user.accountType || "",
    isSuperAdviser: user.accountType === "adviser" && Boolean(user.isSuperAdviser),
    schoolIds: (user.schoolIds || []).map(String),
  }
}

export function validateUserForm(form = {}, { isEdit = false, isAdmin = false } = {}) {
  if (!isEdit) {
    const payload = toUserCreatePayload(form, { includeSchoolIds: isAdmin })
    const errors = validateCreateUserPayload(payload, { requireSchoolIds: isAdmin })
    if (form.password !== String(form.confirmPassword ?? "")) errors.confirmPassword = ["تکرار رمز عبور با رمز عبور مطابقت ندارد"]
    const email = String(form.email ?? "").trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = ["ایمیل معتبر وارد کنید"]
    return errors
  }
  const errors = {}
  const username = String(form.username ?? "").trim()
  const password = String(form.password ?? "")
  const phone = normalizeDigits(form.phone).trim()
  const ssn = normalizeDigits(form.ssn).trim()
  const email = String(form.email ?? "").trim()
  if (!String(form.name ?? "").trim()) errors.name = ["نام الزامی است"]
  if (!username) errors.username = ["نام کاربری الزامی است"]
  if ((!isEdit || password) && password.length < 10) errors.password = ["رمز عبور باید حداقل ۱۰ کاراکتر باشد"]
  if (password && password !== String(form.confirmPassword ?? "")) errors.confirmPassword = ["تکرار رمز عبور با رمز عبور مطابقت ندارد"]
  if (!phone) errors.phone = ["شماره موبایل الزامی است"]
  if (ssn && !/^\d{10}$/.test(ssn)) errors.ssn = ["کد ملی باید دقیقاً ۱۰ رقم باشد"]
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = ["ایمیل معتبر وارد کنید"]
  return errors
}

export function getUserApiErrors(error) {
  const body = error?.response?.data?.data || error?.response?.data || {}
  if (error?.response?.status === 409 && body.code === "ACCOUNT_UPDATE_CONFLICT") {
    return {
      fieldErrors: {},
      message: "این حساب هم‌زمان در حال تغییر است یا اطلاعات آن تغییر کرده است. قبل از ذخیره مجدد، صفحه را تازه کنید و اطلاعات را بررسی کنید.",
    }
  }
  if (error?.response?.status === 409 && body.code === "REGISTRATION_IN_PROGRESS") {
    return {
      registrationInProgress: true,
      fieldErrors: {},
      message: "ثبت این حساب در حال انجام است. پیش از ارسال مجدد، فهرست را بررسی کنید.",
    }
  }
  const fieldErrors = {}
  if (body.errors && !Array.isArray(body.errors) && typeof body.errors === "object") {
    Object.entries(body.errors).forEach(([field, messages]) => { fieldErrors[field] = Array.isArray(messages) ? messages : [String(messages)] })
  }
  const rawMessage = Array.isArray(body.message) ? body.message.join("، ") : body.message
  const message = String(rawMessage || "")
  const lower = message.toLowerCase()
  if (!fieldErrors.username && lower.includes("username")) fieldErrors.username = ["این نام کاربری قبلاً ثبت شده است"]
  if (!fieldErrors.phone && lower.includes("phone")) fieldErrors.phone = ["این شماره موبایل قبلاً ثبت شده است"]
  if (!fieldErrors.schoolIds && (lower.includes("school") || message.includes("مدرسه"))) fieldErrors.schoolIds = [message || "مجموعه انتخاب‌شده معتبر نیست"]
  const invalidAccountType = lower.includes("accounttype")
  if (!fieldErrors.accountType && invalidAccountType) fieldErrors.accountType = ["نوع حساب ارسالی نامعتبر است؛ صفحه را تازه‌سازی کنید"]
  if (error?.fieldErrors) Object.assign(fieldErrors, error.fieldErrors)
  const statusMessages = { 400: "اطلاعات فرم معتبر نیست.", 403: "شما مجوز انجام این عملیات را ندارید.", 404: "کاربر یا مجموعه موردنظر یافت نشد.", 409: "اطلاعات واردشده با یک رکورد موجود تداخل دارد." }
  return { fieldErrors, message: invalidAccountType ? "نوع حساب ارسالی نامعتبر است؛ صفحه را تازه‌سازی کنید" : message || statusMessages[error?.response?.status] || "ذخیره اطلاعات کاربر انجام نشد. لطفاً دوباره تلاش کنید." }
}
