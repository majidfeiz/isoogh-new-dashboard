import React from "react"
import { Link } from "react-router-dom"
import Can from "../../components/Access/Can"
import { STATUS_LABELS } from "../Billing/billingUtils"
import { adviserCapacityConflict, isStudentConflict } from "./adviserCapacityErrorUtils"

export function conflictMessage(error, schoolId) {
  const conflict = adviserCapacityConflict(error)
  if (!conflict) return null
  const { payload, message } = conflict
  const { invoiceId, invoiceStatus } = payload
  if (!isStudentConflict(payload.code) || !invoiceId || !invoiceStatus) return message
  const school = payload.schoolId ?? schoolId
  return (
    <>
      {message}{" "}
      <Can permission="billing.invoices.show">
        <Link to={`/billing/invoices/${invoiceId}${school ? "?schoolId=" + school : ""}`}>
          مشاهده فاکتور {invoiceId} ({STATUS_LABELS[invoiceStatus] || invoiceStatus})
        </Link>
      </Can>
    </>
  )
}
