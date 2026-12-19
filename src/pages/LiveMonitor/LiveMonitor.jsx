import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import Select from "react-select"
import SchoolSelect from "../../components/Common/SchoolSelect.jsx"
import PropTypes from "prop-types"
import { Alert, Badge, Button, Card, CardBody, Col, Input, Label, Modal, ModalBody, ModalHeader, Row, Table } from "reactstrap"
import { useAuth } from "../../context/AuthContext.jsx"
import { getLiveMonitor } from "../../services/liveMonitorService.js"
import { startVisiblePolling } from "../../helpers/visiblePolling.js"
import Paginations from "../../components/Common/Paginations.jsx"
import LiveCharts from "./LiveCharts.jsx"

const roles = {
  adviser: "مشاور", supporter: "پشتیبان", manager: "مدیر", teacher: "معلم",
  student: "دانش‌آموز", assistant: "معاون", parent: "والد", data_manager: "مدیر داده",
}
const states = {
  answered: ["پاسخ تأییدشده", "success", "phone-call"],
  routing: ["در حال هدایت یا زنگ‌خوردن", "warning", "phone-incoming"],
  in_progress: ["در انتظار گزارش پایان", "info", "time"],
}
const cards = [
  ["online", "کاربران آنلاین", "user-check", "success"],
  ["onCall", "افراد دارای تماس", "headphone", "primary"],
  ["incoming", "ورودی امروز", "phone-incoming", "info"],
  ["outgoing", "خروجی امروز", "phone-outgoing", "primary"],
  ["answered", "پاسخ‌داده‌شده", "check-double", "success"],
  ["completed", "پایان‌یافته", "phone-off", "secondary"],
  ["talkSeconds", "مکالمات پایان‌یافته", "timer", "primary"],
]
const dateFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran", dateStyle: "short", timeStyle: "medium",
})
const time = value => value ? dateFormat.format(new Date(value)) : "سیگنال حضور دریافت نشده"
const duration = seconds => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds % 60)]
  .map(value => String(value).padStart(2, "0")).join(":")
const initialFilters = { role: "", status: "all", search: "", page: 1, limit: 20 }

function Summary({ summary }) {
  return <Row className="g-3 mb-4">
    {cards.map(([key, title, icon, color], index) => <Col key={key} xs={12} md={key === "talkSeconds" ? 12 : 6} xl={index < 4 ? 3 : 4}>
      <Card className="h-100 mb-0"><CardBody className="d-flex align-items-center gap-3">
        <span className={`rounded-circle p-2 d-inline-flex bg-${color} bg-opacity-10 text-${color}`}><i className={`bx bx-${icon} fs-3`} /></span>
        <div><div className="text-muted mb-1">{title}</div>
          <strong className="fs-4" dir="ltr">{key === "talkSeconds" ? duration(summary[key]) : summary[key]}</strong>
        </div>
      </CardBody></Card>
    </Col>)}
  </Row>
}
Summary.propTypes = { summary: PropTypes.object.isRequired }

const studentLabel = (name, id) => name?.trim() || (Number(id) > 0 ? `دانش‌آموز #${id}` : "شناسایی نشده")

function GroupStudents({ students, firstName }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return <>
    <Button type="button" color="primary" outline size="sm" className="ms-2"
      aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <bdi dir="ltr">+{students.length - 1}</bdi> نفر
    </Button>
    <Modal isOpen={open} toggle={close} size="sm" centered scrollable fade={false}
      dir="rtl" labelledBy="live-call-students-title">
      <ModalHeader id="live-call-students-title" toggle={close} closeAriaLabel="بستن">دانش‌آموزان تماس گروهی</ModalHeader>
      <ModalBody>
        <ol className="mb-0 ps-4">
          {students.map((student, index) => <li className="py-1 text-break" key={student?.id ?? index}>
            {index === 0 ? firstName : studentLabel(student?.name, student?.id)}
          </li>)}
        </ol>
      </ModalBody>
    </Modal>
  </>
}
GroupStudents.propTypes = { students: PropTypes.array.isRequired, firstName: PropTypes.string.isRequired }

