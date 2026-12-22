import DatePicker, { DateObject } from "react-multi-date-picker"
import gregorian from "react-date-object/calendars/gregorian"
import persian from "react-date-object/calendars/persian"
import gregorianEn from "react-date-object/locales/gregorian_en"
import persianFa from "react-date-object/locales/persian_fa"
import IncomingExcelButton from "../../components/IncomingCalls/IncomingExcelButton.jsx"
import PropTypes from "prop-types"
import React, { useMemo, useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import IncomingAnswerFields from "../../components/IncomingCalls/IncomingAnswerFields.jsx"
import { Alert, Button, Card, CardBody, Col, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row, Table } from "reactstrap"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import Paginations from "../../components/Common/Paginations.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getIncomingSupporters, getMyIncomingSubmissions, getMyIncomingSubmission, updateMyIncomingSubmission, incomingCallErrorMessage } from "../../services/incomingCallService.jsx"
import { validIncomingId } from "./incomingCallReportUtils.js"
import { submissionScope, changedSubmissionAnswers, validateSubmissionAnswers } from "../../helpers/incomingSubmissionUtils.js"
import { formatDateTime, RequestState, SchoolPicker } from "./IncomingCallsCommon.jsx"

const pickerValue = value => {
  if (!value) return null
  const date = value.replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit)).replaceAll("/", "-")
  const calendar = Number(date.split("-")[0]) < 1700 ? persian : gregorian
  return new DateObject({ date, calendar, locale: gregorianEn, format: "YYYY-MM-DD" }).convert(persian, persianFa)
}
const apiDate = date => date ? new DateObject(date).convert(gregorian, gregorianEn).format("YYYY-MM-DD") : ""

const submissionName = (value) => typeof value === "string" && value.trim() ? value : "—"
const submissionError = (error) => [403, 404].includes(error?.response?.status) ? "پاسخ‌نامه در دسترس نیست یا اجازه مشاهده و ویرایش آن را ندارید." : incomingCallErrorMessage(error)
function SubmissionFormTitle({ item }) {
  const title = typeof item.supportFormTitle === "string" ? item.supportFormTitle.trim() : ""
  const id = item.supportFormId
  const number = (typeof id === "number" || typeof id === "string") && validIncomingId(id)
    ? Number(id).toLocaleString("fa-IR", { useGrouping: false }) : ""
  return <div dir="rtl" className="text-wrap" style={{ maxWidth: "20rem", overflowWrap: "anywhere" }}>
    <span className="fw-semibold">{title || (number ? `فرم شماره ${number}` : "—")}</span>
    {title && number && <small className="d-block text-muted">شناسه فرم {number}</small>}
  </div>
}
SubmissionFormTitle.propTypes = {
  item: PropTypes.shape({
    supportFormId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    supportFormTitle: PropTypes.string,
  }).isRequired,
}

