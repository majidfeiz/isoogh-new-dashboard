import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom"
import ForgetPassword from "./ForgetPassword"
import { clearAuthData } from "../../helpers/authStorage.jsx"
import { getLoginCaptcha, requestPasswordReset, resetPassword } from "../../services/authService.jsx"

jest.mock("../../services/authService.jsx", () => ({
  getLoginCaptcha: jest.fn(), requestPasswordReset: jest.fn(), resetPassword: jest.fn(),
}))
jest.mock("../../helpers/authStorage.jsx", () => ({ clearAuthData: jest.fn() }))

const LoginResult = () => {
  const location = useLocation()
  return <div>{location.state?.message || "login"}</div>
}
const renderPage = (initialEntry = "/forgot-password") => render(<MemoryRouter initialEntries={[initialEntry]}><Routes>
  <Route path="/forgot-password" element={<ForgetPassword />} />
  <Route path="/login" element={<LoginResult />} />
</Routes></MemoryRouter>)

beforeEach(() => {
  jest.clearAllMocks()
  getLoginCaptcha.mockResolvedValue({ enabled: true, captchaToken: "captcha-token", imageDataUrl: "data:image/svg+xml;base64,PHN2Zy8+", expiresIn: 120 })
  requestPasswordReset.mockResolvedValue({ resetToken: "memory-only", expiresIn: 120, resendAfter: 60, message: "پیام عمومی" })
})

async function reachResetStep() {
  renderPage()
  fireEvent.change(await screen.findByLabelText("نام کاربری یا شماره موبایل"), { target: { value: "09123456789" } })
  fireEvent.change(screen.getByLabelText("پاسخ کپچا"), { target: { value: "۲۲۲۲۲۲" } })
  fireEvent.click(screen.getByRole("button", { name: "ارسال کد بازیابی" }))
  await screen.findByText("پیام عمومی")
}

test("requests code, displays server countdowns and disables early resend", async () => {
  await reachResetStep()
  expect(requestPasswordReset).toHaveBeenCalledWith("09123456789", { captchaToken: "captcha-token", captchaAnswer: "222222" })
  expect(screen.getByText("اعتبار کد: 2:00")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "ارسال مجدد (1:00)" })).toBeDisabled()
})

test("prefills only the identifier for a forced reset and receives a fresh captcha", async () => {
  renderPage({ pathname: "/forgot-password", state: { reason: "PASSWORD_RESET_REQUIRED", identifier: "forced-user", password: "must-not-be-used" } })
  expect(await screen.findByDisplayValue("forced-user")).toBeInTheDocument()
  expect(screen.getByText(/بروزرسانی امنیتی/)).toBeInTheDocument()
  expect(getLoginCaptcha).toHaveBeenCalledTimes(1)
  expect(screen.getByLabelText("پاسخ کپچا")).toHaveValue("")
})

test("enables submit after fields are complete and shows password mismatch on validation", async () => {
  await reachResetStep()
  fireEvent.change(screen.getByLabelText("کد بازیابی شش‌رقمی"), { target: { value: "762900" } })
  fireEvent.change(screen.getByLabelText("رمز عبور جدید"), { target: { value: "NewPassword123" } })
  fireEvent.change(screen.getByLabelText("تکرار رمز عبور جدید"), { target: { value: "different" } })
  fireEvent.change(screen.getByLabelText("پاسخ کپچای بازیابی"), { target: { value: "222222" } })
  expect(screen.getByRole("button", { name: "ثبت رمز جدید" })).toBeEnabled()
  fireEvent.click(screen.getByRole("button", { name: "ثبت رمز جدید" }))
  expect(screen.getByText("تکرار رمز عبور مطابقت ندارد")).toBeInTheDocument()
})

test("explains the ten-character password requirement instead of silently disabling submit", async () => {
  await reachResetStep()
  fireEvent.change(screen.getByLabelText("کد بازیابی شش‌رقمی"), { target: { value: "762900" } })
  fireEvent.change(screen.getByLabelText("رمز عبور جدید"), { target: { value: "12345678" } })
  fireEvent.change(screen.getByLabelText("تکرار رمز عبور جدید"), { target: { value: "12345678" } })
  fireEvent.change(screen.getByLabelText("پاسخ کپچای بازیابی"), { target: { value: "222222" } })
  expect(screen.getByRole("button", { name: "ثبت رمز جدید" })).toBeEnabled()
  expect(screen.getByText("رمز جدید باید حداقل ۱۰ کاراکتر باشد")).toBeInTheDocument()
})

