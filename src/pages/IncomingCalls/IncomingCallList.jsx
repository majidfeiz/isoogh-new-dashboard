import MediaLink from "../../components/Common/MediaLink.jsx"
import { submissionScope } from "../../helpers/incomingSubmissionUtils.js"
import PropTypes from "prop-types"
import { useIncomingRefresh } from "../../components/IncomingCalls/useIncomingRefresh.js"
import Select from "react-select"
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import DatePicker, { DateObject } from "react-multi-date-picker"
import gregorian from "react-date-object/calendars/gregorian"
import persian from "react-date-object/calendars/persian"
import gregorianEn from "react-date-object/locales/gregorian_en"
import persianFa from "react-date-object/locales/persian_fa"
import { Alert, Badge, Button, Card, CardBody, Col, Input, Label, Row, Table } from "reactstrap"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import Paginations from "../../components/Common/Paginations.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getSupportForms } from "../../services/supportFormService.jsx"
import { exportIncomingCalls, getIncomingCalls, getIncomingSupportForms, incomingCallErrorMessage, saveIncomingCallsExport } from "../../services/incomingCallService.jsx"
import { formatDateTime, formatDuration, RequestState, SchoolPicker } from "./IncomingCallsCommon.jsx"
import { INCOMING_CALL_RESULT_OPTIONS, incomingCallRangeError, parseIncomingCallQuery, serializeIncomingCallQuery, studentProfilePath, statusView } from "./incomingCallReportUtils.js"

const display = (input) => input == null || input === "" ? "—" : input
const StudentInfo = ({ student, schoolId }) => {
  const { hasPermission } = useAuth()
  if (!student) return "شناسایی نشده"
  const path = hasPermission("students.show") && studentProfilePath(student.id, schoolId)
  const id = Number(student.id)
  const name = student.name || (id > 0 ? `دانش‌آموز ${id}` : "شناسایی نشده")
  return <>
    {path
      ? <Link to={path}>{name}</Link>
      : name}
    <div className="small text-muted">کد ملی: <bdi>{display(student.ssn)}</bdi></div>
    <div className="small text-muted">نام کاربری: <bdi>{display(student.username)}</bdi></div>
    <div className="small text-muted">تلفن: <bdi>{display(student.phone)}</bdi></div>
  </>
}

const Recordings = ({ disposition, files }) => {
  if (String(disposition).toUpperCase() !== "ANSWERED" || !files?.length) return "فایل در دسترس نیست"
  return <div className="d-grid gap-2">{files.map((file, index) => (
    <div key={file.id ?? index}>
      <MediaLink url={file.url} name={file.name}><a href={file.url} download={file.name || true} target="_blank" rel="noopener noreferrer" className="small d-block">دانلود {file.name || "فایل صوتی"}</a>
      <audio controls preload="none" src={file.url} aria-label={file.name || "فایل صوتی"} /></MediaLink>
    </div>
  ))}</div>
}

const sortHeaders = [["status", "وضعیت"], ["durationSeconds", "مدت مکالمه"], ["startedAt", "شروع"], ["endedAt", "پایان"]]
const pickerValue = (date) => date
  ? new DateObject({ date, format: "YYYY-MM-DD", calendar: gregorian, locale: gregorianEn }).convert(persian, persianFa)
  : null
const apiDate = (date) => date
  ? new DateObject(date).convert(gregorian, gregorianEn).format("YYYY-MM-DD")
  : ""

const IncomingCallList = () => {
  const { user, hasPermission } = useAuth()
  const [params] = useSearchParams()
  const scope = JSON.stringify([user?.id, params.get("schoolId"), submissionScope(user), hasPermission("incoming-calls.index"), hasPermission("incoming-calls.export")])
  return <ScopedCallList key={scope} />
}

