import PropTypes from "prop-types"
import React, { useState } from "react"
import { Badge, Button, Offcanvas, OffcanvasBody, OffcanvasHeader } from "reactstrap"
import { ACTION_TYPES } from "./auditLogUtils.js"

const AuditLogDrawer = ({ item, onClose }) => {
  const [copied, setCopied] = useState(false)
  if (!item) return null
  const action = ACTION_TYPES[item.action_type] || ACTION_TYPES.other

  const copyRequestId = async () => {
    if (!item.request_id) return
    await navigator.clipboard.writeText(item.request_id)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }
  return (
    <Offcanvas isOpen direction="end" toggle={onClose} scrollable>
      <OffcanvasHeader toggle={onClose}>جزئیات فعالیت #{item.id}</OffcanvasHeader>
      <OffcanvasBody>
        <div className="d-flex gap-2 mb-3"><Badge color={action.color}>{action.label}</Badge><Badge color={item.status === "failed" ? "danger" : "success"}>{item.status === "failed" ? "ناموفق" : "موفق"}</Badge></div>
        {item.status === "failed" && <div className="alert alert-danger"><strong>عملیات ناموفق بود.</strong></div>}
        <dl className="row small">
          <dt className="col-4">کاربر</dt><dd className="col-8">{item.actor_name || "سیستم"} {item.actor_user_id ? `#${item.actor_user_id}` : ""}</dd>
          <dt className="col-4">مسیر</dt><dd className="col-8 text-break">{item.http_method} {String(item.path || "").split("?")[0]}</dd>
          <dt className="col-4">Subject</dt><dd className="col-8">{item.subject_type || "—"} {item.subject_id || ""}</dd>
          <dt className="col-4">Request ID</dt><dd className="col-8 text-break">{item.request_id || "—"} {item.request_id && <Button size="sm" color="link" className="p-0 ms-1" onClick={copyRequestId}>{copied ? "کپی شد" : "کپی"}</Button>}</dd>
          <dt className="col-4">کد پاسخ</dt><dd className="col-8">{item.status_code || "—"}</dd>
          <dt className="col-4">مجموعه‌ها</dt><dd className="col-8">{Array.isArray(item.school_ids) ? item.school_ids.filter(Number.isSafeInteger).join("، ") : "—"}</dd>
        </dl>
      </OffcanvasBody>
    </Offcanvas>
  )
}

AuditLogDrawer.propTypes = { item: PropTypes.object, onClose: PropTypes.func }

export default AuditLogDrawer
