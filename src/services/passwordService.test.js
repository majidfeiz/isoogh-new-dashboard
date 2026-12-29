import { apiPatch, apiPost } from "../helpers/httpClient.jsx"
import { login, requestPasswordReset, resetPassword, verifyOtp } from "./authService.jsx"
import { changePassword } from "./profileService.jsx"

jest.mock("../helpers/httpClient.jsx", () => ({
  apiGet: jest.fn(), apiPost: jest.fn(), apiPatch: jest.fn(),
}))
jest.mock("../helpers/authStorage.jsx", () => ({
  setAuthData: jest.fn(), clearAuthData: jest.fn(),
}))

beforeEach(() => jest.clearAllMocks())

test("requests a recovery code and unwraps response.data.data", async () => {
  const payload = { resetToken: "temporary", expiresIn: 120, resendAfter: 60 }
  apiPost.mockResolvedValue({ data: { data: payload } })
  await expect(requestPasswordReset("09123456789", { captchaToken: "cap", captchaAnswer: "11" })).resolves.toEqual(payload)
  expect(apiPost).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/password/forgot", {
    identifier: "09123456789", captchaToken: "cap", captchaAnswer: "11",
  }, { silent: true, preserveAuthOn401: true })
})

test("sends reset data with an independent mandatory captcha", async () => {
  apiPost.mockResolvedValue({ data: { data: null } })
  await resetPassword({ resetToken: "temporary", code: "76290", newPassword: "NewPassword123", captchaToken: "reset-cap", captchaAnswer: "9", confirmPassword: "ignored" })
  expect(apiPost).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/password/reset", {
    resetToken: "temporary", code: "76290", newPassword: "NewPassword123", captchaToken: "reset-cap", captchaAnswer: "9",
  }, { silent: true, preserveAuthOn401: true })
})

test("sends captcha in both login and OTP verification payloads", async () => {
  apiPost
    .mockResolvedValueOnce({ data: { data: { otpRequired: true, otpToken: "otp-token" } } })
    .mockResolvedValueOnce({ data: { data: { accessToken: "jwt", user: { id: 1 } } } })
  await login("user", "secret", false, { captchaToken: "login-cap", captchaAnswer: "3" })
  await verifyOtp("otp-token", "12345", false, { captchaToken: "otp-cap", captchaAnswer: "4" })
  expect(apiPost).toHaveBeenNthCalledWith(1, "http://127.0.0.1:8040/auth/login", expect.objectContaining({ captchaToken: "login-cap", captchaAnswer: "3" }), { silent: true, preserveAuthOn401: true })
  expect(apiPost).toHaveBeenNthCalledWith(2, "http://127.0.0.1:8040/auth/verify-otp", expect.objectContaining({ otpToken: "otp-token", code: "12345", captchaToken: "otp-cap", captchaAnswer: "4" }), { silent: true, preserveAuthOn401: true })
})

test("trims only identifier and sends a password with spaces and special characters unchanged", async () => {
  apiPost.mockResolvedValue({ data: { data: { otpRequired: true, otpToken: "otp-token" } } })
  await login("  user-name  ", "  P@ss فارسی ۱۲۳  ", false, { captchaToken: "login-cap", captchaAnswer: "123456" })
  expect(apiPost).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/login", {
    identifier: "user-name", password: "  P@ss فارسی ۱۲۳  ", rememberMe: false,
    captchaToken: "login-cap", captchaAnswer: "123456",
  }, { silent: true, preserveAuthOn401: true })
})

test("sends the new password unchanged and never sends confirmPassword", async () => {
  apiPost.mockResolvedValue({ data: { data: null } })
  await resetPassword({ resetToken: "memory-token", code: "123456", newPassword: "  New P@ss ۱۲۳  ", confirmPassword: "must-not-be-sent", captchaToken: "reset-cap", captchaAnswer: "654321" })
  const body = apiPost.mock.calls[0][1]
  expect(body.newPassword).toBe("  New P@ss ۱۲۳  ")
  expect(body).not.toHaveProperty("confirmPassword")
})

test("change password excludes confirmation and preserves auth on a wrong-current-password response", async () => {
  apiPatch.mockResolvedValue({ data: { data: null } })
  await changePassword({ current_password: "old", new_password: "new-password", confirm_password: "ignored" })
  expect(apiPatch).toHaveBeenCalledWith("http://127.0.0.1:8040/profile/password", {
    current_password: "old", new_password: "new-password",
  }, { silent: true, preserveAuthOn401: true })
})
