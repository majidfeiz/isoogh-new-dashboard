// src/services/authService.jsx

import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx"
import { apiPost, apiGet } from "../helpers/httpClient.jsx"
import { getAccessToken, setAuthData, clearAuthData } from "../helpers/authStorage.jsx"

export async function getLoginCaptcha() {
  const url = getApiUrl(API_ROUTES.auth.captcha)
  const response = await apiGet(url, { silent: true, preserveAuthOn401: true })
  return response?.data?.data ?? response?.data ?? { enabled: true }
}

export async function requestPasswordReset(identifier, captcha) {
  const payload = { identifier, captchaToken: captcha?.captchaToken, captchaAnswer: captcha?.captchaAnswer }
  const response = await apiPost(
    getApiUrl(API_ROUTES.auth.forgotPassword),
    payload,
    { silent: true, preserveAuthOn401: true }
  )
  return response?.data?.data
}

export async function resetPassword({ resetToken, code, newPassword, captchaToken, captchaAnswer }) {
  await apiPost(
    getApiUrl(API_ROUTES.auth.resetPassword),
    { resetToken, code, newPassword, captchaToken, captchaAnswer },
    { silent: true, preserveAuthOn401: true }
  )
}

// مرحله اول ورود: ارسال identifier + password، دریافت otpToken
export async function login(identifier, password, rememberMe = false, captcha) {
  const url = getApiUrl(API_ROUTES.auth.login)
  const payload = { identifier: String(identifier ?? "").trim(), password, rememberMe }

  payload.captchaToken = captcha?.captchaToken
  payload.captchaAnswer = captcha?.captchaAnswer

  const response = await apiPost(url, payload, { silent: true, preserveAuthOn401: true })
  // response: { data: { otpToken, maskedPhone, expiresIn, resendAfter } }
  return response?.data?.data
}

// مرحله دوم ورود: ارسال otpToken + کد OTP، دریافت JWT
export async function verifyOtp(otpToken, code, rememberMe = false, captcha) {
  const url = getApiUrl(API_ROUTES.auth.verifyOtp)
  const response = await apiPost(url, { otpToken, code, rememberMe, captchaToken: captcha?.captchaToken, captchaAnswer: captcha?.captchaAnswer }, { silent: true, preserveAuthOn401: true })
  const { accessToken, user } = response.data.data
  setAuthData({ accessToken, user, rememberMe })
  return { accessToken, user }
}

export async function getMe() {
  const url = getApiUrl(API_ROUTES.auth.me)
  const response = await apiGet(url)
  return response?.data?.data ?? response?.data ?? null
}

export async function logoutApi() {
  const token = getAccessToken()
  const url = getApiUrl(API_ROUTES.auth.logout)
  try {
    await apiPost(url, {})
  } finally {
    if (token === getAccessToken()) clearAuthData()
  }
}

export function logout() {
  clearAuthData()
}
