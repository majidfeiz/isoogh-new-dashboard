export const asciiDigits = (value = "") => String(value)
  .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
  .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))

export const captchaAnswerValue = (value = "") => asciiDigits(value).replace(/\D/g, "").slice(0, 6)

export const authSecurityError = (error) => {
  const payload = error?.response?.data?.data ?? error?.response?.data ?? {}
  const headers = error?.response?.headers
  const header = headers?.get?.("Retry-After") ?? headers?.["retry-after"] ?? headers?.["Retry-After"]
  const retryAfter = [payload?.retryAfter, header].map(Number)
    .find(value => Number.isSafeInteger(value) && value > 0) || 0
  return {
    status: error?.response?.status,
    code: payload?.code || (retryAfter && error?.response?.status === 429 ? "AUTH_RATE_LIMITED" : undefined),
    message: Array.isArray(payload?.message) ? payload.message.join("، ") : payload?.message,
    retryAfter,
    blockedUntil: payload?.blockedUntil || null,
  }
}

export const isPasswordResetRequired = (error) => {
  const payload = error?.response?.data?.data ?? error?.response?.data ?? {}
  return error?.response?.status === 401 && payload?.code === "PASSWORD_RESET_REQUIRED"
}

export const captchaPayload = (challenge, answer) => ({
  captchaToken: challenge?.captchaToken || "",
  captchaAnswer: captchaAnswerValue(answer),
})