function Calls({ calls, names, received, running }) {
  const [offset, setOffset] = useState(0)
  useLayoutEffect(() => { setOffset(0) }, [received])
  useEffect(() => {
    if (!running || !calls.length) return
    const tick = () => setOffset(Math.max(0, Math.floor((Date.now() - received) / 1000)))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [running, received, calls.length])
  return <Card><CardBody>
    <div className="d-flex flex-wrap gap-3 align-items-center mb-3">
      <h5 className="mb-0">تماس‌های در جریان</h5>
      <Badge color="primary">{calls.length} تماس</Badge>
      <Badge color="success">{calls.filter(call => call.state === "answered").length} پاسخ تأییدشده</Badge>
      <small className="text-muted">مدت از شروع تماس محاسبه می‌شود.</small>
    </div>
    {!calls.length ? <div className="text-muted py-3">تماسی در جریان نیست.</div> :
      <Table responsive hover className="align-middle text-nowrap mb-0">
        <thead className="table-light"><tr><th>پاسخ‌گو</th><th>دانش‌آموز</th><th>فرم تماس</th><th>مجموعه</th><th>جهت</th><th>وضعیت</th><th>شروع به وقت تهران</th><th>زمان سپری‌شده</th></tr></thead>
        <tbody>{calls.map(call => {
          const [label, color, icon] = states[call.state] || ["نامشخص", "secondary", "help-circle"]
          const first = call.students?.[0]
          const firstName = studentLabel(call.studentName?.trim() || first?.name, call.studentId || first?.id)
          return <tr key={`${call.direction}:${call.id}`}>
            <td>{call.name || "پاسخ‌گو نامشخص"}</td>
            <td>{firstName}
              {call.students?.length > 1 && <GroupStudents students={call.students} firstName={firstName} />}
            </td>
            <td className="text-wrap" style={{ minWidth: "12rem", maxWidth: "22rem", overflowWrap: "anywhere" }}>
              {call.supportFormTitle?.trim() || "—"}
            </td>
            <td>{names.get(call.schoolId) || "—"}</td>
            <td>{call.direction === "incoming" ? "ورودی" : "خروجی"}</td>
            <td><Badge color={color}><i className={`bx bx-${icon} me-1`} />{label}</Badge></td>
            <td>{time(call.startedAt)}</td><td><bdi dir="ltr" className="font-monospace">{duration(Number(call.elapsedSeconds) + offset)}</bdi></td>
          </tr>
        })}</tbody>
      </Table>}
  </CardBody></Card>
}
Calls.propTypes = { calls: PropTypes.array, names: PropTypes.object, received: PropTypes.number, running: PropTypes.bool }

function FilterSelect({ label, choices, value, onChange }) {
  const options = Object.entries(choices).map(([key, text]) => ({ value: key, label: text }))
  return <Select aria-label={label} isRtl isSearchable options={options}
    placeholder={`جست‌وجوی ${label}`} noOptionsMessage={() => "گزینه‌ای یافت نشد"}
    value={options.find(option => option.value === String(value))} onChange={option => onChange(option.value)} />
}
FilterSelect.propTypes = { label: PropTypes.string, choices: PropTypes.object, value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), onChange: PropTypes.func }

