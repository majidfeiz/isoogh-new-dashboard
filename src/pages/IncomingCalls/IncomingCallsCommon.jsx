import PropTypes from "prop-types"
import SchoolSelect from "../../components/Common/SchoolSelect.jsx"
import React from "react"
import { Alert, Label } from "reactstrap"
import { useAuth } from "../../context/AuthContext.jsx"

export const SchoolPicker = ({ value, onChange, disabled = false, allowAll = false }) => {
  const { setSelectedSchoolId } = useAuth()
  return <div><Label>مجموعه</Label><SchoolSelect preserveSelection allowAll={allowAll} value={value} disabled={disabled} onChange={(event) => { if (event.target.value !== "all") setSelectedSchoolId(event.target.value); onChange(event.target.value) }}/></div>
}

export const RequestState = ({ loading, error, empty, onRetry, emptyText = "داده‌ای یافت نشد." }) => {
  if (loading) return <div className="text-center py-5"><span className="spinner-border text-primary" aria-label="در حال بارگذاری" /></div>
  if (error) return <Alert color="danger">{error} <button type="button" className="btn btn-link p-0 ms-2" onClick={onRetry}>تلاش مجدد</button></Alert>
  if (empty) return <div className="text-center text-muted py-5">{emptyText}</div>
  return null
}

export const formatDateTime = (value, timeZone) => {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "short", timeZone }).format(date)
}
export const formatDuration = (seconds) => {
  if (seconds == null || seconds === "" || !Number.isFinite(Number(seconds))) return "—"
  const total = Math.max(0, Math.floor(Number(seconds)))
  return `${String(Math.floor(total / 3600)).padStart(2, "0")}:${String(Math.floor((total % 3600) / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

SchoolPicker.propTypes = {
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onChange: PropTypes.func.isRequired, disabled: PropTypes.bool, allowAll: PropTypes.bool,
}
RequestState.propTypes = {
  loading: PropTypes.bool, error: PropTypes.string, empty: PropTypes.bool,
  onRetry: PropTypes.func, emptyText: PropTypes.string,
}
