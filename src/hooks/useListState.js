import { useAuth } from "../context/AuthContext.jsx"
import { useState, useCallback } from "react"
import { useNavigationType } from "react-router-dom"

export function useListState(key) {
  const auth = useAuth()
  const scope = JSON.stringify([auth?.user?.id, auth?.selectedSchoolId ?? ""])
  const navigationType = useNavigationType()

  const [initial] = useState(() => {
    if (navigationType !== "POP") return null
    try {
      const raw = sessionStorage.getItem(`list:${scope}:${key}`)
      return raw ? { scope, key, data: JSON.parse(raw) } : null
    } catch {
      return null
    }
  })

  const saveState = useCallback(
    (state) => {
      try {
        sessionStorage.setItem(`list:${scope}:${key}`, JSON.stringify(state))
      } catch {}
    },
    [key, scope]
  )

  const saved = initial?.scope === scope && initial.key === key ? initial.data : null
  return { saved, saveState }
}
