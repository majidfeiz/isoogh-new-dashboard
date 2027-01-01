import { panelFetch } from "../../helpers/panelRequest"
import { submissionScope } from "../../helpers/incomingSubmissionUtils.js"
import { Link } from "react-router-dom"
import React, { useCallback, useEffect, useRef, useState } from "react"
import { Alert, Badge, Button, Card, CardBody, Col, Row, Spinner } from "reactstrap"
import { toast } from "react-toastify"
import AccessibleSwitch from "../../components/Common/AccessibleSwitch.jsx"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import { getApiUrl, API_ROUTES } from "../../helpers/apiRoutes.jsx"
import { getAccessToken } from "../../helpers/authStorage.jsx"
import { currentIncomingCall, endOwnIncomingCall, getIncomingAvailability, incomingCallErrorMessage, setIncomingAvailability, setIncomingPhoneAvailability } from "../../services/incomingCallService.jsx"
import { SchoolPicker } from "./IncomingCallsCommon.jsx"
import { useAuth } from "../../context/AuthContext.jsx"

const actorLabels = { consultant: "مشاور", supporter: "پشتیبان" }
const connectionConfig = {
  subscribed: { label: "متصل", color: "success" }, connected: { label: "در حال عضویت", color: "warning" },
  connecting: { label: "در حال اتصال", color: "warning" }, reconnecting: { label: "اتصال مجدد", color: "warning" },
  disconnected: { label: "قطع", color: "danger" }, idle: { label: "قطع", color: "secondary" },
}

const emptyAvailability = { actorType: "", isAvailable: false, isPhoneAvailable: false }

