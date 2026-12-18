import React, { useLayoutEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Button } from "reactstrap"
import { useAuth } from "../../context/AuthContext.jsx"
import { submissionScope } from "../../helpers/incomingSubmissionUtils.js"
import { exportIncomingXlsx, saveIncomingCallsExport } from "../../services/incomingCallService.jsx"

const permissions = {
  submissions: "incoming-calls.result.update",
  submission: "incoming-calls.result.update",
  students: "students.index",
  supporters: "incoming-calls.supporters.index",
  timeline: "incoming-calls.timeline.show",
  forms: "incoming-calls.timeline.show",
}

export default function IncomingExcelButton({ report, filters, disabled = false, dirty = false }) {
  const { user, hasPermission } = useAuth()
  const allowed = hasPermission("incoming-calls.export") && hasPermission(permissions[report])
  const aggregate = report === "submissions" && filters.allSchools && submissionScope(user).admin
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const request = useRef(null)
  const scope = JSON.stringify([user?.id, allowed, aggregate, report, filters])
  useLayoutEffect(() => {
    setBusy(false)
    setError("")
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [scope])

  if (!allowed) return null
  const unavailable = disabled || (!aggregate && !filters.schoolId)
  const download = async () => {
    if (request.current || unavailable) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError("")
    try {
      const file = await exportIncomingXlsx(report, filters, controller.signal)
      if (!controller.signal.aborted) saveIncomingCallsExport(file)
    } catch (caught) {
      if (!controller.signal.aborted) setError(caught.message || "دریافت فایل اکسل ناموفق بود.")
    } finally {
      if (request.current === controller) {
        request.current = null
        setBusy(false)
      }
    }
  }

  return <div>
    <Button type="button" color="success" disabled={unavailable || busy} onClick={download}>
      {busy ? "در حال دریافت فایل…" : "خروجی اکسل"}
    </Button>
    {dirty && <small className="d-block text-muted mt-1">فایل مربوط به آخرین نسخه ذخیره‌شده است و تغییرات ذخیره‌نشده را شامل نمی‌شود.</small>}
    {error && <div role="alert" className="text-danger mt-1">{error}</div>}
  </div>
}

IncomingExcelButton.propTypes = {
  report: PropTypes.oneOf(Object.keys(permissions)).isRequired,
  filters: PropTypes.object.isRequired,
  disabled: PropTypes.bool,
  dirty: PropTypes.bool,
}
