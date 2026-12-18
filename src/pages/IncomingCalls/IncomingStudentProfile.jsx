import IncomingExcelButton from "../../components/IncomingCalls/IncomingExcelButton.jsx"
import React, { useCallback, useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Card, CardBody, Col, Nav, NavItem, NavLink, Row, Table } from "reactstrap"
import { useParams, useSearchParams } from "react-router-dom"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import { useIncomingRefresh } from "../../components/IncomingCalls/useIncomingRefresh.js"
import { useAuth } from "../../context/AuthContext.jsx"
import { getIncomingStudentProfile, getIncomingStudentSupporterForms, getIncomingStudentTimeline, incomingCallErrorMessage } from "../../services/incomingCallService.jsx"
import { formatDateTime, formatDuration, RequestState } from "./IncomingCallsCommon.jsx"
import { validIncomingId } from "./incomingCallReportUtils.js"

const localTime = value => formatDateTime(value, "Asia/Tehran")
const display = value => value == null || value === "" ? "—" : value

function useSection(fetchData, id, schoolId, initial = null) {
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const current = useRef(null)
  useEffect(() => () => current.current?.abort(), [])
  const load = useCallback(async () => {
    current.current?.abort()
    const controller = new AbortController()
    current.current = controller
    setLoading(true)
    setError("")
    setData(null)
    try {
      const response = await fetchData(id, schoolId, controller.signal)
      if (!controller.signal.aborted) setData(response)
    } catch (caught) {
      if (controller.signal.aborted) return
      const status = caught?.response?.status
      if (status === 403) setError(fetchData === getIncomingStudentProfile
        ? "اجازه مشاهده پرونده دانش‌آموز را ندارید."
        : "اجازه مشاهده این بخش را ندارید.")
      else if (status === 404 && fetchData === getIncomingStudentProfile) setError("دانش‌آموز در این مجموعه یافت نشد.")
      else setError(incomingCallErrorMessage(caught))
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [fetchData, id, schoolId])
  return { data, load, loading, error }
}

function Timeline({ calls }) {
  return calls.map((call, index) => <article key={call.id ?? index} className="border rounded p-3 mb-3">
    <div className="d-flex justify-content-between flex-wrap gap-2">
      <strong>مبدأ <bdi>{display(call.src)}</bdi> · مقصد <bdi>{display(call.dst)}</bdi></strong>
      <span>{display(call.status)}</span>
    </div>
    <Row className="g-2 my-2">
      <Col md={6}>شروع: {localTime(call.started_at)}</Col>
      <Col md={6}>پایان: {localTime(call.ended_at)}</Col>
      <Col md={6}>ثبت: {localTime(call.created_at)}</Col>
      <Col md={6}>مدت: <bdi>{formatDuration(call.duration_seconds)}</bdi></Col>
    </Row>
    <div>نتیجه: {display(call.result)}</div>
    <div>یادداشت: {display(call.note)}</div>
  </article>)
}
Timeline.propTypes = { calls: PropTypes.array.isRequired }

function SupporterForms({ sessions }) {
  return sessions.map(session => <article key={session.answerSessionId} className="border rounded p-3 mb-3">
    <div className="d-flex justify-content-between flex-wrap gap-2">
      <strong>تماس {display(session.incomingCallId)}</strong>
      <span>{localTime(session.submittedAt)}</span>
    </div>
    <div>ثبت‌کننده: {display(session.submittedByName)}</div>
    <div>تماس‌گیرنده: <bdi>{display(session.callerPhone)}</bdi></div>
    <div className="text-muted small text-break">شناسه نشست: <bdi>{display(session.answerSessionId)}</bdi></div>
    {session.answers?.length ? <Table responsive size="sm" className="mt-3 mb-0">
      <thead><tr><th>سؤال</th><th>پاسخ</th></tr></thead>
      <tbody>{session.answers.map((answer, index) => <tr key={answer.questionId ?? index}>
        <td>{display(answer.question)}</td>
        <td>
          {answer.answer || answer.answer === 0 ? answer.answer : !answer.answerIds?.length && "—"}
          {answer.answerIds?.map(id => {
            const option = answer.options?.find(item => String(item.id) === String(id))
            return <div key={id}>{option?.title || option?.answer || `شناسه گزینه: ${id}`}</div>
          })}
        </td>
      </tr>)}</tbody>
    </Table> : <div className="text-muted">پاسخی ثبت نشده است.</div>}
  </article>)
}
SupporterForms.propTypes = { sessions: PropTypes.array.isRequired }

function History({ id, schoolId, calls }) {
  const [tab, setTab] = useState("timeline")
  const timeline = useSection(getIncomingStudentTimeline, id, schoolId, { items: calls })
  const forms = useSection(getIncomingStudentSupporterForms, id, schoolId)
  const isTimeline = tab === "timeline"
  const section = isTimeline ? timeline : forms
  const items = section.data?.items || []
  const openForms = () => {
    setTab("forms")
    if (!forms.loading && !forms.data && !forms.error) forms.load()
  }
  return <Card><CardBody>
    <Nav tabs className="mb-3">
      <NavItem><NavLink tag="button" active={isTimeline} onClick={() => setTab("timeline")}>خط زمانی</NavLink></NavItem>
      <NavItem><NavLink tag="button" active={!isTimeline} onClick={openForms}>فرم‌های تماس پشتیبان</NavLink></NavItem>
    </Nav>
    <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
      {!section.error && <Button outline size="sm" color="primary" disabled={section.loading} onClick={section.load}>بازخوانی</Button>}
      <IncomingExcelButton report={tab} filters={{ studentId: id, schoolId }} />
    </div>
    <RequestState loading={section.loading} error={section.error} onRetry={section.load} empty={!items.length}
      emptyText={isTimeline ? "رویدادی ثبت نشده است." : "فرم تماس پشتیبانی ثبت نشده است."} />
    {isTimeline ? <Timeline calls={items} /> : <SupporterForms sessions={items} />}
  </CardBody></Card>
}
History.propTypes = { id: PropTypes.string, schoolId: PropTypes.string, calls: PropTypes.array }

function Profile({ id, schoolId }) {
  const { hasPermission } = useAuth()
  const { data, load, loading, error } = useSection(getIncomingStudentProfile, id, schoolId)
  useIncomingRefresh(load, schoolId, id)
  useEffect(() => { load() }, [load])
  const student = data?.student
  const user = student?.user
  if (!student) return <RequestState loading={loading} error={error} onRetry={load} empty emptyText="اطلاعات پرونده موجود نیست." />
  return <Row>
    <Col lg={4}><Card><CardBody>
      <h5>{display(user?.name)}</h5>
      <dl className="row mt-4">
        {[["نام کاربری", user?.username], ["کد ملی", user?.ssn], ["تلفن", user?.phone], ["ایمیل", user?.email], ["پایه", student.grade?.name]].map(([label, value]) =>
          <React.Fragment key={label}><dt className="col-5">{label}</dt><dd className="col-7 text-break"><bdi>{display(value)}</bdi></dd></React.Fragment>)}
      </dl>
      <Button outline size="sm" color="primary" onClick={load}>بازخوانی پرونده</Button>
    </CardBody></Card></Col>
    {hasPermission("incoming-calls.timeline.show") && <Col lg={8}>
      <History id={id} schoolId={schoolId} calls={data.incomingCalls || []} />
    </Col>}
  </Row>
}
Profile.propTypes = { id: PropTypes.string, schoolId: PropTypes.string }

export default function IncomingStudentProfile() {
  document.title = "پرونده دانش‌آموز | آیسوق"
  const { id } = useParams()
  const [params] = useSearchParams()
  const schoolId = params.get("schoolId")
  const { user } = useAuth()
  return <div className="page-content"><div className="container-fluid">
    <Breadcrumbs title="دانش‌آموزان تماس ورودی" breadcrumbItem="پرونده فقط‌خواندنی" />
    {validIncomingId(id) && validIncomingId(schoolId)
      ? <Profile key={`${user?.id}:${schoolId}:${id}`} id={id} schoolId={schoolId} />
      : <Alert color="warning">شناسه دانش‌آموز یا مجموعه نامعتبر است.</Alert>}
  </div></div>
}
