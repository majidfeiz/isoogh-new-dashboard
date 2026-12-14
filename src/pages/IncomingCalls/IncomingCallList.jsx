import Select from "react-select"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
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
import { exportIncomingCalls, getIncomingCalls, incomingCallErrorMessage, saveIncomingCallsExport } from "../../services/incomingCallService.jsx"
import { formatDateTime, formatDuration, RequestState, SchoolPicker } from "./IncomingCallsCommon.jsx"
import { INCOMING_CALL_RESULT_OPTIONS, incomingCallRangeError, parseIncomingCallQuery, serializeIncomingCallQuery, statusView } from "./incomingCallReportUtils.js"

const display = (input) => input == null || input === "" ? "—" : input
const personName = (person, unknown = false) => person ? display(person.name) : unknown ? "تماس‌گیرنده ناشناس" : "—"
const sortHeaders = [["status", "وضعیت"], ["durationSeconds", "مدت مکالمه"], ["startedAt", "شروع"], ["endedAt", "پایان"]]
const pickerValue = (date) => date
  ? new DateObject({ date, format: "YYYY-MM-DD", calendar: gregorian, locale: gregorianEn }).convert(persian, persianFa)
  : null
const apiDate = (date) => date
  ? new DateObject(date).convert(gregorian, gregorianEn).format("YYYY-MM-DD")
  : ""

const IncomingCallList = () => {
  document.title = "گزارش تماس‌های ورودی | آیسوق"
  const { hasPermission, user } = useAuth()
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
  useEffect(() => { load(); return () => requestRef.current?.abort() }, [load])

  useEffect(() => {
    setForms([])
    if (!query.schoolId) return
    const controller = new AbortController()
    const timer = setTimeout(() => getSupportForms({ schoolId: query.schoolId, search: formSearch, page: 1, limit: 100, signal: controller.signal }).then((result) => { if (!controller.signal.aborted) setForms(result.items || []) }).catch((requestError) => { if (requestError?.code !== "ERR_CANCELED") setForms([]) }), 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query.schoolId, formSearch])

  const changeSort = (sortBy) => updateQuery({ sortBy, sortOrder: query.sortBy === sortBy && query.sortOrder === "ASC" ? "DESC" : "ASC", page: 1 })
  const sortButton = ([sortBy, label]) => <th key={sortBy}><button type="button" className="btn btn-link text-reset p-0 fw-semibold text-nowrap" onClick={() => changeSort(sortBy)}>{label} {query.sortBy === sortBy ? query.sortOrder === "ASC" ? "▲" : "▼" : "↕"}</button></th>
  const download = async (format) => {
    if (!hasSchoolScope || rangeError) return
    setExporting(format); setError("")
    try { saveIncomingCallsExport(await exportIncomingCalls(format, { ...query, allSchools })) } catch (requestError) { setError(incomingCallErrorMessage(requestError)) } finally { setExporting("") }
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
        {hasPermission("incoming-calls.export") && <Col xl="3" md="8" className="d-flex gap-2"><Button color="success" outline disabled={!!exporting || !hasSchoolScope || !!rangeError} onClick={() => download("csv")}>{exporting === "csv" ? "در حال دریافت..." : "خروجی CSV"}</Button><Button color="success" disabled={!!exporting || !hasSchoolScope || !!rangeError} onClick={() => download("xlsx")}>{exporting === "xlsx" ? "در حال دریافت..." : "خروجی Excel"}</Button></Col>}
      </Row>
      {rangeError && <Alert color="warning" className="mt-3 mb-0">{rangeError}</Alert>}
      {!hasSchoolScope ? <div className="text-muted text-center py-5">مجموعه را انتخاب کنید.</div> : !rangeError && <RequestState loading={loading} error={error} empty={!items.length} onRetry={load} emptyText="تماسی مطابق فیلترها یافت نشد." />}
      {!!items.length && !loading && !rangeError && <><div className="table-responsive mt-4"><Table bordered hover className="table-nowrap align-middle"><thead><tr>
        <th>مجموعه</th><th>شماره مبدأ</th><th>شماره مقصد</th><th>نتیجه تماس</th><th>دانش‌آموز</th><th>نام کاربری</th><th>کد ملی</th><th>مشاور</th><th>پشتیبان</th><th>فرم تماس</th>{sortButton(sortHeaders[1])}{sortButton(sortHeaders[2])}{sortButton(sortHeaders[3])}<th>فایل صوتی</th>{hasPermission("incoming-calls.result.update") && <th>پاسخ‌نامه</th>}
      </tr></thead><tbody>{items.map((item) => { const status = statusView(item.disposition ?? item.cdr?.disposition); return <tr key={item.id}>
        <td>{display(item.school?.name)}</td><td dir="ltr" className="text-end">{display(item.src ?? item.callerNumber)}</td><td dir="ltr" className="text-end">{display(item.destination)}</td><td><Badge color={status[1]}>{status[0]}</Badge></td>
        <td>{item.isUnknownCaller ? "تماس‌گیرنده ناشناس" : personName(item.student, true)}</td><td>{display(item.student?.username)}</td><td>{display(item.student?.ssn)}</td><td>{personName(item.adviser)}</td><td>{personName(item.supporter)}</td><td>{display(item.supportForm?.title)}</td>
        <td>{formatDuration(item.durationSeconds)}</td><td>{formatDateTime(item.startedAt)}</td><td>{formatDateTime(item.endedAt)}</td><td>{String(item.disposition ?? item.cdr?.disposition ?? "").toUpperCase() === "ANSWERED" && item.audioFiles.length ? <div className="d-grid gap-2">{item.audioFiles.map((audio) => <div key={audio.id || audio.url}><audio controls preload="none" src={audio.url} aria-label={audio.name || "فایل صوتی"} /><a href={audio.url} download={audio.name || true} target="_blank" rel="noopener noreferrer" className="small d-block">دانلود {audio.name || "فایل صوتی"}</a></div>)}</div> : "—"}</td>
        {hasPermission("incoming-calls.result.update") && <td>{(item.school?.id ?? item.schoolId ?? query.schoolId) ? <Link className="btn btn-sm btn-outline-primary" to={`/incoming-calls/my-submissions?${new URLSearchParams({ schoolId: String(item.school?.id ?? item.schoolId ?? query.schoolId), callId: String(item.callId ?? item.id) })}`}>پاسخ‌نامه</Link> : "—"}</td>}
      </tr> })}</tbody></Table></div><Paginations perPageData={meta.limit} data={items} totalRecords={meta.total} currentPage={meta.page} setCurrentPage={(page) => updateQuery({ page })} isShowingPageLength paginationDiv="col-sm-auto" paginationClass="pagination pagination-sm mb-0" /></>}
    </CardBody></Card>
  </div></div>
}
export default IncomingCallList
