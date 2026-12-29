import { isPanelApi } from "./panelRequest"
import { io as connect } from "socket.io-client"
import { getAccessToken, clearAuthData } from "./authStorage.jsx"

export function io(url, options) {
  const token = options?.auth?.token
  if (!isPanelApi({ url, baseURL: window.location.href })) throw new Error("مقصد اتصال زنده نامعتبر است")
  const socket = connect(url, { ...options, withCredentials: false })
  socket.on("auth.session-ended", () => {
    if (!token || token !== getAccessToken()) return
    clearAuthData()
    window.location.replace("/login")
  })
  return socket
}
