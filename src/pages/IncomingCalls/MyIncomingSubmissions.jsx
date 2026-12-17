import PropTypes from "prop-types"
import React, { useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import IncomingAnswerFields from "../../components/IncomingCalls/IncomingAnswerFields.jsx"
import { Alert, Button, Card, CardBody, Col, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row, Table } from "reactstrap"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import Paginations from "../../components/Common/Paginations.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getMyIncomingSubmissions, getMyIncomingSubmission, updateMyIncomingSubmission, incomingCallErrorMessage } from "../../services/incomingCallService.jsx"
import { changedSubmissionAnswers, validateSubmissionAnswers } from "../../helpers/incomingSubmissionUtils.js"
import { formatDateTime, RequestState, SchoolPicker } from "./IncomingCallsCommon.jsx"

const submissionName = (value) => typeof value === "string" && value.trim() ? value : "—"
const submissionError = (error) => [403, 404].includes(error?.response?.status) ? "پاسخ‌نامه در دسترس نیست یا اجازه مشاهده و ویرایش آن را ندارید." : incomingCallErrorMessage(error)
const SubmissionEditor = ({ id, schoolId, onClose, onSaved, item }) => {
  const saveRequest = useRef(null)
  const [saved, setSaved] = useState(false)
  const [denied, setDenied] = useState(false)
  useEffect(() => () => saveRequest.current?.abort(), [])
  const [original, setOriginal] = useState([])
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setRows([]); setOriginal([]); setError("")
    getMyIncomingSubmission(id, schoolId, controller.signal).then((data) => { if (!controller.signal.aborted) { setOriginal(data); setRows(data) } }).catch((caught) => { if (!controller.signal.aborted) {
      setDenied([403, 404].includes(caught?.response?.status))
      setError(submissionError(caught))
    } }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [id, schoolId, revision])
  const questions = rows.map(({ question }) => ({
    ...question, multi_choice: question.multiChoice,
    options: question.options.map(option => ({ id: option.id, answer: option.label })),
  }))
  const answers = Object.fromEntries(rows.map(row => [row.questionId, { answer: row.answer, answerIds: row.answerIds }]))
  const setAnswers = next => {
    if (saveRequest.current) return
    setSaved(false)
    setRows(rows.map(row => ({
    ...row, answer: next[row.questionId].answer ?? "", answerIds: next[row.questionId].answerIds ?? [],
    })))
  }
  const changes = changedSubmissionAnswers(original, rows)
  const save = async () => {
    const validation = validateSubmissionAnswers(rows)
    if (validation) { setError(validation); return }
    if (!changes.length || saveRequest.current || loading || denied) return
    const controller = new AbortController()
    saveRequest.current = controller
    setSaving(true); setError("")
    try {
      await updateMyIncomingSubmission(id, schoolId, changes, controller.signal)
      if (controller.signal.aborted) return
      setOriginal(rows)
      setSaved(true)
      onSaved()
      setRevision(value => value + 1)
    } catch (caught) {
      if (controller.signal.aborted) return
      setError(submissionError(caught))
      if ([403, 404].includes(caught?.response?.status)) {
        setDenied(true); setRows([]); setOriginal([])
      }
    } finally {
      saveRequest.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }
  return <Modal dir="rtl" isOpen toggle={saving ? undefined : onClose} size="lg" centered><ModalHeader toggle={saving ? undefined : onClose}>ویرایش پاسخ‌نامه</ModalHeader><ModalBody>
    {saved && <Alert color="success">تغییرات پاسخ‌نامه ذخیره شد</Alert>}
    {!denied && <Alert color="info">{submissionName(item.studentName)} · {submissionName(item.supportFormTitle)} · تماس {item.incomingCallId}</Alert>}
    {error && <Alert color="danger">{error}</Alert>}
    {!denied && error && !rows.length && <Button onClick={() => setRevision(value => value + 1)}>تلاش مجدد</Button>}
    {loading ? <div role="status">در حال دریافت پاسخ‌نامه…</div> : <fieldset disabled={saving} className="border rounded p-3">
      <IncomingAnswerFields questions={questions} answers={answers} setAnswers={setAnswers} allowClear />
    </fieldset>}
  </ModalBody><ModalFooter><Button disabled={saving} onClick={onClose}>بستن</Button><Button color="primary" disabled={loading || saving || !changes.length} onClick={save}>{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</Button></ModalFooter></Modal>
}

const SubmissionList = ({ schoolId }) => {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get("page")) || 1)
  const [loaded, setLoaded] = useState(false)
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState(null)
  const [revision, setRevision] = useState(0)
  const search = params.get("search") || "", callId = params.get("callId") || "", formId = params.get("formId") || "", from = params.get("from") || "", to = params.get("to") || ""
  const filter = (key, value) => { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); next.delete("page"); next.delete("session"); setParams(next) }
  useEffect(() => {
    const controller = new AbortController(); setItems([]); setLoaded(false); setError("")
    if (!schoolId) return () => controller.abort()
    setLoading(true)
    const timer = setTimeout(() => getMyIncomingSubmissions({ schoolId, page, limit: 20, search, callId, formId, from, to, signal: controller.signal }).then((data) => { if (!controller.signal.aborted) { setLoaded(true); setItems(data.items); setMeta(data.pagination) } }).catch((caught) => { if (!controller.signal.aborted) setError(submissionError(caught)) }).finally(() => { if (!controller.signal.aborted) setLoading(false) }), 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [schoolId, page, search, callId, formId, from, to, revision])
  useEffect(() => {
    const session = params.get("session")
    if (!session || loading || !loaded) return
    const match = items.find(item => String(item.answerSessionId) === session && String(item.incomingCallId) === callId)
    if (!match) {
      setError("پاسخ‌نامه‌ای با این شناسه نشست و تماس در فهرست شما یافت نشد.")
      return
    }
    setSelected(match)
    const next = new URLSearchParams(params)
    next.delete("session")
    setParams(next, { replace: true })
  }, [items, loaded, loading, params, callId, setParams])
  return <><Row className="g-3 my-2">{[["search", "جست‌وجوی دانش‌آموز", search], ["callId", "شناسه تماس", callId], ["formId", "شناسه فرم", formId], ["from", "از تاریخ شمسی", from], ["to", "تا پایان روز", to]].map(([key, label, value]) => <Col md="4" key={key}><Label htmlFor={`submission-filter-${key}`}>{label}</Label><Input id={`submission-filter-${key}`} value={value} onChange={(event) => filter(key, event.target.value)} placeholder={["from", "to"].includes(key) ? "1405/09/23" : ""} /></Col>)}</Row>
    {!schoolId ? <Alert color="info">مجموعه را انتخاب کنید.</Alert> : <RequestState loading={loading} error={error} empty={!items.length} onRetry={() => setRevision((value) => value + 1)} emptyText="پاسخ‌نامه‌ای ثبت نکرده‌اید یا نتیجه‌ای مطابق فیلترها یافت نشد." />}
    {!!items.length && !loading && <><div className="table-responsive"><Table bordered><thead><tr><th>پاسخ‌نامه</th><th>تماس</th><th>نام دانش‌آموز</th><th>فرم تماس</th><th>زمان ثبت</th><th>عملیات</th></tr></thead><tbody>{items.map((item) => <tr key={item.answerSessionId}><td>{item.answerSessionId}</td><td>{item.incomingCallId}</td><td>{submissionName(item.studentName)}</td><td>{submissionName(item.supportFormTitle)}</td><td>{formatDateTime(item.submittedAt, "Asia/Tehran")}</td><td><Button color="primary" size="sm" onClick={() => setSelected(item)}>مشاهده و ویرایش</Button></td></tr>)}</tbody></Table></div><Paginations perPageData={meta.limit || 20} data={items} totalRecords={meta.total} currentPage={page} setCurrentPage={(value) => { const next = new URLSearchParams(params); next.set("page", String(value)); setParams(next) }} /></>}
    {selected != null && <SubmissionEditor item={selected} id={selected.answerSessionId} schoolId={schoolId} onClose={() => setSelected(null)} onSaved={() => { setItems([]); setRevision((value) => value + 1) }} />}
  </>
}
export default function MyIncomingSubmissions() {
  document.title = "پاسخ‌نامه‌های من | آیسوق"
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const schoolId = params.get("schoolId") || ""
  const previousAccount = useRef(user?.id)
  const switching = previousAccount.current != null && previousAccount.current !== user?.id
  useEffect(() => {
    previousAccount.current = user?.id
    if (switching) setParams({}, { replace: true })
  }, [switching, user?.id, setParams])
  if (switching || !user?.id) return null
  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="تماس‌های ورودی" breadcrumbItem="پاسخ‌نامه‌های من" /><Card><CardBody><SchoolPicker value={schoolId} onChange={(value) => { setParams(value ? { schoolId: value } : {}) }} /><SubmissionList key={`${user?.id}:${schoolId}`} schoolId={schoolId} /></CardBody></Card></div></div>
}

SubmissionEditor.propTypes = {
  id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  schoolId: PropTypes.string.isRequired, item: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired, onSaved: PropTypes.func.isRequired,
}
SubmissionList.propTypes = { schoolId: PropTypes.string.isRequired }
