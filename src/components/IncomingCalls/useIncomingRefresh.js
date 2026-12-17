import { useEffect } from "react"

export function useIncomingRefresh(refresh, schoolId, studentId) {
  useEffect(() => {
    const handle = ({ detail }) => {
      if (schoolId && Number(detail.schoolId) !== Number(schoolId)) return
      if (studentId && Number(detail.studentId) !== Number(studentId)) return
      refresh()
    }
    window.addEventListener("incoming-calls:submitted", handle)
    return () => window.removeEventListener("incoming-calls:submitted", handle)
  }, [refresh, schoolId, studentId])
}
