import { useOtpTimer } from "./useOtpTimer"
import React, { useCallback, useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import { Alert, Button, Card, CardBody, Col, Container, Form, FormFeedback, Input, Label, Row, Spinner } from "reactstrap"
import withRouter from "../../components/Common/withRouter"
import profile from "../../assets/images/profile-img.png"
import logo from "../../assets/images/logo.svg"
import { getLoginCaptcha, requestPasswordReset, resetPassword } from "../../services/authService.jsx"
import { clearAuthData } from "../../helpers/authStorage.jsx"
import { authSecurityError, captchaAnswerValue } from "./authSecurityUtils.js"

const GENERAL_MESSAGE = "در صورت وجود حساب، کد بازیابی برای شماره موبایل ثبت‌شده ارسال شد"
const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

const ForgetPasswordPage = ({ router }) => {
  document.title = "بازیابی رمز عبور | آیسوق"
  const resetRequired = router.location.state?.reason === "PASSWORD_RESET_REQUIRED"
  const [step, setStep] = useState(1)
  const [identifier, setIdentifier] = useState(() => resetRequired ? String(router.location.state?.identifier || "") : "")
  const [resetToken, setResetToken] = useState(null)
  const [code, setCode] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState("")
  const { expiresLeft, resendLeft, startTimers, expired } = useOtpTimer()
  const [captcha, setCaptcha] = useState({ enabled: true })
  const [captchaAnswer, setCaptchaAnswer] = useState("")
  const [captchaLoading, setCaptchaLoading] = useState(true)
  const [captchaExpiresLeft, setCaptchaExpiresLeft] = useState(0)
  const captchaInFlight = useRef(false)
  const [securityDelay, setSecurityDelay] = useState({ code: "", seconds: 0, blockedUntil: null })
  const actionLockRef = useRef(false)

  const applySecurityDelay = useCallback((error) => {
    const security = authSecurityError(error)
    if (security.status !== 429 || !["AUTH_IP_BLOCKED", "AUTH_RATE_LIMITED"].includes(security.code)) return false
    const seconds = security.retryAfter || 60
    setSecurityDelay({ code: security.code, seconds, deadline: Date.now() + seconds * 1000, blockedUntil: security.blockedUntil })
    setCaptcha({ enabled: true })
    setCaptchaAnswer("")
    setCaptchaExpiresLeft(0)
    setErrors({})
    return true
  }, [])

  const fetchCaptcha = useCallback(async (showError = false) => {
    if (captchaInFlight.current) return
    captchaInFlight.current = true
    setCaptchaLoading(true)
    try {
      const result = await getLoginCaptcha()
      const next = result?.captchaToken ? { ...result, enabled: true } : { enabled: true }
      setCaptcha(next)
      setCaptchaAnswer("")
      setCaptchaExpiresLeft(next.enabled ? next.expiresIn ?? 120 : 0)
    } catch (error) {
      const delayed = applySecurityDelay(error)
      setCaptcha({ enabled: true })
      setCaptchaAnswer(""); setCaptchaExpiresLeft(0)
      if (showError && !delayed) setErrors({ form: "دریافت کپچا ناموفق بود. لطفا دوباره تلاش کنید." })
    } finally {
      captchaInFlight.current = false
      setCaptchaLoading(false)
    }
  }, [applySecurityDelay])

  useEffect(() => { fetchCaptcha() }, [fetchCaptcha])
  useEffect(() => {
    if (securityDelay.seconds <= 0) return undefined
    const timer = setTimeout(() => setSecurityDelay((current) => ({ ...current, seconds: Math.max(0, Math.ceil((current.deadline - Date.now()) / 1000)) })), 1000)
    return () => clearTimeout(timer)
  }, [securityDelay.seconds])
  useEffect(() => {
    if (securityDelay.code && securityDelay.seconds === 0) {
      setSecurityDelay({ code: "", seconds: 0, blockedUntil: null })
      fetchCaptcha()
    }
  }, [securityDelay.code, securityDelay.seconds, fetchCaptcha])
  useEffect(() => {
    if (captcha.captchaToken && captchaExpiresLeft === 0 && !captchaLoading && securityDelay.seconds === 0) fetchCaptcha()
  }, [captcha.captchaToken, captchaExpiresLeft, captchaLoading, fetchCaptcha, securityDelay.seconds])
  useEffect(() => {
    if (step === 2 && expiresLeft === 0) {
      setResetToken(null)
      setCode("")
      setNewPassword("")
      setConfirmPassword("")
      setCaptchaAnswer("")
      setMessage("")
    }
  }, [step, expiresLeft])
  useEffect(() => {
    if (!captcha.enabled || captchaExpiresLeft <= 0) return undefined
    const timer = setTimeout(() => setCaptchaExpiresLeft((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [captcha.enabled, captchaExpiresLeft])

  const sendCode = async (event) => {
    event?.preventDefault()
    if (loading || (step === 2 && resendLeft > 0)) return
    const nextErrors = {}
    if (!identifier.trim()) nextErrors.identifier = "نام کاربری یا شماره موبایل را وارد کنید"
    if (!captcha.captchaToken || captchaExpiresLeft <= 0) nextErrors.captchaAnswer = "کپچا منقضی یا دریافت نشده است"
    else if (!/^\d{6}$/.test(captchaAnswer)) nextErrors.captchaAnswer = "پاسخ کپچا باید دقیقاً ۶ رقم باشد"
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return }
    if (actionLockRef.current || securityDelay.seconds > 0 || captchaLoading) return
    actionLockRef.current = true
    setLoading(true)
    setErrors({})
    try {
      const result = await requestPasswordReset(identifier.trim(), { captchaToken: captcha.captchaToken, captchaAnswer: captchaAnswerValue(captchaAnswer) })
      setResetToken(result?.resetToken ?? null)
      startTimers(result || {})
      setNewPassword("")
      setConfirmPassword("")
      setCode("")
      setMessage(result?.message || GENERAL_MESSAGE)
      setStep(2)
      await fetchCaptcha()
    } catch (error) {
      const delayed = applySecurityDelay(error)
      if (!delayed) setErrors({ form: "ارسال درخواست ممکن نشد. اتصال خود را بررسی و دوباره تلاش کنید." })
      if (!delayed && captcha.enabled) await fetchCaptcha()
    } finally { setLoading(false); actionLockRef.current = false }
  }

  const submitReset = async (event) => {
    event.preventDefault()
    if (loading || expired()) return
    const nextErrors = {}
    if (!/^\d{6}$/.test(code)) nextErrors.code = "کد بازیابی باید شش رقم باشد"
    if (newPassword.length < 10) nextErrors.newPassword = "رمز جدید باید حداقل ۱۰ کاراکتر باشد"
    if (newPassword !== confirmPassword) nextErrors.confirmPassword = "تکرار رمز عبور مطابقت ندارد"
    if (!resetToken) nextErrors.form = "برای ادامه، کد بازیابی جدید درخواست کنید"
    if (!captcha.captchaToken || captchaExpiresLeft <= 0 || !/^\d{6}$/.test(captchaAnswer)) nextErrors.captchaAnswer = "پاسخ کپچای جدید باید دقیقاً ۶ رقم باشد"
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return }
    if (actionLockRef.current || securityDelay.seconds > 0 || captchaLoading) return
    actionLockRef.current = true
    setLoading(true)
    setErrors({})
    try {
      await resetPassword({ resetToken, code, newPassword, captchaToken: captcha.captchaToken, captchaAnswer: captchaAnswerValue(captchaAnswer) })
      setResetToken(null); setCode(""); setNewPassword(""); setConfirmPassword("")
      setCaptcha({ enabled: true }); setCaptchaAnswer(""); setCaptchaExpiresLeft(0)
      clearAuthData()
      router.navigate("/login", { replace: true, state: { message: "رمز عبور با موفقیت تغییر کرد؛ با رمز جدید وارد شوید" } })
    } catch (error) {
      const delayed = applySecurityDelay(error)
      if (delayed) {
        // پیام امن و شمارش معکوس در بالای فرم نمایش داده می‌شود.
      } else if (error?.response?.status === 401) {
        setErrors({ form: "کد بازیابی اشتباه، منقضی یا قبلاً استفاده شده است. کد جدید درخواست کنید." })
        setCode("")
      } else setErrors({ form: "تغییر رمز انجام نشد. اتصال خود را بررسی و دوباره تلاش کنید." })
      if (!delayed) await fetchCaptcha()
    } finally { setLoading(false); actionLockRef.current = false }
  }

  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword
  const passwordTooShort = newPassword.length > 0 && newPassword.length < 10
  // دکمه پس از تکمیل فیلدها فعال می‌شود؛ اعتبار جزئیات هنگام submit با پیام واضح بررسی می‌شود.
  const resetDisabled = expiresLeft <= 0 || loading || securityDelay.seconds > 0 || captchaLoading || !captcha.captchaToken || !captchaAnswer || !resetToken || !code || !newPassword || !confirmPassword
  return (
    <div className="account-pages my-5 pt-sm-5"><Container><Row className="justify-content-center"><Col md={8} lg={6} xl={5}>
      <Card className="overflow-hidden"><div className="bg-primary-subtle"><Row><Col xs={7}><div className="text-primary p-4"><h5 className="text-primary">بازیابی رمز عبور</h5><p>{step === 1 ? "شناسه حساب خود را وارد کنید" : "کد بازیابی و رمز جدید را وارد کنید"}</p></div></Col><Col xs={5} className="align-self-end"><img src={profile} alt="" className="img-fluid" /></Col></Row></div>
        <CardBody className="pt-0"><div className="avatar-md profile-user-wid mb-4 mx-auto"><span className="avatar-title rounded-circle bg-light"><img src={logo} alt="آیسوق" height="34" /></span></div>
          {message && <Alert color="info">{message}</Alert>}{errors.form && <Alert color="danger">{errors.form}</Alert>}
          {resetRequired && step === 1 && <Alert color="warning">{router.location.state?.message || "به‌دلیل بروزرسانی امنیتی، تعیین رمز عبور جدید از مسیر فراموشی رمز الزامی است"}. برای ادامه کپچای جدید را وارد کنید.</Alert>}
          {securityDelay.seconds > 0 && <Alert color={securityDelay.code === "AUTH_IP_BLOCKED" ? "danger" : "warning"}>{securityDelay.code === "AUTH_IP_BLOCKED" ? `دسترسی این شبکه موقتاً مسدود شده است${securityDelay.blockedUntil ? ` تا ${new Date(securityDelay.blockedUntil).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" })}` : ""}.` : "تعداد درخواست‌ها بیش از حد مجاز است."} تلاش مجدد تا <strong dir="ltr">{formatTime(securityDelay.seconds)}</strong></Alert>}
          {step === 1 ? <Form onSubmit={sendCode}>
            <div className="mb-3"><Label>نام کاربری یا شماره موبایل</Label><Input aria-label="نام کاربری یا شماره موبایل" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} invalid={!!errors.identifier} disabled={loading || securityDelay.code === "AUTH_IP_BLOCKED" && securityDelay.seconds > 0} /><FormFeedback>{errors.identifier}</FormFeedback></div>
            {captcha.enabled && <div className="mb-3"><Label>کپچا</Label><div className="input-group"><span className="input-group-text bg-white p-1">{captcha.imageDataUrl ? <img src={captcha.imageDataUrl} alt="تصویر کپچای فراموشی رمز" height="42" /> : <span className="text-muted px-2">در حال دریافت…</span>}</span><Input aria-label="پاسخ کپچا" inputMode="numeric" maxLength={6} dir="ltr" value={captchaAnswer} onChange={(e) => setCaptchaAnswer(captchaAnswerValue(e.target.value))} invalid={!!errors.captchaAnswer} disabled={captchaLoading || captchaExpiresLeft <= 0 || securityDelay.seconds > 0} /><Button type="button" color="light" onClick={() => fetchCaptcha(true)} disabled={loading || captchaLoading || securityDelay.seconds > 0}><i className="bx bx-reset" /></Button></div>{errors.captchaAnswer && <div className="invalid-feedback d-block">{errors.captchaAnswer}</div>}<small className={captchaExpiresLeft > 0 ? "text-muted" : "text-danger"}>{captchaExpiresLeft > 0 ? `اعتبار کپچا: ${formatTime(captchaExpiresLeft)}` : "کپچا منقضی شده است؛ سؤال جدید بگیرید."}</small></div>}
            <div className="d-grid"><Button color="primary" type="submit" disabled={loading || securityDelay.seconds > 0 || captchaLoading || !identifier.trim() || !captcha.captchaToken || !/^\d{6}$/.test(captchaAnswer)}>{loading ? <><Spinner size="sm" className="me-2" />در حال ارسال...</> : "ارسال کد بازیابی"}</Button></div>
          </Form> : <Form onSubmit={submitReset}>
            <div className="d-flex justify-content-between mb-3"><span className={expiresLeft ? "text-muted" : "text-danger"}>{expiresLeft ? `اعتبار کد: ${formatTime(expiresLeft)}` : "اعتبار کد پایان یافته است"}</span><Button type="button" color="link" className="p-0" onClick={sendCode} disabled={loading || captchaLoading || securityDelay.seconds > 0 || resendLeft > 0}>{resendLeft > 0 ? `ارسال مجدد (${formatTime(resendLeft)})` : "ارسال مجدد کد"}</Button></div>
            <div className="mb-3"><Label>کد بازیابی شش‌رقمی</Label><Input aria-label="کد بازیابی شش‌رقمی" autoComplete="one-time-code" inputMode="numeric" dir="ltr" maxLength={6} disabled={!resetToken || expiresLeft <= 0 || loading} value={code} onChange={(e) => setCode(captchaAnswerValue(e.target.value))} invalid={!!errors.code} /><FormFeedback>{errors.code}</FormFeedback></div>
            <div className="mb-3"><Label>رمز عبور جدید</Label><Input aria-label="رمز عبور جدید" type="password" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" disabled={!resetToken || expiresLeft <= 0 || loading} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} invalid={passwordTooShort || !!errors.newPassword} /><FormFeedback>{errors.newPassword || "رمز جدید باید حداقل ۱۰ کاراکتر باشد"}</FormFeedback>{!passwordTooShort && !errors.newPassword && <small className="text-muted">حداقل ۱۰ کاراکتر</small>}</div>
            <div className="mb-3"><Label>تکرار رمز عبور جدید</Label><Input aria-label="تکرار رمز عبور جدید" type="password" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" disabled={!resetToken || expiresLeft <= 0 || loading} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} invalid={mismatch || !!errors.confirmPassword} /><FormFeedback>{errors.confirmPassword || "تکرار رمز عبور مطابقت ندارد"}</FormFeedback></div>
            <div className="mb-3"><Label>کپچای بازیابی رمز</Label><div className="input-group"><span className="input-group-text bg-white p-1">{captcha.imageDataUrl ? <img src={captcha.imageDataUrl} alt="تصویر کپچای بازیابی رمز" height="42" /> : <span className="text-muted px-2">در حال دریافت…</span>}</span><Input aria-label="پاسخ کپچای بازیابی" inputMode="numeric" maxLength={6} dir="ltr" value={captchaAnswer} onChange={(e) => setCaptchaAnswer(captchaAnswerValue(e.target.value))} invalid={!!errors.captchaAnswer} disabled={captchaLoading || captchaExpiresLeft <= 0 || securityDelay.seconds > 0} /><Button type="button" color="light" onClick={() => fetchCaptcha(true)} disabled={loading || captchaLoading || securityDelay.seconds > 0}><i className="bx bx-reset" /></Button></div>{errors.captchaAnswer && <div className="invalid-feedback d-block">{errors.captchaAnswer}</div>}<small className={captchaExpiresLeft > 0 ? "text-muted" : "text-danger"}>{captchaExpiresLeft > 0 ? `اعتبار کپچا: ${formatTime(captchaExpiresLeft)}` : "کپچا منقضی شده است."}</small></div>
            <div className="d-grid"><Button color="primary" type="submit" disabled={resetDisabled}>{loading ? <Spinner size="sm" /> : "ثبت رمز جدید"}</Button></div>
          </Form>}
        </CardBody></Card><div className="mt-4 text-center"><Link to="/login">بازگشت به ورود</Link></div>
    </Col></Row></Container></div>
  )
}

ForgetPasswordPage.propTypes = { router: PropTypes.object.isRequired }
export default withRouter(ForgetPasswordPage)