const SubmissionEditor = ({ id, schoolId, onClose, onSaved, item, editable }) => {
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
    if (!editable || saveRequest.current) return
    setSaved(false)
    setRows(rows.map(row => ({
    ...row, answer: next[row.questionId].answer ?? "", answerIds: next[row.questionId].answerIds ?? [],
    })))
  }
  const changes = changedSubmissionAnswers(original, rows)
  const save = async () => {
    if (!editable) return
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
  return <Modal dir="rtl" isOpen toggle={saving ? undefined : onClose} size="lg" centered><ModalHeader toggle={saving ? undefined : onClose}>{editable ? "ویرایش پاسخ‌نامه" : "مشاهده پاسخ‌نامه"}</ModalHeader><ModalBody>
    {saved && <Alert color="success">تغییرات پاسخ‌نامه ذخیره شد</Alert>}
    {!denied && <Alert color="info">
      <Row className="g-2">
        <Col sm={4}><small className="d-block">دانش‌آموز</small>{submissionName(item.studentName)}</Col>
        <Col sm={3}><small className="d-block">شناسه تماس</small>{item.incomingCallId}</Col>
        <Col sm={5}><small className="d-block">فرم تماس ورودی</small><SubmissionFormTitle item={item} /></Col>
      </Row>
    </Alert>}
    {error && <Alert color="danger">{error}</Alert>}
    {!denied && error && !rows.length && <Button onClick={() => setRevision(value => value + 1)}>تلاش مجدد</Button>}
    {loading ? <div role="status">در حال دریافت پاسخ‌نامه…</div> : <fieldset disabled={saving} className="border rounded p-3">
      <IncomingAnswerFields questions={questions} answers={answers} setAnswers={setAnswers} readOnly={!editable || saving} allowClear={editable} />
    </fieldset>}
  </ModalBody><ModalFooter>
    {!denied && <IncomingExcelButton report="submission" filters={{ schoolId, sessionId: id }} dirty={changes.length > 0} />}
    <Button disabled={saving} onClick={onClose}>بستن</Button>{editable && <Button color="primary" disabled={loading || saving || !changes.length} onClick={save}>{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</Button>}</ModalFooter></Modal>
}

const SubmissionList = ({ schoolId, report, allSchools }) => {
  const { hasPermission } = useAuth()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get("page")) || 1)
  const limit = validIncomingId(params.get("limit")) ? Number(params.get("limit")) : 20
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ page: 1, limit, total: 0 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState(null)
  const [revision, setRevision] = useState(0)
  const [supporters, setSupporters] = useState([])
  const [supporterError, setSupporterError] = useState("")
  const allowed = allSchools || validIncomingId(schoolId)
  const useOptions = report && !!schoolId && hasPermission("incoming-calls.supporters.index")
  const supporterId = useOptions && validIncomingId(params.get("supporterId")) ? params.get("supporterId") : ""
  const supporterName = report && !useOptions ? params.get("supporterName") || "" : ""
  const search = params.get("search") || "", callId = params.get("callId") || "", formId = params.get("formId") || ""
  const from = params.get("from") || "", to = params.get("to") || ""
  const session = params.get("session")
  const canEdit = item => !report && item.canEdit === true && hasPermission("incoming-calls.result.update")
  const filter = (key, value) => {
    setSelected(null)
    const next = new URLSearchParams(params)
    value ? next.set(key, value) : next.delete(key)
    if (key !== "page") next.delete("page")
    next.delete("session")
    setParams(next)
  }

  useEffect(() => {
    if (!useOptions) return
    const controller = new AbortController()
    getIncomingSupporters(schoolId, controller.signal).then(result => {
      if (!controller.signal.aborted) setSupporters(result.items || [])
    }).catch(caught => {
      if (!controller.signal.aborted) setSupporterError(incomingCallErrorMessage(caught))
    })
    return () => controller.abort()
  }, [schoolId, useOptions])

  const [loadedQuery, setLoadedQuery] = useState(null)
  const filters = useMemo(() => ({
    ...(allSchools ? { allSchools: true } : { schoolId }),
    ...(supporterId ? { supporterId: Number(supporterId) } : {}),
    ...(supporterName.trim() ? { supporterName: supporterName.trim() } : {}),
    search, callId, formId, from, to,
  }), [allSchools, schoolId, supporterId, supporterName, search, callId, formId, from, to])
  const query = JSON.stringify([page, limit, filters, revision])
  useEffect(() => {
    if (!allowed) return
    const controller = new AbortController()
    setItems([])
    setError("")
    setLoading(true)
    setLoadedQuery(null)
    const timer = setTimeout(async () => {
      try {
        const data = await getMyIncomingSubmissions({ ...filters, page, limit, signal: controller.signal })
        if (controller.signal.aborted) return
        setItems(data.items)
        setMeta(data.pagination)
        setLoadedQuery(query)
      } catch (caught) {
        if (!controller.signal.aborted) setError(submissionError(caught))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [allowed, filters, query, page, limit])

  useEffect(() => {
    if (!session || loadedQuery !== query) return
    const match = items.find(item => schoolId && callId && String(item.schoolId) === schoolId
      && String(item.answerSessionId) === session && String(item.incomingCallId) === callId)
    if (!match) {
      setError("پاسخ‌نامه‌ای با این شناسه نشست و تماس در فهرست شما یافت نشد.")
      return
    }
    setSelected(match)
    const next = new URLSearchParams(params)
    next.delete("session")
    setParams(next, { replace: true })
  }, [items, loadedQuery, query, params, session, schoolId, callId, setParams])

  const fields = [
    ["search", "جست‌وجوی دانش‌آموز", search, "نام، کد ملی یا تلفن"],
    ["callId", "شناسه تماس", callId], ["formId", "شناسه فرم", formId],
  ]
  if (report && allowed && !useOptions) fields.push(["supporterName", "نام پشتیبان", supporterName])
  return <>
    <Row className="g-3 my-2">
      {fields.map(([key, label, value, placeholder]) => <Col md="4" key={key}>
        <Label htmlFor={`submission-filter-${key}`}>{label}</Label>
        <Input id={`submission-filter-${key}`} value={value} onChange={event => filter(key, event.target.value)} placeholder={placeholder} />
      </Col>)}
      {[["from", "از تاریخ", from], ["to", "تا تاریخ", to]].map(([key, label, value]) => (
        <Col md="4" key={key}>
          <Label htmlFor={`submission-filter-${key}`} className="d-block">{label}</Label>
          <DatePicker id={`submission-filter-${key}`} calendar={persian} locale={persianFa}
            format="YYYY/MM/DD" value={pickerValue(value)} onChange={date => filter(key, apiDate(date))}
            inputClass="form-control" containerClassName="w-100" className="backup-date-picker-popup"
            calendarPosition="bottom-right" portal fixRelativePosition placeholder="انتخاب تاریخ شمسی" />
        </Col>
      ))}
      {useOptions && <Col md="4">
        <Label htmlFor="submission-supporter">پشتیبان</Label>
        <Input type="select" id="submission-supporter" value={supporterId} onChange={event => filter("supporterId", event.target.value)}>
          <option value="">همه پشتیبان‌ها</option>
          {supporters.map(item => <option key={item.id} value={item.id}>{submissionName(item.name)}</option>)}
        </Input>
        {supporterError && <div className="text-danger">{supporterError}</div>}
      </Col>}
      <Col xs="auto"><IncomingExcelButton report="submissions" filters={filters} disabled={!allowed || loadedQuery !== query} /></Col>
    </Row>
    {!allowed ? <Alert color="info">مجموعه را انتخاب کنید.</Alert> : <RequestState loading={loading} error={error} empty={!items.length} onRetry={() => setRevision(value => value + 1)} emptyText="پاسخ‌نامه‌ای مطابق فیلترها یافت نشد." />}
    {!!items.length && !loading && <>
      <div className="table-responsive"><Table bordered hover className="align-middle">
        <thead><tr><th>مجموعه</th><th>پشتیبان</th><th>نام دانش‌آموز</th><th>فرم تماس ورودی</th><th>تماس</th><th>زمان ثبت</th><th>عملیات</th></tr></thead>
        <tbody>{items.map(item => <tr key={`${item.schoolId}:${item.answerSessionId}`}>
          <td>{submissionName(item.schoolName)}</td><td>{submissionName(item.supporterName)}</td>
          <td>{submissionName(item.studentName)}</td><td style={{ minWidth: "10rem" }}><SubmissionFormTitle item={item} /></td>
          <td>{item.incomingCallId}</td><td>{formatDateTime(item.submittedAt, "Asia/Tehran")}</td>
          <td><Button color="primary" size="sm" disabled={!validIncomingId(item.schoolId) || !item.answerSessionId}
            onClick={() => setSelected(item)}>{canEdit(item) ? "مشاهده و ویرایش" : "مشاهده"}</Button></td>
        </tr>)}</tbody>
      </Table></div>
      <Paginations perPageData={meta.limit || limit} data={items} totalRecords={meta.total} currentPage={page} setCurrentPage={value => filter("page", String(value))} />
    </>}
    {selected && <SubmissionEditor key={`${selected.schoolId}:${selected.answerSessionId}`}
      item={selected} id={selected.answerSessionId} schoolId={String(selected.schoolId)} editable={canEdit(selected)}
      onClose={() => setSelected(null)} onSaved={() => setRevision(value => value + 1)} />}
  </>
}

export default function MyIncomingSubmissions() {
  const { user, hasPermission } = useAuth()
  const { admin, report, title } = submissionScope(user)
  document.title = `${title} | آیسوق`
  const [params, setParams] = useSearchParams()
  const schoolId = validIncomingId(params.get("schoolId")) ? params.get("schoolId") : ""
  const allSchools = admin && !schoolId
  const previousAccount = useRef(user?.id)
  const switching = previousAccount.current != null && previousAccount.current !== user?.id
  useEffect(() => {
    previousAccount.current = user?.id
    if (switching) setParams({}, { replace: true })
  }, [switching, user?.id, setParams])
  if (switching || !user?.id || !hasPermission("incoming-calls.result.update")) return null
  const changeSchool = value => {
    const next = new URLSearchParams(params)
    for (const key of ["page", "callId", "formId", "session", "supporterId", "supporterName"]) next.delete(key)
    validIncomingId(value) ? next.set("schoolId", value) : next.delete("schoolId")
    setParams(next)
  }
  return <div className="page-content"><div className="container-fluid">
    <Breadcrumbs title="تماس‌های ورودی" breadcrumbItem={title} />
    <Card><CardBody>
      <SchoolPicker allowAll={admin} value={allSchools ? "all" : schoolId} onChange={changeSchool} />
      <SubmissionList key={`${user.id}:${schoolId}:${report}:${admin}`} schoolId={schoolId} report={report} allSchools={allSchools} />
    </CardBody></Card>
  </div></div>
}

SubmissionEditor.propTypes = {
  id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  schoolId: PropTypes.string.isRequired, item: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired, onSaved: PropTypes.func.isRequired, editable: PropTypes.bool.isRequired,
}
SubmissionList.propTypes = { schoolId: PropTypes.string.isRequired, report: PropTypes.bool.isRequired, allSchools: PropTypes.bool.isRequired }
