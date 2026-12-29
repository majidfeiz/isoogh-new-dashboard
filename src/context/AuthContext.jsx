// src/context/AuthContext.jsx
import PropTypes from "prop-types"
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react"
import {
  getAuthUser,
  getAuthPermissions,
  getAccessToken,
  isTabSession,
  setAuthData,
  clearAuthData,
  AUTH_CLEARED_EVENT,
  getSwitchCallbackToken,
  getOriginalUser,
  setSwitchData,
  clearSwitchData,
} from "../helpers/authStorage.jsx"
import { getMe } from "../services/authService.jsx"
import {
  switchToUser as switchToUserApi,
  switchBack as switchBackApi,
} from "../services/userSwitchService.jsx"

const AuthContext = createContext(null)
const defaultSchoolId = (account) => account?.schoolId ?? account?.school_id ?? account?.school?.id
  ?? (Array.isArray(account?.schools) && account.schools.length === 1 ? account.schools[0]?.id : "") ?? ""

const toPermStrings = (user) => {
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
    .filter(Boolean)
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => getAuthUser())
  const [permissions, setPermissions] = useState(() => getAuthPermissions())
  const [meLoading, setMeLoading] = useState(false)
  const [selectedSchoolId, setSelectedSchoolId] = useState(() => defaultSchoolId(getAuthUser()))

  useEffect(() => {
    const clearInactiveSelectedSchool = (event) => {
      if (event?.detail?.status !== 0 || event?.detail?.schoolId == null) return
      setSelectedSchoolId((current) =>
        String(current) === String(event.detail.schoolId) ? "" : current
      )
    }
    window.addEventListener("active-schools:invalidated", clearInactiveSelectedSchool)
    return () => window.removeEventListener("active-schools:invalidated", clearInactiveSelectedSchool)
  }, [])

  // switch state — initialized from localStorage so it survives page refresh
  const [isSwitched, setIsSwitched] = useState(() => !!getSwitchCallbackToken())
  const [callbackToken, setCallbackToken] = useState(() => getSwitchCallbackToken())
  const [originalUser, setOriginalUser] = useState(() => getOriginalUser())

  const refreshVersion = useRef(0)
  const [epoch, setEpoch] = useState(0)
  const resetAuthState = () => {
    setEpoch(n => n + 1)
    setMeLoading(false)
    setUser(null)
    setPermissions([])
    setIsSwitched(false)
    setCallbackToken(null)
    setOriginalUser(null)
    setSelectedSchoolId("")
  }

  const refreshMe = async () => {
    const version = ++refreshVersion.current
    const token = getAccessToken()

    if (!token) {
      resetAuthState()
      return null
    }

    setMeLoading(true)
    try {
      const freshUser = await getMe()
      if (version !== refreshVersion.current || token !== getAccessToken()) return null

      const perms = toPermStrings(freshUser)

      setUser(freshUser ?? null)
      setPermissions(perms)
      setSelectedSchoolId((current) => current || defaultSchoolId(freshUser))

      setAuthData({ accessToken: token, refreshToken: null, user: freshUser })

      return freshUser
    } catch (e) {
      // پاسخ خام احراز هویت ممکن است حاوی داده حساس باشد؛ آن را در console ثبت نکنید.

      const status = e?.response?.status
      if (version === refreshVersion.current && status === 401 && token === getAccessToken()) {
        clearAuthData()
      }
      return null
    } finally {
      if (version === refreshVersion.current) setMeLoading(false)
    }
  }

  const switchToUser = async (userId) => {
    const currentUser = user
    const before = getAccessToken()
    const result = await switchToUserApi(userId)
    if (before !== getAccessToken()) return
    setEpoch(n => n + 1)
    // result: { accessToken, callbackToken, user }

    setSwitchData({ callbackToken: result.callbackToken, originalUser: currentUser })
    setAuthData({ accessToken: result.accessToken, user: result.user })

    setIsSwitched(true)
    setCallbackToken(result.callbackToken)
    setOriginalUser(currentUser)
    setUser(result.user)
    setPermissions(toPermStrings(result.user))
    setSelectedSchoolId(defaultSchoolId(result.user))
  }

  const switchBack = async () => {
    const cbToken = callbackToken
    const before = getAccessToken()
    const result = await switchBackApi(cbToken)
    if (before !== getAccessToken()) return
    setEpoch(n => n + 1)
    // result: { accessToken, user }

    clearSwitchData()
    setAuthData({ accessToken: result.accessToken, user: result.user })

    setIsSwitched(false)
    setCallbackToken(null)
    setOriginalUser(null)
    setUser(result.user)
    setPermissions(toPermStrings(result.user))
    setSelectedSchoolId(defaultSchoolId(result.user))
  }

  // ✅ فقط برای refresh صفحه
  useEffect(() => {
    refreshMe("mount")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ✅ اگر permissions در بک‌اند عوض شد، کاربر با focus هم آپدیت می‌گیره
  useEffect(() => {
    const onFocus = () => refreshMe("focus")
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshMe("visibility")
    }

    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVisibility)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ✅ اگر توکن در تب‌های دیگر عوض شد (storage event) هم sync کن
  useEffect(() => {
    const onStorage = (e) => {
      if ((e.key === "isoogh_access_token" || e.key === null) && !isTabSession()) {
        window.location.reload()
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onAuthCleared = () => {
      resetAuthState()
    }
    window.addEventListener(AUTH_CLEARED_EVENT, onAuthCleared)
    return () => window.removeEventListener(AUTH_CLEARED_EVENT, onAuthCleared)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const normalizedPermissions = useMemo(() => permissions.map(p => (typeof p === "string" ? p : p?.name)?.trim().toLowerCase()).filter(Boolean), [permissions])
  const value = useMemo(
    () => ({
      user,
      permissions: normalizedPermissions,
      meLoading,
      setUser,
      setPermissions,
      refreshMe,
      hasPermission: (perm) => normalizedPermissions.includes(perm),
      hasAnyPermission: (perms) => (perms || []).some((p) => normalizedPermissions.includes(p)),
      hasAllPermissions: (perms) => (perms || []).every((p) => normalizedPermissions.includes(p)),
      selectedSchoolId,
      setSelectedSchoolId,
      // switch state
      isSwitched,
      callbackToken,
      originalUser,
      switchToUser,
      switchBack,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, normalizedPermissions, meLoading, selectedSchoolId, isSwitched, callbackToken, originalUser]
  )

  return <AuthContext.Provider value={value}><React.Fragment key={epoch}>{children}</React.Fragment></AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

AuthProvider.propTypes = { children: PropTypes.node }
