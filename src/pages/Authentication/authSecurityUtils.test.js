import { asciiDigits, authSecurityError, captchaAnswerValue, captchaPayload, isPasswordResetRequired } from "./authSecurityUtils.js"

test("normalizes Persian and Arabic digits without evaluating captcha question", () => {
  expect(asciiDigits("۱۲٣۴۵")).toBe("12345")
  expect(captchaAnswerValue(" ۱۲٣-۴۵۶۷ ")).toBe("123456")
})

test("detects only the dedicated forced password-reset response", () => {
  expect(isPasswordResetRequired({ response: { status: 401, data: { code: "PASSWORD_RESET_REQUIRED" } } })).toBe(true)
  expect(isPasswordResetRequired({ response: { status: 401, data: { data: { code: "PASSWORD_RESET_REQUIRED" } } } })).toBe(true)
  expect(isPasswordResetRequired({ response: { status: 401, data: { code: "INVALID_CREDENTIALS" } } })).toBe(false)
})

test("builds an in-memory captcha payload and normalizes security errors", () => {
  expect(captchaPayload({ captchaToken: "once" }, "۱۲")).toEqual({ captchaToken: "once", captchaAnswer: "12" })
  expect(authSecurityError({ response: { status: 429, data: { code: "AUTH_IP_BLOCKED", message: "blocked", retryAfter: 30 } } })).toEqual(expect.objectContaining({ code: "AUTH_IP_BLOCKED", retryAfter: 30 }))
})

test("uses Retry-After seconds when the proxy only sends a header", () => {
  const response = { status: 429, headers: { "retry-after": "42" } }
  expect(authSecurityError({ response })).toMatchObject({ retryAfter: 42, code: "AUTH_RATE_LIMITED" })
  expect(authSecurityError({ response: { ...response, data: { data: { retryAfter: 5 } } } }).retryAfter).toBe(5)
  expect(authSecurityError({ response: { ...response, headers: { "retry-after": "Infinity" } } }).retryAfter).toBe(0)
})