test("offers a new code after a 401 reset failure", async () => {
  resetPassword.mockRejectedValue({ response: { status: 401 } })
  await reachResetStep()
  fireEvent.change(screen.getByLabelText("کد بازیابی شش‌رقمی"), { target: { value: "762900" } })
  fireEvent.change(screen.getByLabelText("رمز عبور جدید"), { target: { value: "NewPassword123" } })
  fireEvent.change(screen.getByLabelText("تکرار رمز عبور جدید"), { target: { value: "NewPassword123" } })
  fireEvent.change(screen.getByLabelText("پاسخ کپچای بازیابی"), { target: { value: "222222" } })
  fireEvent.click(screen.getByRole("button", { name: "ثبت رمز جدید" }))
  expect(await screen.findByText(/کد بازیابی اشتباه/)).toBeInTheDocument()
  await waitFor(() => expect(getLoginCaptcha).toHaveBeenCalledTimes(3))
})

test("prevents parallel reset requests while the first request is pending", async () => {
  let resolveReset
  resetPassword.mockImplementation(() => new Promise((resolve) => { resolveReset = resolve }))
  await reachResetStep()
  fireEvent.change(screen.getByLabelText("کد بازیابی شش‌رقمی"), { target: { value: "762900" } })
  fireEvent.change(screen.getByLabelText("رمز عبور جدید"), { target: { value: "  NewPassword123  " } })
  fireEvent.change(screen.getByLabelText("تکرار رمز عبور جدید"), { target: { value: "  NewPassword123  " } })
  fireEvent.change(screen.getByLabelText("پاسخ کپچای بازیابی"), { target: { value: "222222" } })
  const submit = screen.getByRole("button", { name: "ثبت رمز جدید" })
  fireEvent.click(submit)
  fireEvent.click(submit)
  expect(resetPassword).toHaveBeenCalledTimes(1)
  expect(resetPassword.mock.calls[0][0].newPassword).toBe("  NewPassword123  ")
  expect(submit).toBeDisabled()
  resolveReset()
  await waitFor(() => expect(clearAuthData).toHaveBeenCalled())
})

test("clears prior auth and redirects after a successful reset", async () => {
  resetPassword.mockResolvedValue(undefined)
  await reachResetStep()
  fireEvent.change(screen.getByLabelText("کد بازیابی شش‌رقمی"), { target: { value: "762900" } })
  fireEvent.change(screen.getByLabelText("رمز عبور جدید"), { target: { value: "NewPassword123" } })
  fireEvent.change(screen.getByLabelText("تکرار رمز عبور جدید"), { target: { value: "NewPassword123" } })
  fireEvent.change(screen.getByLabelText("پاسخ کپچای بازیابی"), { target: { value: "222222" } })
  fireEvent.click(screen.getByRole("button", { name: "ثبت رمز جدید" }))
  await waitFor(() => expect(clearAuthData).toHaveBeenCalled())
  expect(await screen.findByText("رمز عبور با موفقیت تغییر کرد؛ با رمز جدید وارد شوید")).toBeInTheDocument()
})

test("429 disables repeated submissions, then only refreshes the captcha", async () => {
  requestPasswordReset.mockRejectedValueOnce({ response: { status: 429, headers: { "retry-after": "1" } } })
  renderPage()
  fireEvent.change(await screen.findByLabelText("نام کاربری یا شماره موبایل"), { target: { value: "demo" } })
  fireEvent.change(screen.getByLabelText("پاسخ کپچا"), { target: { value: "۲۲۲۲۲۲" } })
  const button = screen.getByRole("button", { name: "ارسال کد بازیابی" })
  fireEvent.click(button)
  expect(await screen.findByText("0:01")).toBeInTheDocument()
  expect(button).toBeDisabled()
  fireEvent.submit(button.closest("form"))
  await waitFor(() => expect(getLoginCaptcha).toHaveBeenCalledTimes(2), { timeout: 3000 })
  expect(requestPasswordReset).toHaveBeenCalledTimes(1)
  expect(screen.getByLabelText("پاسخ کپچا")).toHaveValue("")
})

test("clears the OTP and both password fields when the server lifetime ends", async () => {
  requestPasswordReset.mockResolvedValueOnce({ resetToken: "memory-only", expiresIn: 1, resendAfter: 1, message: "پیام عمومی" })
  await reachResetStep()
  const fields = ["کد بازیابی شش‌رقمی", "رمز عبور جدید", "تکرار رمز عبور جدید"].map(label => screen.getByLabelText(label))
  fields.forEach((field, index) => fireEvent.change(field, { target: { value: index ? "NewPassword123" : "762900" } }))
  await waitFor(() => expect(fields[0]).toBeDisabled(), { timeout: 3000 })
  fields.forEach(field => expect(field).toHaveValue(""))
  expect(screen.getByRole("button", { name: "ثبت رمز جدید" })).toBeDisabled()
  expect(requestPasswordReset).toHaveBeenCalledTimes(1)
  expect(resetPassword).not.toHaveBeenCalled()
})