const ScopedCallList = () => {
  document.title = "گزارش تماس‌های ورودی | آیسوق"
  const { hasPermission, user } = useAuth()
  const { report } = submissionScope(user)
  const isAdmin = (user?.roles || []).some((role) => (typeof role === "string" ? role : role?.name) === "admin")
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => parseIncomingCallQuery(new URLSearchParams(searchParams.toString())), [searchParams])
  const allSchools = isAdmin && !query.schoolId
  const hasSchoolScope = allSchools || !!query.schoolId
  const [draftSearch, setDraftSearch] = useState(query.search)
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, lastPage: 1 })
  const [forms, setForms] = useState([])
  const [formSearch, setFormSearch] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [exporting, setExporting] = useState("")
  const requestRef = useRef(null)
  const exportRequest = useRef(null)
  const canExport = hasPermission("incoming-calls.index") && hasPermission("incoming-calls.export")
  useLayoutEffect(() => () => {
    exportRequest.current?.abort()
    requestRef.current?.abort()
  }, [])
  const rangeError = incomingCallRangeError(query)
  const updateQuery = useCallback((updates) => setSearchParams(serializeIncomingCallQuery({ ...query, ...updates })), [query, setSearchParams])

  useEffect(() => {
    if (searchParams.has("status")) {
      const cleanedParams = new URLSearchParams(searchParams)
      cleanedParams.delete("status")
      setSearchParams(cleanedParams, { replace: true })
    }
  }, [searchParams, setSearchParams])
  useEffect(() => { setDraftSearch(query.search) }, [query.search])
  useEffect(() => {
    const timer = setTimeout(() => { const search = draftSearch.trim(); if (search !== query.search) updateQuery({ search, page: 1 }) }, 450)
    return () => clearTimeout(timer)
  }, [draftSearch, query.search, updateQuery])

  const load = useCallback(async () => {
    if (!hasSchoolScope || rangeError) { setItems([]); setLoading(false); return }
    requestRef.current?.abort()
    const controller = new AbortController(); requestRef.current = controller
    setLoading(true); setError("")
    try {
      const result = await getIncomingCalls({ ...query, allSchools, signal: controller.signal })
      if (!controller.signal.aborted) { setItems(result.items); setMeta(result.pagination) }
    } catch (requestError) {
      if (controller.signal.aborted || requestError?.code === "ERR_CANCELED") return
      setItems([]); setMeta((current) => ({ ...current, total: 0, page: query.page })); setError(incomingCallErrorMessage(requestError))
    } finally { if (!controller.signal.aborted) setLoading(false) }
  }, [query, rangeError, allSchools, hasSchoolScope])
  useIncomingRefresh(load, allSchools ? null : query.schoolId)
  useEffect(() => { load(); return () => requestRef.current?.abort() }, [load])

  useEffect(() => {
    setForms([])
    if (!query.schoolId) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const params = { schoolId: query.schoolId, search: formSearch, page: 1, limit: 100, signal: controller.signal }
      const results = await Promise.allSettled([getSupportForms(params), getIncomingSupportForms(params)])
      if (controller.signal.aborted) return
      const options = new Map()
      results.forEach((result, index) => {
        for (const form of result.value?.items || []) {
          const title = form.title || form.name || `فرم ${form.id}`
          options.set(String(form.id), { ...form, title: `${title} (${index ? "ورودی" : "مشاور"})` })
        }
      })
      setForms([...options.values()])
    }, 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query.schoolId, formSearch])

  const changeSort = (sortBy) => updateQuery({ sortBy, sortOrder: query.sortBy === sortBy && query.sortOrder === "ASC" ? "DESC" : "ASC", page: 1 })
  const sortButton = ([sortBy, label]) => <th key={sortBy}><button type="button" className="btn btn-link text-reset p-0 fw-semibold text-nowrap" onClick={() => changeSort(sortBy)}>{label} {query.sortBy === sortBy ? query.sortOrder === "ASC" ? "▲" : "▼" : "↕"}</button></th>
  const download = async (format) => {
    if (!canExport || !hasSchoolScope || rangeError || exportRequest.current) return
    const controller = new AbortController()
    exportRequest.current = controller
    setExporting(format)
    setError("")
    try {
      const file = await exportIncomingCalls(format, { ...query, allSchools, signal: controller.signal })
      if (!controller.signal.aborted) saveIncomingCallsExport(file)
    } catch (requestError) {
      if (!controller.signal.aborted && requestError?.code !== "ERR_CANCELED") setError(incomingCallErrorMessage(requestError))
    } finally {
      if (!controller.signal.aborted) {
        exportRequest.current = null
        setExporting("")
      }
    }
  }

  return <div className="page-content"><div className="container-fluid">
    <Breadcrumbs title="تماس‌های ورودی" breadcrumbItem="گزارش تماس‌ها" />
    <Card><CardBody>
      <Row className="g-3 align-items-end">
        <Col xl="3" md="6"><SchoolPicker allowAll={isAdmin} value={allSchools ? "all" : query.schoolId} onChange={(schoolId) => { requestRef.current?.abort(); setItems([]); setForms([]); setFormSearch(""); updateQuery({ schoolId: schoolId === "all" ? "" : schoolId, formId: "", page: 1 }) }} /></Col>
        <Col xl="3" md="6"><Label>جستجوی عمومی</Label><Input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} placeholder="شماره یا نام" /></Col>
        <Col xl="2" md="4"><Label htmlFor="incoming-call-disposition">نتیجه تماس</Label><Select inputId="incoming-call-disposition" isSearchable isRtl isClearable placeholder="جستجوی نتیجه تماس" noOptionsMessage={() => "نتیجه‌ای یافت نشد"} options={INCOMING_CALL_RESULT_OPTIONS} value={INCOMING_CALL_RESULT_OPTIONS.find(({ value }) => value === query.disposition)} onChange={(option) => updateQuery({ disposition: option?.value || "ALL", page: 1 })} /></Col>
        <Col xl="3" md="6"><Label>نام مشاور</Label><Input value={query.adviserName} onChange={(event) => updateQuery({ adviserName: event.target.value, page: 1 })} placeholder="بخشی از نام مشاور" /></Col>
        <Col xl="3" md="6"><Label>نام پشتیبان</Label><Input value={query.supporterName} onChange={(event) => updateQuery({ supporterName: event.target.value, page: 1 })} placeholder="بخشی از نام پشتیبان" /></Col>
        <Col xl="2" md="4"><Label>کد ملی دقیق</Label><Input value={query.ssn} onChange={(event) => updateQuery({ ssn: event.target.value.trim(), page: 1 })} /></Col>
        <Col xl="2" md="4"><Label>نام کاربری دقیق</Label><Input value={query.username} onChange={(event) => updateQuery({ username: event.target.value.trim(), page: 1 })} /></Col>
        <Col xl="3" md="4"><Label>فرم تماس</Label><Select isSearchable isRtl isClearable isDisabled={!query.schoolId} onInputChange={(value) => setFormSearch(value)} filterOption={null} placeholder="جستجوی فرم تماس" noOptionsMessage={() => "فرمی یافت نشد"} options={forms.map((form) => ({ value: String(form.id), label: form.title || form.name || `فرم ${form.id}` }))} value={query.formId ? { value: query.formId, label: forms.find((form) => String(form.id) === query.formId)?.title || forms.find((form) => String(form.id) === query.formId)?.name || `فرم ${query.formId}` } : null} onChange={(option) => updateQuery({ formId: option?.value || "", page: 1 })} /></Col>
        <Col xl="2" md="4"><Label htmlFor="incoming-calls-from">از تاریخ</Label><DatePicker id="incoming-calls-from" calendar={persian} locale={persianFa}
          value={pickerValue(query.from)} onChange={(date) => updateQuery({ from: apiDate(date), page: 1 })} format="YYYY/MM/DD"
          inputClass="form-control" className="backup-date-picker-popup" calendarPosition="bottom-right" portal portalTarget={typeof document !== "undefined" ? document.body : undefined} fixRelativePosition placeholder="انتخاب تاریخ شمسی" /></Col>
        <Col xl="2" md="4"><Label htmlFor="incoming-calls-to">تا پایان روز</Label><DatePicker id="incoming-calls-to" calendar={persian} locale={persianFa}
          value={pickerValue(query.to)} onChange={(date) => updateQuery({ to: apiDate(date), page: 1 })} format="YYYY/MM/DD"
          inputClass="form-control" className="backup-date-picker-popup" calendarPosition="bottom-right" portal portalTarget={typeof document !== "undefined" ? document.body : undefined} fixRelativePosition placeholder="انتخاب تاریخ شمسی" /></Col>
        <Col xl="2" md="4"><Label>تعداد در صفحه</Label><Select isSearchable isRtl placeholder="جستجوی تعداد" noOptionsMessage={() => "تعدادی یافت نشد"} options={[10, 20, 50, 100].map((value) => ({ value, label: String(value) }))} value={{ value: query.limit, label: String(query.limit) }} onChange={(option) => updateQuery({ limit: option.value, page: 1 })} /></Col>
        {canExport && <Col xl="3" md="8" className="d-flex gap-2"><Button color="success" outline disabled={!!exporting || !hasSchoolScope || !!rangeError} onClick={() => download("csv")}>{exporting === "csv" ? "در حال دریافت..." : "خروجی CSV"}</Button><Button color="success" disabled={!!exporting || !hasSchoolScope || !!rangeError} onClick={() => download("xlsx")}>{exporting === "xlsx" ? "در حال دریافت..." : "خروجی Excel"}</Button></Col>}
      </Row>
      {rangeError && <Alert color="warning" className="mt-3 mb-0">{rangeError}</Alert>}
      {!hasSchoolScope ? <div className="text-muted text-center py-5">مجموعه را انتخاب کنید.</div> : !rangeError && <RequestState loading={loading} error={error} empty={!items.length} onRetry={load} emptyText="تماسی مطابق فیلترها یافت نشد." />}
      {!!items.length && !loading && !rangeError && <><div className="table-responsive mt-4"><Table bordered hover className="table-nowrap align-middle"><thead><tr>
        <th>مجموعه</th><th>دانش‌آموز</th><th>پشتیبان</th><th>مشاور</th><th>فرم تماس ورودی</th>
        <th>شماره تماس‌گیرنده</th><th>شماره مقصد</th><th>وضعیت</th>
        {sortButton(sortHeaders[1])}<th>زمان انتظار</th>{sortButton(sortHeaders[2])}{sortButton(sortHeaders[3])}
        <th>نتیجه</th><th>ضبط مکالمه</th>{hasPermission("incoming-calls.result.update") && <th>پاسخ‌نامه</th>}
      </tr></thead><tbody>{items.map((item) => {
        const disposition = item.disposition ?? item.cdr?.disposition
        const status = statusView(disposition)
        const schoolId = item.school?.id ?? item.schoolId ?? query.schoolId
        const form = item.incomingSupportForm
        const callId = item.callId ?? item.id
        const canOpen = form && (report || form.canEdit === true) && Number(schoolId) > 0 && Number(callId) > 0
          && typeof form.answerSessionId === "string" && form.answerSessionId.trim() !== ""
        return <tr key={item.id ?? item.callId}>
        <td>{display(item.school?.name)}</td>
        <td><StudentInfo student={item.student} schoolId={allSchools ? item.school?.id : schoolId} /></td>
        <td>{display(item.supporter?.name)}</td>
        <td>{display(item.adviser?.name)}</td>
        <td>{item.phoneOnly === true ? <Badge color="info">تلفنی، بدون فرم</Badge> : form ? <>{display(form.title)}<div className="small text-muted">{formatDateTime(form.submittedAt, "Asia/Tehran")}</div></> : "ثبت نشده"}</td>
        <td dir="ltr">{display(item.src ?? item.callerNumber)}</td>
        <td dir="ltr">{display(item.dst ?? item.destination)}</td>
        <td><Badge color={status[1]}>{status[0]}</Badge></td>
        <td dir="ltr">{formatDuration(item.durationSeconds)}</td>
        <td dir="ltr">{formatDuration(item.cdr?.waitSeconds)}</td>
        <td>{formatDateTime(item.startedAt, "Asia/Tehran")}</td>
        <td>{formatDateTime(item.endedAt, "Asia/Tehran")}</td>
        <td><details className="text-wrap" style={{ minWidth: "9rem", maxWidth: "22rem", overflowWrap: "anywhere" }}>
          <summary className="text-primary">جزئیات تماس</summary>
          <div>تلفن پشتیبان: <bdi>{display(item.supporter?.phone)}</bdi></div>
          <div>نام کاربری پشتیبان: <bdi>{display(item.supporter?.username)}</bdi></div>
          <div>نتیجه: {display(item.result)}</div>
          <div>یادداشت: {display(item.note)}</div>
        </details></td>
        <td><Recordings disposition={disposition} files={item.audioFiles} /></td>
        {hasPermission("incoming-calls.result.update") && <td>{canOpen ? <Link className="btn btn-sm btn-outline-primary" to={`/incoming-calls/my-submissions?${new URLSearchParams({ schoolId: String(schoolId), callId: String(callId), session: form.answerSessionId })}`}>{report ? "مشاهده" : "مشاهده و ویرایش"}</Link> : "—"}</td>}
      </tr> })}</tbody></Table></div><Paginations perPageData={meta.limit} data={items} totalRecords={meta.total} currentPage={meta.page} setCurrentPage={(page) => updateQuery({ page })} isShowingPageLength paginationDiv="col-sm-auto" paginationClass="pagination pagination-sm mb-0" /></>}
    </CardBody></Card>
  </div></div>
}
export default IncomingCallList

StudentInfo.propTypes = {
  student: PropTypes.object, schoolId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
}
Recordings.propTypes = { disposition: PropTypes.string, files: PropTypes.arrayOf(PropTypes.object) }