const IncomingSupporterPanel = () => {
  document.title = "دریافت تماس ورودی | آیسوق"
  const { user, hasPermission, refreshMe, selectedSchoolId, setSelectedSchoolId } = useAuth()
  const [schoolId, setSchoolId] = useState(() => String(selectedSchoolId || sessionStorage.getItem("incoming_calls_school_id") || ""))
  const [availability, setAvailability] = useState(emptyAvailability)
  const [connection, setConnection] = useState("idle")
  const [loading, setLoading] = useState(Boolean(schoolId))
  const [saving, setSaving] = useState(false)
  const [ending, setEnding] = useState(null)
  const [denied, setDenied] = useState({})
  const [readError, setReadError] = useState("")
  const onlineSchool = useRef(null)
  const readRequest = useRef(null)
  const mutationPending = useRef(false)
  const mounted = useRef(false)
  const refresh = useRef(refreshMe)
  refresh.current = refreshMe
  const canUpdate = hasPermission("incoming-calls.availability.update")
  const canSubscribe = hasPermission("incoming-calls.realtime.subscribe")
  const supporter = availability.actorType === "supporter"
  const phone = supporter && availability.isPhoneAvailable === true
  const subscribed = connection === "subscribed"
  const effectiveAvailable = phone || (availability.isAvailable && subscribed)
  const connectionBadge = connectionConfig[connection] || connectionConfig.idle
  const disabled = !schoolId || !canUpdate || denied.all || loading || saving || !!readError
  const status = phone ? "دریافت تلفنی بدون فرم" : effectiveAvailable ? (supporter ? "آنلاین با فرم تماس" : "آماده") : "غیرفعال"

  const apply = useCallback(result => {
    if (Number(result.schoolId) !== Number(schoolId)) throw new Error("وضعیت دریافتی مربوط به مجموعه انتخاب‌شده نیست.")
    onlineSchool.current = result.isAvailable && !result.isPhoneAvailable ? schoolId : null
    setAvailability(result)
  }, [schoolId])

  const read = useCallback(async () => {
    if (!schoolId) return
    readRequest.current?.abort()
    const controller = new AbortController()
    readRequest.current = controller
    setLoading(true)
    setReadError("")
    try {
      const result = await getIncomingAvailability(schoolId, controller.signal)
      if (!controller.signal.aborted) apply(result)
    } catch (error) {
      if (controller.signal.aborted) return
      setReadError(incomingCallErrorMessage(error))
      if (error?.response?.status === 403) {
        setDenied({ all: true })
        refresh.current("incoming-availability-403")
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [schoolId, apply])

  useEffect(() => {
    const onConnection = (event) => {
      if (String(event.detail?.schoolId ?? "") === String(schoolId)) setConnection(event.detail?.status || "idle")
    }
    window.addEventListener("incoming-calls:connection", onConnection)
    return () => window.removeEventListener("incoming-calls:connection", onConnection)
  }, [schoolId])

  useEffect(() => {
    if (!schoolId) return
    setSelectedSchoolId(schoolId)
    sessionStorage.setItem("incoming_calls_school_id", schoolId)
    read()
    const resume = event => {
      if (event.persisted && !mutationPending.current) read()
    }
    window.addEventListener("pageshow", resume)
    return () => {
      readRequest.current?.abort()
      window.removeEventListener("pageshow", resume)
    }
  }, [schoolId, setSelectedSchoolId, read])

  useEffect(() => {
    mounted.current = true
    const leave = () => {
      const id = onlineSchool.current
      if (!id) return
      onlineSchool.current = null
      const token = getAccessToken()
      panelFetch(getApiUrl(API_ROUTES.incomingCalls.availability), {
        method: "PATCH", keepalive: true,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ schoolId: Number(id), isAvailable: false }),
      }).catch(() => {})
    }
    window.addEventListener("pagehide", leave)
    return () => {
      mounted.current = false
      window.removeEventListener("pagehide", leave)
      leave()
      sessionStorage.removeItem("incoming_calls_available")
    }
  }, [])

  const finishCall = async (call = null) => {
    if (disabled || mutationPending.current) return
    mutationPending.current = true
    setSaving(true)
    try {
      if (!call) {
        const current = await currentIncomingCall(schoolId)
        if (!mounted.current) return
        if (!current) toast.success("تماس ورودی بازی برای شما ثبت نشده است.")
        else setEnding(current)
      } else {
        await endOwnIncomingCall(schoolId, call.callId)
        if (mounted.current) {
          setEnding(null)
          toast.success("پایان تماس ثبت شد. تنظیمات دریافت تماس تغییری نکرد.")
        }
      }
    } catch (error) {
      if (!mounted.current) return
      setEnding(null)
      toast.error(incomingCallErrorMessage(error))
    } finally {
      mutationPending.current = false
      if (mounted.current) setSaving(false)
    }
  }

  const change = async (checked, byPhone = false) => {
    if (disabled || mutationPending.current || (byPhone ? !supporter || denied.phone : denied.online || !canSubscribe || !subscribed)) return
    mutationPending.current = true
    setSaving(true)
    try {
      const patch = byPhone ? setIncomingPhoneAvailability : setIncomingAvailability
      const result = await patch(schoolId, checked)
      if (!mounted.current) return
      apply(result)
      toast.success(result.isPhoneAvailable ? "دریافت تلفنی فعال است." :
        result.isAvailable ? "آماده دریافت تماس شدید." : "دریافت تماس غیرفعال شد.")
    } catch (error) {
      if (!mounted.current) return
      toast.error(incomingCallErrorMessage(error))
      if (error?.response?.status === 403) {
        setDenied(current => ({ ...current, [byPhone ? "phone" : "online"]: true }))
        refresh.current("incoming-availability-403")
      } else if (!error?.response) await read()
    } finally {
      mutationPending.current = false
      if (mounted.current) setSaving(false)
    }
  }

  const selectSchool = async nextSchoolId => {
    if (mutationPending.current || String(nextSchoolId) === String(schoolId)) return
    if (onlineSchool.current) {
      mutationPending.current = true
      setSaving(true)
      try {
        await setIncomingAvailability(onlineSchool.current, false)
        onlineSchool.current = null
      } catch (error) {
        if (!mounted.current) return
        toast.error(incomingCallErrorMessage(error))
        if (error?.response?.status === 403) {
          setDenied(current => ({ ...current, online: true }))
          refresh.current("incoming-availability-403")
        }
        setSelectedSchoolId(schoolId)
        if (!error?.response) await read()
        return
      } finally {
        mutationPending.current = false
        setSaving(false)
      }
    }
    readRequest.current?.abort()
    setEnding(null)
    setAvailability(emptyAvailability)
    setDenied({})
    setReadError("")
    setLoading(Boolean(nextSchoolId))
    setConnection("idle")
    setSchoolId(nextSchoolId)
    setSelectedSchoolId(nextSchoolId)
    if (!nextSchoolId) sessionStorage.removeItem("incoming_calls_school_id")
  }

  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="تماس‌های ورودی" breadcrumbItem="آماده دریافت تماس" />
    <Row className="justify-content-center"><Col xl="9"><Card className={`border ${effectiveAvailable ? "border-success" : "border-light"}`}><CardBody className="p-4">
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4"><div><h4 className="mb-1">آماده دریافت تماس</h4>{!phone && <p className="text-muted mb-0">برای دریافت آنلاین باید این صفحه باز و اتصال زنده برقرار باشد.</p>}</div><div className="d-flex gap-2 flex-wrap">
        {availability.actorType && <Badge color="primary" pill className="fs-6 px-3 py-2">{actorLabels[availability.actorType] || availability.actorType}</Badge>}
        {!loading && !phone && <Badge color={connectionBadge.color} pill className="fs-6 px-3 py-2">اتصال زنده: {connectionBadge.label}</Badge>}
        <Badge color={effectiveAvailable ? "success" : "secondary"} pill className="fs-6 px-3 py-2">{loading ? "در حال دریافت وضعیت…" : readError ? "نامشخص" : status}</Badge>
      </div></div>
      <Row className="g-4 align-items-stretch"><Col lg="5"><div className="border rounded p-3 h-100"><SchoolPicker value={schoolId} onChange={selectSchool} disabled={saving} /></div></Col><Col lg="7"><div className={`rounded p-4 h-100 ${effectiveAvailable ? "bg-success bg-opacity-10" : "bg-light"}`}>
        <div className="d-flex align-items-center gap-3">
          <div className={`rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 ${effectiveAvailable ? "bg-success" : "bg-secondary"}`} style={{ width: 56, height: 56 }}>
            <i className={`bx ${phone ? "bx-mobile" : "bxs-headphone"} text-white fs-2`} />
          </div>
          <div className="fw-bold fs-5" role="status">{loading || saving ? <><Spinner size="sm" /> {saving ? "در حال ذخیره…" : "در حال دریافت وضعیت…"}</> :
            readError ? "وضعیت دریافت مشخص نیست" : phone ? "دریافت تماس روی موبایل فعال است" :
              effectiveAvailable ? "آماده دریافت تماس هستید" : "دریافت مؤثر تماس غیرفعال است"}</div>
        </div>
        <div className="d-flex flex-wrap gap-3 align-items-center mt-4">
          <AccessibleSwitch label={supporter ? "آماده دریافت تماس آنلاین" : "آماده دریافت تماس"} checked={availability.isAvailable}
            disabled={disabled || denied.online || !canSubscribe || !subscribed} onChange={change} />
          {supporter && canUpdate && <Button color={phone ? "danger" : "primary"} outline disabled={disabled || denied.phone}
            onClick={() => change(!phone, true)}>
            {phone ? "توقف دریافت تلفنی" : "دریافت تماس روی موبایل"}
          </Button>}
        </div>
        {schoolId && canUpdate && availability.actorType && !readError && <div className="mt-3 border-top pt-3">
          {ending ? <Alert color="warning" className="mb-0">
            <p>تماس ورودی شماره {ending.callId} از ساعت {new Date(ending.startedAt).toLocaleTimeString("fa-IR")} شروع شده است. فقط اگر مکالمه تمام شده، پایان آن را تأیید کنید. این کار تلفن را قطع نمی‌کند.</p>
            <Button color="danger" disabled={disabled} onClick={() => finishCall(ending)}>تأیید پایان تماس</Button>
            <Button color="link" disabled={saving} onClick={() => setEnding(null)}>انصراف</Button>
          </Alert> : <>
            <Button color="danger" outline disabled={disabled} onClick={() => finishCall()}>اعلام پایان تماس</Button>
            <p className="small text-muted mt-2 mb-0">اگر تماس ورودی تمام شده ولی همچنان مشغول هستید، پایان آن را اعلام کنید. وضعیت اشغال حداکثر ۳۰ دقیقه از شروع هر تماس در دریافت تماس بعدی لحاظ می‌شود.</p>
          </>}
        </div>}
        {phone && <p className="mt-3 mb-0">تماس‌ها به موبایل ثبت‌شده شما منتقل می‌شوند. حتی بعد از بستن صفحه یا خروج از سامانه، تا زمانی که این حالت را خاموش کنید یا دریافت آنلاین را فعال کنید، تماس دریافت می‌کنید. ثبت فرم لازم نیست.</p>}
        {readError && <Alert color="danger" className="mt-3">{readError} {!denied.all && <Button color="link" onClick={read}>تلاش مجدد</Button>}</Alert>}
      </div></Col></Row>
      {hasPermission("incoming-calls.result.update") && <Link className="btn btn-outline-primary mt-4" to={`/incoming-calls/my-submissions${schoolId ? `?schoolId=${schoolId}` : ""}`}>{submissionScope(user).title}</Link>}
      {!schoolId && <Alert color="info" className="mt-4 mb-0">ابتدا مجموعه را انتخاب کنید.</Alert>}
      {schoolId && !loading && !readError && !phone && !subscribed && <Alert color="warning" className="mt-4 mb-0">{availability.isAvailable && "وضعیت ذخیره‌شده فعال است، اما "}اتصال زنده برقرار نیست. تا برقراری اتصال، دریافت آنلاین تماس ممکن نیست.</Alert>}
      {!loading && !phone && !canSubscribe && <Alert color="danger" className="mt-4 mb-0">دسترسی اتصال زنده تماس ورودی برای حساب شما فعال نیست.</Alert>}
    </CardBody></Card></Col></Row>
  </div></div>
}

export default IncomingSupporterPanel
