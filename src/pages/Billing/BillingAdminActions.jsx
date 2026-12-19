import { formatBillingDateOnlyLabel } from "./billingPeriodDate.js"
import PropTypes from "prop-types"
import React, { useEffect, useState } from "react"
import { Alert, Button, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader } from "reactstrap"
import { deleteBillingInvoice, grantFormGrace, listFormGrace, revokeFormGrace } from "../../services/billingService.jsx"
import { billingErrorMessage, formatJalali } from "./billingUtils.js"

export default function BillingAdminActions({ action, close, refresh }) {
  const schoolId = Number(action.schoolId)
  const deleting = Boolean(action.id)
  const [reason, setReason] = useState("")
  const [year, setYear] = useState("")
  const [month, setMonth] = useState("")
  const [expires, setExpires] = useState("")
  const [rows, setRows] = useState([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(!deleting)
  useEffect(() => {
    if (deleting || !schoolId) return
    let active = true
    setLoading(true)
    setRows([])
    listFormGrace(schoolId).then((data) => {
      if (active) setRows(Array.isArray(data) ? data : data?.items || [])
    }).catch((e) => {
      if (active) setError(billingErrorMessage(e))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [schoolId, deleting, revision])
  const valid = schoolId > 0 && reason.trim().length >= 3 && reason.trim().length <= 500 &&
    (deleting || (Number.isInteger(+year) && year >= 1300 && year <= 1600 &&
      Number.isInteger(+month) && month >= 1 && month <= 12 && expires))

  const submit = async (revokeId) => {
    if (busy || loading || (!revokeId && !valid)) return
    setBusy(true)
    setError("")
    try {
      if (revokeId) {
        await revokeFormGrace(revokeId, schoolId)
        refresh()
        setRevision((value) => value + 1)
        return
      }
      if (deleting) await deleteBillingInvoice(action.id, schoolId, reason.trim())
      else await grantFormGrace({ schoolId, jalaliYear: Number(year), jalaliMonth: Number(month), expiresAt: expires.slice(0, 16) + ":00+03:30", reason: reason.trim() })
      refresh()
      if (deleting) close()
      else {
        setReason("")
        setExpires("")
        setRevision((value) => value + 1)
      }
    } catch (e) {
      setError(billingErrorMessage(e))
    } finally { setBusy(false) }
  }
  return <Modal isOpen toggle={busy ? undefined : close} dir="rtl">
    <ModalHeader toggle={busy ? undefined : close}>{deleting ? "حذف فاکتور " + (action.number || action.invoiceNumber || action.id) : "مهلت تنظیم فرم مجموعه " + schoolId}</ModalHeader>
    <ModalBody>
      {error && <Alert color="danger">{error}</Alert>}
      {deleting ? <Alert color="warning">فاکتور از دید مشتری پنهان و از محاسبات خارج می‌شود. سابقه و دلیل حذف برای ادمین می‌ماند. برای صدور اصلاحی، همان قرارداد را برای ماه مورد نظر دستی اجرا کنید.</Alert> : <>
        {loading && <p>در حال دریافت مهلت‌ها…</p>}
        {rows.map((row) => <div key={row.id} className="mb-2 border-bottom pb-2">ماه {formatBillingDateOnlyLabel(row.period_start?.slice(0, 10)).slice(0, 7)} · پایان {formatJalali(row.expires_at)} · {row.reason} · شناسه ثبت‌کننده {row.created_by_user_id ?? row.granted_by_user_id ?? "—"}
          <Button size="sm" color="link" disabled={busy} onClick={() => submit(row.id)}>لغو مهلت</Button></div>)}
        <p>مهلت تنظیم فرم تا سقف قرارداد و افزایش‌های فاکتورشده همان ماه است. مهلت به معنی پرداخت یا بخشش بدهی نیست. فاکتور حذف‌شده باید جداگانه اصلاح و دوباره صادر شود. پیش از صدور، سقف قرارداد فعال ملاک است. صدور فاکتور طبق برنامه ادامه دارد. بدهی و محدودیت تماس تغییری نمی‌کند.</p>
        <Label for="graceYear">سال شمسی</Label><Input id="graceYear" type="number" value={year} onChange={(e) => setYear(e.target.value)} />
        <Label for="graceMonth">ماه شمسی</Label><Input id="graceMonth" type="number" min="1" max="12" value={month} onChange={(e) => setMonth(e.target.value)} />
        <Label for="graceEnd">پایان مهلت به وقت تهران (میلادی)</Label><Input id="graceEnd" type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} />
      </>}
      <Label for="billingReason">دلیل (حداقل ۳ حرف)</Label>
      <Input type="textarea" id="billingReason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
    </ModalBody>
    <ModalFooter>
      <Button color="secondary" disabled={busy} onClick={close}>انصراف</Button>
      <Button color={deleting ? "danger" : "primary"} disabled={busy || loading || !valid} onClick={() => submit()}>{deleting ? "تأیید حذف" : "ثبت مهلت"}</Button>
    </ModalFooter>
  </Modal>
}

BillingAdminActions.propTypes = {
  action: PropTypes.shape({
    schoolId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    number: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    invoiceNumber: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  }).isRequired,
  close: PropTypes.func.isRequired,
  refresh: PropTypes.func.isRequired,
}
