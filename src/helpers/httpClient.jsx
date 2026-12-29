import { sessionSignal } from "./sessionRequests"
import React from "react"
import { isPanelApi } from "./panelRequest"
// src/helpers/httpClient.jsx

import axios from "axios"
import { API_BASE_URL } from "../helpers/apiRoutes.jsx"
import { getAccessToken, clearAuthData } from "./authStorage.jsx"
import { toast } from "react-toastify"

const PERSIAN_STATUS = {
  400: "درخواست نامعتبر است",
  401: "احراز هویت ناموفق بود",
  403: "شما دسترسی کافی ندارید",
  404: "منبع مورد نظر یافت نشد",
  409: "تعارض در داده‌ها",
  422: "اطلاعات ارسالی معتبر نیست",
  429: "درخواست بیش از حد — لطفا کمی صبر کنید",
  500: "خطای داخلی سرور",
  502: "سرور موقتاً در دسترس نیست",
  503: "سرویس موقتاً در دسترس نیست",
}

const http = axios.create({
  baseURL: API_BASE_URL,
})

http.interceptors.request.use(
  (config) => {
    config.withCredentials = false
    const token = getAccessToken()
    if (token && isPanelApi(config)) {
      config.signal = sessionSignal(config.signal)
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

http.interceptors.response.use(
  (response) => {
    const config = response.config
    const authorization = config?.headers?.Authorization
    if (authorization && isPanelApi(config) && authorization !== `Bearer ${getAccessToken()}`) {
      throw new axios.CanceledError("نشست درخواست تغییر کرده است")
    }
    return response
  },
  async (error) => {
    if (error?.code === "ERR_CANCELED") {
      return Promise.reject(error)
    }

    const status = error?.response?.status

    if (status === 403 && error.response?.data?.code === "RECENT_LOGIN_REQUIRED") {
      const current = getAccessToken()
      if (current && error.config?.headers?.Authorization === `Bearer ${current}` && isPanelApi(error.config)) {
        toast.warning(
          <div dir="rtl">
            <p>عملیات انجام نشد. با حساب اصلی وارد شوید و ظرف پنج دقیقه دوباره تأیید کنید. با خروج، تغییرات ذخیره‌نشده از دست می‌روند.</p>
            <button type="button" className="btn btn-warning btn-sm" onClick={() => {
              if (getAccessToken() === current) window.location.assign("/logout")
            }}>خروج و ورود مجدد</button>
          </div>,
          { toastId: "admin-recent-login", autoClose: 15000, closeOnClick: true }
        )
      }
      return Promise.reject(error)
    }

    if (status === 401 && getAccessToken() && error.config?.headers?.Authorization === `Bearer ${getAccessToken()}` && isPanelApi(error.config) && !error.config.preserveAuthOn401) {
      clearAuthData()
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/login"
      ) {
        window.location.replace("/login")
      }
    }

    if (status >= 500) {
      error.response.data = { message: PERSIAN_STATUS[status] || PERSIAN_STATUS[503] }
    }

    // اگر پاسخ blob بود و json دارد، تبدیلش کنیم تا message خوانده شود
    const data = error?.response?.data
    if (data instanceof Blob) {
      try {
        const text = await data.text()
        const parsed = JSON.parse(text)
        error.response.data = parsed
      } catch {
        // blob قابل خواندن نبود
      }
    }

    const extractMessage = () => {
      const d = error?.response?.data
      if (!d) return null
      if (typeof d === "string") return d

      if (Array.isArray(d?.message)) {
        return d.message.filter(Boolean).join("، ")
      }

      return (
        d?.message ||
        d?.error ||
        d?.errors?.[0]?.message ||
        d?.errors?.[0] ||
        null
      )
    }

    const msg =
      extractMessage() ||
      PERSIAN_STATUS[status] ||
      (error?.code === "ERR_NETWORK" ? "خطا در اتصال به سرور" : null) ||
      "خطای نامشخص از سرور"

    // config.silent = true باعث می‌شود toast نمایش داده نشود (مثلاً در فرم لاگین)
    const errorPayload = error?.response?.data?.data ?? error?.response?.data
    const isSupportFormEnded = status === 403 && errorPayload?.code === "SUPPORT_FORM_ENDED"
    const isActiveAdviserCall = status === 409 && errorPayload?.code === "ADVISER_CALL_ALREADY_QUEUED"
    const formConflict = status === 409 && error.config?.handleConflictInline
    if (!formConflict && !error.config?.silent && !isSupportFormEnded && !isActiveAdviserCall) {
      toast.error(msg, { autoClose: 4000 })
    }

    // eslint-disable-next-line no-console
    if (!error.config?.skipErrorLog) console.error("[API ERROR]", { status: Number(status) || 0 })

    return Promise.reject(error)
  }
)

export const apiGet = (url, config = {}) => http.get(url, config)
export const apiPost = (url, data = {}, config = {}) =>
  http.post(url, data, config)
export const apiPut = (url, data = {}, config = {}) =>
  http.put(url, data, config)
export const apiPatch = (url, data = {}, config = {}) =>
  http.patch(url, data, config)
export const apiDelete = (url, config = {}) => http.delete(url, config)

export default http