function Users({ data, names, filters, change }) {
  const [draft, setDraft] = useState(filters.search)
  useEffect(() => {
    if (draft.trim() === filters.search) return
    const timer = setTimeout(() => change({ search: draft.trim() }), 350)
    return () => clearTimeout(timer)
  }, [draft, filters.search, change])
  return <Card><CardBody>
    <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
      <h5 className="me-auto mb-0">کاربران دارای حضور یا تماس امروز ({data.meta.total})</h5>
      {[["role", "adviser", "مشاوران"], ["status", "online", "آنلاین"], ["status", "on_call", "دارای تماس"]].map(([key, value, text]) =>
        <Button key={value} size="sm" color="primary" outline={filters[key] !== value} aria-pressed={filters[key] === value}
          onClick={() => change({ [key]: filters[key] === value ? initialFilters[key] : value })}>{text}</Button>)}
    </div>
    <Row className="g-3 mb-3">
      <Col md={5}><Input aria-label="جست‌وجوی نام" maxLength={100} placeholder="جست‌وجوی نام کاربر" value={draft} onChange={event => setDraft(event.target.value)} /></Col>
      <Col md={3}><FilterSelect label="نقش" choices={{ "": "همه نقش‌ها", ...roles }}
        value={filters.role} onChange={role => change({ role })} /></Col>
      <Col md={2}><FilterSelect label="وضعیت" choices={{ all: "همه وضعیت‌ها", online: "آنلاین", offline: "آفلاین", on_call: "دارای تماس" }}
        value={filters.status} onChange={status => change({ status })} /></Col>
      <Col md={2}><FilterSelect label="تعداد در صفحه" choices={{ 10: "۱۰ ردیف", 20: "۲۰ ردیف", 50: "۵۰ ردیف", 100: "۱۰۰ ردیف" }}
        value={filters.limit} onChange={limit => change({ limit: Number(limit) })} /></Col>
    </Row>
    <p className="small text-muted">فیلترهای این بخش فقط جدول کاربران را تغییر می‌دهند. مدت حضور، برآورد استفاده از کل پنل تا آخرین سیگنال معتبر است و ساعت کار قطعی یا زمان اختصاصی هر مجموعه را نشان نمی‌دهد. فرد آفلاین هم ممکن است تماس داشته باشد.</p>
    {!data.items.length ? <div className="py-4 text-center text-muted">کاربری مطابق این فیلترها یافت نشد.</div> :
      <Table responsive hover className="text-nowrap align-middle">
        <thead className="table-light"><tr>{["نام", "نقش‌ها", "مجموعه‌ها", "وضعیت", "آخرین حضور", "مدت حضور امروز", "تماس جاری", "ورودی", "خروجی", "پاسخ‌داده‌شده", "مجموع مکالمه"].map(text => <th key={text}>{text}</th>)}</tr></thead>
        <tbody>{data.items.map(item => <tr key={item.userId}>
          <td>{item.name || "—"}</td><td>{item.roles.map(role => roles[role] || role).join("، ")}</td>
          <td>{item.schoolIds.map(id => names.get(id)).filter(Boolean).join("، ") || "—"}</td>
          <td><Badge color={item.online ? "success" : "secondary"}><i className={`bx bx-${item.online ? "wifi" : "wifi-off"} me-1`} />{item.online ? "آنلاین" : "آفلاین"}</Badge></td>
          <td>{time(item.lastSeenAt)}</td><td dir="ltr">{duration(item.onlineSeconds)}</td>
          <td>{item.onCall ? <Badge color="primary"><i className="bx bx-phone-call me-1" />در جریان</Badge> : "ندارد"}</td>
          <td>{item.incoming}</td><td>{item.outgoing}</td><td>{item.answered}</td><td dir="ltr">{duration(item.talkSeconds)}</td>
        </tr>)}</tbody>
      </Table>}
    <Paginations data={data.items} currentPage={data.meta.page} totalPages={data.meta.lastPage} totalRecords={data.meta.total}
      perPageData={data.meta.limit} setCurrentPage={page => change({ page })} />
  </CardBody></Card>
}
Users.propTypes = { data: PropTypes.object, names: PropTypes.object, filters: PropTypes.object, change: PropTypes.func }

