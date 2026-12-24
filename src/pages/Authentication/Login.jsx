import React, { useState, useCallback, useEffect, useRef } from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import withRouter from "../../components/Common/withRouter"
import * as Yup from "yup"
import { useFormik } from "formik"
import { useAuth } from "../../context/AuthContext"
import {
  Row,
  Col,
  CardBody,
  Card,
  Alert,
  Container,
  Form,
  Input,
  FormFeedback,
  Label,
} from "reactstrap"

import profile from "../../assets/images/profile-img.png"
import logo from "../../assets/images/logo.svg"
import lightlogo from "../../assets/images/logo-light.svg"

import {
  getLoginCaptcha,
  login as loginApi,
  verifyOtp as verifyOtpApi,
} from "../../services/authService.jsx"
import { setAuthData } from "../../helpers/authStorage.jsx"
import { asciiDigits, authSecurityError, captchaAnswerValue, isPasswordResetRequired } from "./authSecurityUtils.js"

const blockedUntilText = (value) => value
  ? new Date(value).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" })
  : null

const Login = (props) => {
  document.title = "سیستم ورود به آیسوق"

  const { setUser, setPermissions } = useAuth()

  // step 1 = فرم نام کاربری/رمز عبور، step 2 = فرم OTP
  const [step, setStep] = useState(1)
  const [otpState, setOtpState] = useState(null) // { otpToken, maskedPhone }
  const [rememberMe, setRememberMe] = useState(false)
  const [otpCode, setOtpCode] = useState("")
  const [serverErrors, setServerErrors] = useState([])
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [captcha, setCaptcha] = useState({ enabled: true })
  const [captchaAnswer, setCaptchaAnswer] = useState("")
  const [captchaLoading, setCaptchaLoading] = useState(true)
  const [captchaExpiresLeft, setCaptchaExpiresLeft] = useState(0)
  const [captchaTouched, setCaptchaTouched] = useState(false)
  const captchaInFlight = useRef(false)
  const [securityDelay, setSecurityDelay] = useState({ code: "", seconds: 0, blockedUntil: null })

  // تایمر انقضای OTP
  const [expiresLeft, setExpiresLeft] = useState(0)
  // تایمر ارسال مجدد
  const [resendLeft, setResendLeft] = useState(0)

  const expTimerRef = useRef(null)
  const resendTimerRef = useRef(null)
  const captchaTimerRef = useRef(null)
  const submitLockRef = useRef(false)

  const applySecurityDelay = useCallback((error) => {
    const security = authSecurityError(error)
    if (security.status !== 429 || !["AUTH_IP_BLOCKED", "AUTH_RATE_LIMITED"].includes(security.code)) return false
    const seconds = security.retryAfter || 60
    setSecurityDelay({ code: security.code, seconds, deadline: Date.now() + seconds * 1000, blockedUntil: security.blockedUntil })
    setCaptcha({ enabled: true })
    setCaptchaAnswer("")
    setCaptchaExpiresLeft(0)
    setServerErrors([])
    return true
  }, [])

  useEffect(() => {
    if (expiresLeft > 0) {
      expTimerRef.current = setTimeout(() => setExpiresLeft((t) => t - 1), 1000)
    }
    return () => clearTimeout(expTimerRef.current)
  }, [expiresLeft])

  useEffect(() => {
    if (resendLeft > 0) {
      resendTimerRef.current = setTimeout(() => setResendLeft((t) => t - 1), 1000)
    }
    return () => clearTimeout(resendTimerRef.current)
  }, [resendLeft])

  useEffect(() => {
    if (captcha.enabled && captchaExpiresLeft > 0) {
      captchaTimerRef.current = setTimeout(
        () => setCaptchaExpiresLeft((t) => t - 1),
        1000
      )
    }
    return () => clearTimeout(captchaTimerRef.current)
  }, [captcha.enabled, captchaExpiresLeft])

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${String(s).padStart(2, "0")}`
  }

  const startTimers = ({ expiresIn, resendAfter }) => {
    setExpiresLeft(expiresIn ?? 120)
    setResendLeft(resendAfter ?? 60)
  }

  const extractErrors = (err) => {
    const data = err?.response?.data?.data ?? err?.response?.data
    const status = err?.response?.status
    const messages = Array.isArray(data?.message)
      ? data.message
      : data?.message
        ? [data.message]
        : []
    const hasCaptchaError = messages.some((msg) =>
      String(msg).toLowerCase().includes("captcha")
    )

    if (status === 400 && hasCaptchaError) {
      return ["پاسخ کپچا صحیح نیست یا منقضی شده است. لطفا دوباره تلاش کنید."]
    }

    if (status === 401) return ["نام کاربری یا رمز عبور اشتباه است. در صورت نیاز از گزینه فراموشی رمز استفاده کنید."]
    if (status >= 500) return ["خطای داخلی سرویس رخ داد. لطفا کمی بعد دوباره تلاش کنید."]

    if (messages.length > 0) return messages
    return ["خطای ناشناخته. لطفا دوباره تلاش کنید."]
  }

  const fetchCaptcha = useCallback(async ({ showError = false } = {}) => {
    if (captchaInFlight.current) return
    captchaInFlight.current = true
    setCaptchaLoading(true)
    try {
      const data = await getLoginCaptcha()
      const nextCaptcha = data?.captchaToken ? { ...data, enabled: true } : { enabled: true }
      setCaptcha(nextCaptcha)
      setCaptchaAnswer("")
      setCaptchaTouched(false)
      setCaptchaExpiresLeft(nextCaptcha.enabled ? nextCaptcha.expiresIn ?? 120 : 0)
      return nextCaptcha
    } catch (err) {
      const delayed = applySecurityDelay(err)
      if (showError && !delayed) {
        setServerErrors(["دریافت کپچا ناموفق بود. لطفا دوباره تلاش کنید."])
      }
      setCaptcha({ enabled: true })
      setCaptchaAnswer("")
      setCaptchaExpiresLeft(0)
      return { enabled: true }
    } finally {
      captchaInFlight.current = false
      setCaptchaLoading(false)
    }
  }, [applySecurityDelay])

  useEffect(() => {
    fetchCaptcha()
  }, [fetchCaptcha])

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

  const refreshCaptcha = async () => {
    setServerErrors([])
    await fetchCaptcha({ showError: true })
  }

  const buildCaptchaPayload = async () => {
    if (captchaLoading) {
      setServerErrors(["در حال دریافت کپچا هستیم. لطفا چند لحظه صبر کنید."])
      return false
    }

    if (!captcha.captchaToken) {
      setServerErrors(["دریافت کپچا کامل نشده است. سؤال جدید دریافت کنید."])
      return false
    }

    if (captchaExpiresLeft <= 0) {
      await fetchCaptcha({ showError: true })
      setServerErrors(["کپچا منقضی شده است. لطفا پاسخ سؤال جدید را وارد کنید."])
      return false
    }

    if (!/^\d{6}$/.test(captchaAnswer)) {
      setCaptchaTouched(true)
      setServerErrors(["پاسخ کپچا باید دقیقاً ۶ رقم باشد."])
      return false
    }

    return {
      captchaToken: captcha.captchaToken,
      captchaAnswer: captchaAnswer.trim(),
    }
  }

  // ── مرحله ۱: ارسال نام کاربری + رمز عبور ────────────────
  const validation = useFormik({
    enableReinitialize: false,
    initialValues: {
      identifier: "",
      password: "",
    },
    validationSchema: Yup.object({
      identifier: Yup.string().required("لطفا نام کاربری یا شماره موبایل را وارد کنید"),
      password: Yup.string().required("لطفا رمز عبور خود را وارد کنید"),
    }),
    onSubmit: async (values) => {
      if (submitLockRef.current || securityDelay.seconds > 0 || captchaLoading) return
      submitLockRef.current = true
      setServerErrors([])
      const captchaPayload = await buildCaptchaPayload()
      if (captchaPayload === false) {
        submitLockRef.current = false
        return
      }

      setLoading(true)
      try {
        const data = await loginApi(
          values.identifier.trim(),
          values.password,
          rememberMe,
          captchaPayload
        )

        if (!data.otpRequired) {
          // OTP غیرفعال است — ورود مستقیم با JWT
          setAuthData({ accessToken: data.accessToken, user: data.user, rememberMe })
          const perms = Array.isArray(data.user?.effectivePermissions)
            ? data.user.effectivePermissions.filter((x) => typeof x === "string" && x.length > 0)
            : Array.isArray(data.user?.permissions)
              ? data.user.permissions.map((p) => (typeof p === "string" ? p : p?.name)).filter(Boolean)
              : []
          setUser(data.user ?? null)
          setPermissions(perms)
          props.router.navigate("/dashboard")
          return
        }

        // OTP فعال است — رفتن به مرحله دوم
        setOtpState(data)
        setOtpCode("")
        startTimers({ expiresIn: data.expiresIn, resendAfter: data.resendAfter })
        setStep(2)
        await fetchCaptcha({ showError: true })
      } catch (err) {
        if (isPasswordResetRequired(err)) {
          const resetError = authSecurityError(err)
          props.router.navigate("/forgot-password", {
            state: {
              reason: "PASSWORD_RESET_REQUIRED",
              identifier: values.identifier.trim(),
              message: resetError.message,
            },
          })
          return
        }
        const delayed = applySecurityDelay(err)
        if (!delayed) setServerErrors(extractErrors(err))
        if (!delayed && captcha.enabled) {
          await fetchCaptcha()
        }
      } finally {
        setLoading(false)
        submitLockRef.current = false
      }
    },
  })

  // ── مرحله ۲: ارسال کد OTP ────────────────────────────────
  const handleOtpSubmit = async (e) => {
    e.preventDefault()
    if (submitLockRef.current || securityDelay.seconds > 0 || captchaLoading) return
    if (!/^\d{6}$/.test(otpCode)) {
      setServerErrors(["کد تأیید باید دقیقاً ۶ رقم باشد"])
      return
    }
    setServerErrors([])
    submitLockRef.current = true
    const captchaPayload = await buildCaptchaPayload()
    if (captchaPayload === false) {
      submitLockRef.current = false
      return
    }
    setLoading(true)
    try {
      const result = await verifyOtpApi(otpState.otpToken, otpCode.trim(), rememberMe, captchaPayload)
      const perms = Array.isArray(result?.user?.effectivePermissions)
        ? result.user.effectivePermissions.filter((x) => typeof x === "string" && x.length > 0)
        : Array.isArray(result?.user?.permissions)
          ? result.user.permissions.map((p) => (typeof p === "string" ? p : p?.name)).filter(Boolean)
          : []
      setUser(result?.user ?? null)
      setPermissions(perms)
      props.router.navigate("/dashboard")
    } catch (err) {
      const delayed = applySecurityDelay(err)
      if (!delayed) setServerErrors(extractErrors(err))
      if (!delayed) await fetchCaptcha()
    } finally {
      setLoading(false)
      submitLockRef.current = false
    }
  }

  // ارسال مجدد کد
  const handleResend = async () => {
    if (loading || resendLeft > 0 || securityDelay.seconds > 0) return
    if (captcha.enabled) {
      setServerErrors([
        "برای ارسال مجدد کد، به مرحله قبل برگردید و ورود را دوباره با کپچای جدید انجام دهید.",
      ])
      return
    }

    setServerErrors([])
    setLoading(true)
    try {
      const data = await loginApi(
        validation.values.identifier,
        validation.values.password,
        rememberMe
      )
      setOtpState(data)
      setOtpCode("")
      startTimers({ expiresIn: data.expiresIn, resendAfter: data.resendAfter })
    } catch (err) {
      setServerErrors(extractErrors(err))
    } finally {
      setLoading(false)
    }
  }

  const goBack = () => {
    setStep(1)
    setOtpState(null)
    setOtpCode("")
    setServerErrors([])
  }

  const LogoBlock = () => (
    <div className="auth-logo">
      <Link to="/" className="auth-logo-light">
        <div className="avatar-md profile-user-wid mb-4">
          <span className="avatar-title rounded-circle bg-light">
            <img src={lightlogo} alt="" className="rounded-circle" height="34" />
          </span>
        </div>
      </Link>
      <Link to="/" className="auth-logo-dark">
        <div className="avatar-md profile-user-wid mb-4">
          <span className="avatar-title rounded-circle bg-light">
            <img src={logo} alt="" className="rounded-circle" height="34" />
          </span>
        </div>
      </Link>
    </div>
  )

  return (
    <React.Fragment>
      <div className="home-btn d-none d-sm-block">
        <Link to="/" className="text-dark">
          <i className="bx bx-home h2" />
        </Link>
      </div>
      <div className="account-pages my-5 pt-sm-5">
        <Container>
          <Row className="justify-content-center">
            <Col md={8} lg={6} xl={5}>
              <Card className="overflow-hidden">
                <div className="bg-primary-subtle">
                  <Row>
                    <Col xs={7}>
                      <div className="text-primary p-4">
                        <h5 className="text-primary">خوش آمدید !</h5>
                        <p>
                          {step === 1
                            ? "برای ادامه به آیسوق وارد شوید"
                            : "کد تأیید را وارد کنید"}
                        </p>
                      </div>
                    </Col>
                    <Col className="col-5 align-self-end">
                      <img src={profile} alt="" className="img-fluid" />
                    </Col>
                  </Row>
                </div>

                <CardBody className="pt-0">
                  <LogoBlock />
                  <div className="p-2">
                    {/* نمایش خطاها */}
                    {serverErrors.length > 0 && (
                      <Alert color="danger">
                        <ul className="mb-0 ps-3">
                          {serverErrors.map((msg, idx) => (
                            <li key={idx}>{msg}</li>
                          ))}
                        </ul>
                      </Alert>
                    )}
                    {securityDelay.seconds > 0 && (
                      <Alert color={securityDelay.code === "AUTH_IP_BLOCKED" ? "danger" : "warning"}>
                        {securityDelay.code === "AUTH_IP_BLOCKED"
                          ? `دسترسی این شبکه موقتاً مسدود شده است${blockedUntilText(securityDelay.blockedUntil) ? ` تا ${blockedUntilText(securityDelay.blockedUntil)}` : ""}.`
                          : "تعداد درخواست‌ها بیش از حد مجاز است."}{" "}
                        تلاش مجدد تا <strong dir="ltr">{formatTime(securityDelay.seconds)}</strong>
                      </Alert>
                    )}
                    {props.router.location.state?.message && (
                      <Alert color="success">{props.router.location.state.message}</Alert>
                    )}

                    {/* ── مرحله ۱: فرم ورود ── */}
                    {step === 1 && (
                      <Form
                        className="form-horizontal"
                        onSubmit={(e) => {
                          e.preventDefault()
                          validation.handleSubmit()
                        }}
                      >
                        <div className="mb-3">
                          <Label className="form-label">نام کاربری یا شماره موبایل</Label>
                          <Input
                            name="identifier"
                            className="form-control"
                            placeholder="09xxxxxxxxx یا نام کاربری"
                            type="text"
                            onChange={validation.handleChange}
                            onBlur={validation.handleBlur}
                            value={validation.values.identifier}
                            invalid={
                              validation.touched.identifier && !!validation.errors.identifier
                            }
                          />
                          {validation.touched.identifier && validation.errors.identifier && (
                            <FormFeedback type="invalid">
                              {validation.errors.identifier}
                            </FormFeedback>
                          )}
                        </div>

                        <div className="mb-3">
                          <Label className="form-label">رمز عبور</Label>
                          <div className="input-group auth-pass-inputgroup">
                            <Input
                              name="password"
                              autoComplete="current-password"
                              autoCapitalize="none"
                              autoCorrect="off"
                              value={validation.values.password}
                              type={showPassword ? "text" : "password"}
                              placeholder="رمز عبور را وارد کنید"
                              onChange={validation.handleChange}
                              onBlur={validation.handleBlur}
                              invalid={
                                validation.touched.password && !!validation.errors.password
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-light auth-input-icon-btn"
                              onClick={() => setShowPassword((visible) => !visible)}
                              aria-label={
                                showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                              }
                              title={showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
                            >
                              <i className={`bx ${showPassword ? "bx-hide" : "bx-show"}`} />
                            </button>
                          </div>
                          {validation.touched.password && validation.errors.password && (
                            <FormFeedback type="invalid">
                              {validation.errors.password}
                            </FormFeedback>
                          )}
                        </div>

                        <div className="form-check mb-3">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            id="rememberMe"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                          />
                          <label className="form-check-label" htmlFor="rememberMe">
                            مرا به خاطر بسپار
                          </label>
                        </div>

                        <div className="mb-3 text-end">
                          <Link to="/forgot-password" className="text-muted">
                            رمز عبور را فراموش کرده‌اید؟
                          </Link>
                        </div>

                        {captcha.enabled && (
                          <div className="mb-3">
                            <Label className="form-label">کپچا</Label>
                            <div className="d-flex align-items-start gap-2">
                              <div className="flex-grow-1">
                                <div className="input-group auth-captcha-inputgroup">
                                  <span className="input-group-text bg-white p-1">
                                    {captcha.imageDataUrl
                                      ? <img src={captcha.imageDataUrl} alt="تصویر کپچای ورود" height="42" />
                                      : <span className="text-muted px-2">در حال دریافت…</span>}
                                  </span>
                                  <Input
                                    name="captchaAnswer"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    className="form-control"
                                    placeholder="پاسخ"
                                    value={captchaAnswer}
                                    onBlur={() => setCaptchaTouched(true)}
                                    onChange={(e) =>
                                      setCaptchaAnswer(captchaAnswerValue(e.target.value))
                                    }
                                    invalid={captchaTouched && !/^\d{6}$/.test(captchaAnswer)}
                                    disabled={captchaLoading || captchaExpiresLeft <= 0 || securityDelay.seconds > 0}
                                    dir="ltr"
                                  />
                                  <button
                                    type="button"
                                    className="btn btn-light auth-input-icon-btn"
                                    onClick={refreshCaptcha}
                                    disabled={loading || captchaLoading || securityDelay.seconds > 0}
                                    aria-label="دریافت کپچای جدید"
                                    title="دریافت کپچای جدید"
                                  >
                                    {captchaLoading ? (
                                      <span
                                        className="spinner-border spinner-border-sm"
                                        role="status"
                                      />
                                    ) : (
                                      <i className="bx bx-reset" />
                                    )}
                                  </button>
                                </div>
                                {captchaTouched && !/^\d{6}$/.test(captchaAnswer) && (
                                  <div className="invalid-feedback d-block">
                                    پاسخ کپچا باید دقیقاً ۶ رقم باشد
                                  </div>
                                )}
                                <small
                                  className={
                                    captchaExpiresLeft > 0 ? "text-muted" : "text-danger"
                                  }
                                >
                                  {captchaExpiresLeft > 0
                                    ? `اعتبار کپچا: ${formatTime(captchaExpiresLeft)}`
                                    : "کپچا منقضی شده است. کپچای جدید بگیرید."}
                                </small>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="mt-3 d-grid">
                          <button
                            className="btn btn-primary btn-block"
                            type="submit"
                            disabled={loading || securityDelay.seconds > 0 || captchaLoading || !captcha.captchaToken || !/^\d{6}$/.test(captchaAnswer) || !validation.values.identifier.trim() || !validation.values.password}
                          >
                            {loading ? (
                              <>
                                <span
                                  className="spinner-border spinner-border-sm me-2"
                                  role="status"
                                />
                                در حال ارسال...
                              </>
                            ) : (
                              "ورود"
                            )}
                          </button>
                        </div>
                      </Form>
                    )}

                    {/* ── مرحله ۲: فرم OTP ── */}
                    {step === 2 && otpState && (
                      <Form onSubmit={handleOtpSubmit}>
                        <div className="text-center mb-4">
                          <div className="avatar-sm mx-auto mb-3">
                            <span
                              className="avatar-title rounded-circle bg-primary-subtle text-primary"
                              style={{ fontSize: 24 }}
                            >
                              <i className="bx bx-mobile-alt" />
                            </span>
                          </div>
                          <p className="text-muted mb-1">
                            کد تأیید به شماره{" "}
                            <strong className="text-dark" dir="ltr">
                              {otpState.maskedPhone}
                            </strong>{" "}
                            ارسال شد
                          </p>
                          {expiresLeft > 0 ? (
                            <small className="text-muted">
                              کد تا{" "}
                              <span className="text-danger fw-bold" dir="ltr">
                                {formatTime(expiresLeft)}
                              </span>{" "}
                              دیگر معتبر است
                            </small>
                          ) : (
                            <small className="text-danger">کد منقضی شده است</small>
                          )}
                        </div>

                        <div className="mb-3">
                          <Label className="form-label">کد تأیید</Label>
                          <Input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={6}
                            placeholder="کد ۶ رقمی"
                            value={otpCode}
                            onChange={(e) =>
                              setOtpCode(asciiDigits(e.target.value).replace(/\D/g, "").slice(0, 6))
                            }
                            className="form-control text-center fs-4 letter-spacing-3"
                            dir="ltr"
                            autoFocus
                            disabled={securityDelay.seconds > 0}
                          />
                        </div>

                        <div className="mb-3">
                          <Label className="form-label">کپچای تأیید OTP</Label>
                          <div className="input-group auth-captcha-inputgroup">
                            <span className="input-group-text bg-white p-1">{captcha.imageDataUrl ? <img src={captcha.imageDataUrl} alt="تصویر کپچای تأیید کد" height="42" /> : <span className="text-muted px-2">در حال دریافت…</span>}</span>
                            <Input inputMode="numeric" maxLength={6} dir="ltr" value={captchaAnswer} onChange={(e) => setCaptchaAnswer(captchaAnswerValue(e.target.value))} disabled={captchaLoading || captchaExpiresLeft <= 0 || securityDelay.seconds > 0} placeholder="پاسخ ۶ رقمی" />
                            <button type="button" className="btn btn-light" onClick={refreshCaptcha} disabled={loading || captchaLoading || securityDelay.seconds > 0} aria-label="دریافت کپچای جدید"><i className="bx bx-reset" /></button>
                          </div>
                          <small className={captchaExpiresLeft > 0 ? "text-muted" : "text-danger"}>{captchaExpiresLeft > 0 ? `اعتبار کپچا: ${formatTime(captchaExpiresLeft)}` : "کپچا منقضی شده است."}</small>
                        </div>

                        <div className="mt-3 d-grid">
                          <button
                            className="btn btn-primary btn-block"
                            type="submit"
                            disabled={loading || securityDelay.seconds > 0 || captchaLoading || !/^\d{6}$/.test(otpCode) || !captcha.captchaToken || !/^\d{6}$/.test(captchaAnswer)}
                          >
                            {loading ? (
                              <>
                                <span
                                  className="spinner-border spinner-border-sm me-2"
                                  role="status"
                                />
                                در حال تأیید...
                              </>
                            ) : (
                              "تأیید و ورود"
                            )}
                          </button>
                        </div>

                        <div className="mt-3 d-flex justify-content-between align-items-center">
                          <button
                            type="button"
                            className="btn btn-link p-0 text-muted"
                            onClick={goBack}
                          >
                            <i className="bx bx-arrow-right me-1" />
                            بازگشت
                          </button>
                          {resendLeft > 0 ? (
                            <small className="text-muted" dir="ltr">
                              ارسال مجدد تا{" "}
                              <span className="fw-bold">{formatTime(resendLeft)}</span>
                            </small>
                          ) : captcha.enabled ? (
                            <button
                              type="button"
                              className="btn btn-link p-0"
                              onClick={goBack}
                              disabled={loading}
                            >
                              بازگشت برای دریافت کد جدید
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-link p-0"
                              onClick={handleResend}
                              disabled={loading}
                            >
                              ارسال مجدد کد
                            </button>
                          )}
                        </div>
                      </Form>
                    )}
                  </div>
                </CardBody>
              </Card>

              <div className="mt-5 text-center">
                <p>
                  © {new Date().getFullYear()} ساخته شده توسط{" "}
                  <i className="mdi mdi-heart text-danger" /> تیم آیسوق
                </p>
              </div>
            </Col>
          </Row>
        </Container>
      </div>
    </React.Fragment>
  )
}

export default withRouter(Login)

Login.propTypes = {
  router: PropTypes.object.isRequired,
}
