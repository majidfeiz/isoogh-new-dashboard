import { resetSessionRequests } from "./sessionRequests"
// src/helpers/authStorage.jsx

const TAB_ONLY = "isoogh_tab_only"
const TOKEN_KEY = "isoogh_access_token"
const USER_KEY = "isoogh_user"
const PERMISSIONS_KEY = "isoogh_permissions"
export const AUTH_CLEARED_EVENT = "isoogh:auth-cleared"

const SWITCH_CALLBACK_TOKEN_KEY = "switchCallbackToken"
const SWITCH_ORIGINAL_USER_KEY = "originalUser"

function normalizePermissions(user) {
  const effective = user?.effectivePermissions
  if (Array.isArray(effective)) {
    return effective
      .map((x) => (typeof x === "string" ? x.trim() : null))
      .filter((x) => x && x.length > 0)
  }
  const list = user?.permissions
  if (!Array.isArray(list)) return []
  return list
    .map((p) => (typeof p === "string" ? p.trim() : p?.name?.trim()))
    .filter((x) => typeof x === "string" && x.length > 0)
}

// ذخیره توکن و اطلاعات کاربر بعد از لاگین
// اگر rememberMe=true → localStorage (پایدار)، در غیر این صورت → sessionStorage (تا بستن مرورگر)
export function setAuthData({ accessToken, user, rememberMe = activeStore() === localStorage && !!getAccessToken() }) {
  const primary = rememberMe ? localStorage : sessionStorage
  const other = rememberMe ? sessionStorage : localStorage
  const replaceOther = rememberMe || !isTabSession()

  if (accessToken && accessToken !== getAccessToken()) resetSessionRequests()
  if (accessToken) {
    if (rememberMe) sessionStorage.removeItem(TAB_ONLY)
    else sessionStorage.setItem(TAB_ONLY, "1")
    primary.setItem(TOKEN_KEY, accessToken)
    if (replaceOther) other.removeItem(TOKEN_KEY)
  }

  if (user) {
    primary.setItem(USER_KEY, JSON.stringify(user))
    const permissions = normalizePermissions(user)
    primary.setItem(PERMISSIONS_KEY, JSON.stringify(permissions))
    if (replaceOther) other.removeItem(USER_KEY)
    if (replaceOther) other.removeItem(PERMISSIONS_KEY)
  } else {
    primary.setItem(PERMISSIONS_KEY, JSON.stringify([]))
  }
}

export function isTabSession() {
  return !!(sessionStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TAB_ONLY))
}

function activeStore() {
  return isTabSession() ? sessionStorage : localStorage
}
export function getAccessToken() {
  return activeStore().getItem(TOKEN_KEY)
}

export function getAuthUser() {
  const raw = activeStore().getItem(USER_KEY)
  try {
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function getAuthPermissions() {
  const raw = activeStore().getItem(PERMISSIONS_KEY)
  try {
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function clearAuthData() {
  resetSessionRequests()
  clearSwitchData()
  const s = activeStore()
  s.removeItem(TOKEN_KEY)
  s.removeItem(USER_KEY)
  s.removeItem(PERMISSIONS_KEY)

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(AUTH_CLEARED_EVENT))
  }
}

export function isLoggedIn() {
  return !!getAccessToken()
}

export function setSwitchData({ callbackToken, originalUser }) {
  if (callbackToken) {
    activeStore().setItem(SWITCH_CALLBACK_TOKEN_KEY, callbackToken)
  }
  if (originalUser) {
    activeStore().setItem(SWITCH_ORIGINAL_USER_KEY, JSON.stringify(originalUser))
  }
}

export function getSwitchCallbackToken() {
  return activeStore().getItem(SWITCH_CALLBACK_TOKEN_KEY) || null
}

export function getOriginalUser() {
  const raw = activeStore().getItem(SWITCH_ORIGINAL_USER_KEY)
  try {
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function clearSwitchData() {
  activeStore().removeItem(SWITCH_CALLBACK_TOKEN_KEY)
  activeStore().removeItem(SWITCH_ORIGINAL_USER_KEY)
}