function Dashboard({ admin }) {
  const [schools, setSchools] = useState([])
  const [schoolId, setSchoolId] = useState("")
  const [filters, setFilters] = useState(initialFilters)
  const [snapshot, setSnapshot] = useState(null)
  const [paused, setPaused] = useState(false)
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState("initial")
  const poll = useRef(null)
  const previousQuery = useRef(null)
  const denied = state === "denied"
  const change = useCallback(values => setFilters(current => ({ ...current, page: 1, ...values })), [])
  useLayoutEffect(() => {
    if (denied) return
    const instance = startVisiblePolling({
      request: signal => getLiveMonitor({ ...filters, schoolId }, signal),
      interval: "refreshSeconds",
      fallback: 10,
      paused,
      onData: data => {
        const activeSchools = data.schools.filter(row => row.isActive === true)
        if (!schoolId) {
          setSchools(activeSchools)
        } else if (!activeSchools.some(row => String(row.schoolId) === schoolId)) {
          setSchools(current => current.filter(row => String(row.schoolId) !== schoolId))
          setSchoolId("")
          setSnapshot(null)
          setState("initial")
          change({})
          return
        }
        setSnapshot({ data: { ...data, schools: activeSchools }, received: Date.now() })
      },
      onState: next => {
        setBusy(next === "loading")
        if (next !== "loading") setState(next)
        if (next === "denied") {
          setSnapshot(null)
          setSchools([])
        }
      },
    })
    poll.current = instance
    const query = JSON.stringify([schoolId, filters])
    // A user-initiated filter change fetches once even when automatic refresh is paused.
    if (paused && previousQuery.current !== query) instance.refresh()
    previousQuery.current = query
    return () => {
      instance.stop()
      poll.current = null
    }
  }, [schoolId, filters, paused, denied, change])

  const data = snapshot?.data
  const stale = state === "stale" || state === "offline"
  const names = new Map(schools.map(row => [row.schoolId, row.name]))
  const [status, color, icon] = stale ? [data ? "داده قدیمی" : "اتصال برقرار نیست", "warning", "wifi-off"]
    : paused ? ["متوقف", "secondary", "pause-circle"] : data && state === "ready" ? ["متصل", "success", "wifi"] : ["در حال اتصال", "info", "loader"]
  const chooseSchool = event => {
    if (schoolId === event.target.value) return
    setSchoolId(event.target.value)
    setSnapshot(null)
    setState("initial")
    change({})
  }
  return <main className="page-content">
    <div className="container-fluid">
      <div className="d-flex align-items-center gap-2 mb-3">
        <h1 className="h4 mb-0">پایش زنده</h1>
        {!denied && <Badge color={color} role="status"><i className={`bx bx-${icon} me-1`} />{status}</Badge>}
      </div>
      {denied ? <Alert color="danger">به گزارش پایش زنده دسترسی ندارید.</Alert> : <>
        <Card><CardBody>
          <Row className="align-items-end g-3">
            <Col lg={4}>
              <Label htmlFor="monitor-school">مجموعه</Label>
              <SchoolSelect id="monitor-school" value={schoolId} onChange={chooseSchool}
                suppliedOptions={[
                  { value: "", label: admin ? "نمای کلی" : "نمای کلی مدیریت" },
                  ...schools.map(row => ({ value: String(row.schoolId), label: row.name })),
                ]} />
            </Col>
            <Col lg={4}>
              <div className="fw-semibold">آخرین به‌روزرسانی به وقت تهران</div>
              <div className="mt-1 text-muted">{data ? time(data.asOf) : "—"}</div>
            </Col>
            <Col lg={4} className="d-flex flex-wrap gap-2 justify-content-lg-end">
              <Button outline color="secondary" onClick={() => { setBusy(false); setPaused(value => !value) }}>
                <i className={`bx bx-${paused ? "play" : "pause"} me-1`} />{paused ? "ادامه به‌روزرسانی" : "توقف به‌روزرسانی"}
              </Button>
              <Button color="primary" disabled={busy || navigator.onLine === false} onClick={() => poll.current?.refresh()}>
                <i className={`bx bx-refresh me-1 ${busy ? "bx-spin" : ""}`} />تازه‌سازی
              </Button>
            </Col>
          </Row>
          <div className="small text-muted mt-3">آمار امروز از نیمه‌شب تهران محاسبه می‌شود.
            {data && ` کاربر آنلاین در کمتر از ${data.onlineWindowSeconds} ثانیهٔ گذشته سیگنال حضور فرستاده است.`}
          </div>
        </CardBody></Card>
        {stale && <Alert color="warning">
          {state === "offline" ? "اتصال شبکه یا نمایش تب متوقف شده است." : "دریافت گزارش ناموفق بود."}
          {data && " آخرین اطلاعات دریافتی نمایش داده می‌شود."}
          {!paused && " به‌روزرسانی خودکار دوباره تلاش می‌کند."}
        </Alert>}
        {!data && !stale && <div className="text-center py-5">{paused && !busy ? "به‌روزرسانی متوقف است." : "در حال دریافت گزارش…"}</div>}
        {data && (!data.schools.length ? <Alert color="info">مجموعهٔ فعالی در محدوده دسترسی شما وجود ندارد.</Alert> : <>
          <Summary summary={data.summary} />
          <Calls calls={data.activeCalls} names={names} received={snapshot.received} running={!paused && state === "ready"} />
          <LiveCharts data={data} roles={roles} />
          <Users data={data} names={names} filters={filters} change={change} />
        </>)}
      </>}
    </div>
  </main>
}
Dashboard.propTypes = { admin: PropTypes.bool.isRequired }

export default function LiveMonitor() {
  const { user } = useAuth()
  const admin = user?.roles?.some(role => (typeof role === "string" ? role : role?.name) === "admin")
  useEffect(() => { document.title = "پایش زنده | آیسوق" }, [])
  return <Dashboard key={`${user?.id}:${admin}`} admin={!!admin} />
}
