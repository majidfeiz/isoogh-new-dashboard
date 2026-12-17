import PropTypes from "prop-types"
import IncomingAnswerFields from "./IncomingAnswerFields.jsx"
import React, { useEffect, useMemo, useRef, useState } from "react"
import Select from "react-select"
import { Alert, Button, Col, FormGroup, Input, Label, Row, Spinner } from "reactstrap"
import { getIncomingStudents, getIncomingSupportForm, getIncomingSupportForms, incomingCallErrorMessage, submitIncomingSupportForm } from "../../services/incomingCallService.jsx"

const studentLabel = (student) => student.fullName || student.name || [student.firstName, student.lastName].filter(Boolean).join(" ") || student.username || student.code || `دانش‌آموز ${student.id}`
const errorCode = (error) => error?.response?.data?.code ?? error?.response?.data?.data?.code
const questionList = (form) => form?.questions || form?.form?.questions || []
const StudentOption = ({ student }) => <div className="py-1 text-body" style={{ opacity: 1 }}><div className="fw-bold">{studentLabel(student)}</div><div className="small text-muted d-flex flex-wrap gap-2"><span>کد ملی: {student.ssn || student.user?.ssn || "—"}</span><span>کد دانش‌آموز: {student.code || "—"}</span><span dir="ltr">شماره اصلی: {student.phone || student.user?.phone || "—"}</span></div>{student.contactPhones?.length > 0 && <div className="small mt-1"><span className="text-muted">دفترچه تلفن: </span><span dir="ltr">{student.contactPhones.join("، ")}</span></div>}</div>
const modalSelectStyles = {
  menuPortal: (base) => ({ ...base, zIndex: 2000 }),
  menu: (base) => ({ ...base, zIndex: 2000, backgroundColor: "#fff", opacity: 1 }),
  menuList: (base) => ({ ...base, backgroundColor: "#fff", opacity: 1 }),
  option: (base, state) => ({ ...base, backgroundColor: state.isFocused ? "#eef3ff" : state.isSelected ? "#dfe8ff" : "#fff", color: "#343a40", opacity: 1 }),
}

export default function IncomingSupportFormFlow(props) {
  const schoolId = props.call?.schoolId ?? props.schoolId
  return <CallForm key={schoolId + ":" + props.call?.callId} {...props} schoolId={schoolId} />
}

function CallForm({ call, profile, schoolId, onConflict, onSubmitted, blocked }) {
  const [selected, setStudent] = useState(null)
  const knownId = Number(call.studentId ?? call.caller?.studentId ?? profile?.studentId ?? profile?.student?.id)
  const locked = knownId > 0
  const student = !locked ? selected : Number(profile?.student?.id) === knownId
    ? profile.student : { id: knownId, name: call.caller?.name }
  const [success, setSuccess] = useState("")
  const pending = useRef(false)
  const searchVersion = useRef(0)
  const [form, setForm] = useState(null); const [answers, setAnswers] = useState({}); const [result, setResult] = useState(""); const [note, setNote] = useState("")
  const defaultId = useRef(null)
  const [forms, setForms] = useState([])
  const [loading, setLoading] = useState(true); const [submitting, setSubmitting] = useState(false); const [error, setError] = useState(""); const [questionErrors, setQuestionErrors] = useState(new Set())
  const [studentOptions, setStudentOptions] = useState([]); const [studentLoading, setStudentLoading] = useState(false)
  const timer = useRef(null); const formTimer = useRef(null)
  useEffect(() => {
    setForm(null); setForms([]); setAnswers({}); setResult(""); setNote(""); setError(""); setQuestionErrors(new Set()); setStudentOptions([])
    if (!schoolId || !call?.callId) return undefined
    const controller = new AbortController(); setLoading(true)
    Promise.all([getIncomingSupportForm(schoolId, controller.signal), getIncomingSupportForms({ schoolId, page: 1, limit: 20, signal: controller.signal })]).then(([data, list]) => { const active = data?.form ?? data ?? null; const available = (list.items || []).filter((item) => item.formType !== "outgoing" && item.type !== "outgoing"); const initial = active || available.find((item) => item.isDefault)
      defaultId.current = initial?.id
      setForms(available)
      setForm(initial || available[0] || null) }).catch((caught) => { if (!controller.signal.aborted) setError(incomingCallErrorMessage(caught)) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { controller.abort(); clearTimeout(timer.current); clearTimeout(formTimer.current) }
  }, [call?.callId, schoolId])
  const selectForm = (option) => {
    if (!option?.form || Number(option.value) === Number(form?.id)) return
    const next = option.form
    if (!questionList(next).length) {
      setError("سؤال‌های این فرم دریافت نشده است؛ فرم دیگری انتخاب کنید یا دوباره تلاش کنید.")
      return
    }
    setForm(next); setAnswers({}); setQuestionErrors(new Set())
  }
  const questions = useMemo(() => questionList(form), [form])
  const searchStudents = (value, action) => {
    if (action.action !== "input-change") return value; clearTimeout(timer.current)
    const version = ++searchVersion.current
    setStudentOptions([])
    setStudentLoading(false)
    if (!value.trim()) return value
    setError("")
    timer.current = setTimeout(async () => {
      setStudentLoading(true)
      try {
        const data = await getIncomingStudents({ schoolId, search: value.trim(), page: 1, limit: 20 })
        if (version === searchVersion.current) setStudentOptions(data.items.filter(item => Number(item.id) > 0)
          .map(item => ({ value: String(item.id), label: studentLabel(item), student: item })))
      } catch (caught) {
        if (version === searchVersion.current) setError(incomingCallErrorMessage(caught))
      } finally {
        if (version === searchVersion.current) setStudentLoading(false)
      }
    }, 350)
    return value
  }
  const searchForms = (value, action) => {
    if (action.action !== "input-change") return value; clearTimeout(formTimer.current)
    formTimer.current = setTimeout(async () => { try { const data = await getIncomingSupportForms({ schoolId, search: value.trim(), page: 1, limit: 20 }); const available = (data.items || []).filter((item) => item.formType !== "outgoing" && item.type !== "outgoing"); setForms(form && !available.some((item) => Number(item.id) === Number(form.id)) ? [form, ...available] : available) } catch (caught) { setError(incomingCallErrorMessage(caught)) } }, 350)
    return value
  }
  const submit = async () => {
    if (blocked || pending.current || !student?.id || !result.trim()) return
    pending.current = true
    setSubmitting(true); setError(""); setQuestionErrors(new Set())
    try {
      const payloadAnswers = questions.map((question) => ({ questionId: Number(question.id), ...(answers[question.id]?.answer != null ? { answer: answers[question.id].answer } : {}), answerIds: answers[question.id]?.answerIds || [] }))
      const response = await submitIncomingSupportForm(call.callId, { schoolId, studentId: Number(student.id), ...(Number(form.id) !== Number(defaultId.current) ? { supportFormId: form.id } : {}),
        result, note, answers: payloadAnswers })
      setSuccess(response?.contactAdded === true
        ? "فرم ثبت شد و شماره تماس به دفترچه تلفن دانش‌آموز اضافه شد."
        : "فرم با موفقیت ثبت شد.")
      window.dispatchEvent(new CustomEvent("incoming-calls:submitted", { detail: { schoolId, studentId: student.id } }))
      onSubmitted?.(response)
    } catch (caught) {
      pending.current = false
      const code = errorCode(caught)
      if (caught?.response?.status === 409) { setError(incomingCallErrorMessage(caught)); await onConflict?.(); return }
      if (code === "INCOMING_SUPPORT_FORM_REQUIRED_ANSWERS") { const ids = caught?.response?.data?.questionIds ?? caught?.response?.data?.data?.questionIds ?? []; setQuestionErrors(new Set(ids.map(Number))) }
      setError(incomingCallErrorMessage(caught))
    } finally { setSubmitting(false) }
  }
  if (success) return <Alert color="success">{success}</Alert>
  if (!loading && !form && error) return <Alert color="danger">{error}</Alert>
  if (loading) return <div className="text-center py-4"><Spinner/><div>در حال دریافت فرم تماس…</div></div>
  if (!form) return <Alert color="warning">برای این مجموعه فرم تماس پشتیبان فعالی تعریف نشده است.</Alert>
  const formOptions = forms.map((item) => ({ value: String(item.id), label: `${item.title || `فرم ${item.id}`}${item.isDefault ? " (پیش‌فرض)" : ""}`, form: item }))
  return <div className="border rounded p-3 mt-4"><FormGroup><Label htmlFor="incoming-support-form-select">فرم تماس پشتیبان</Label><Select isDisabled={submitting} inputId="incoming-support-form-select" isRtl isSearchable options={formOptions} value={formOptions.find((option) => Number(option.value) === Number(form.id)) || { value: String(form.id), label: form.title, form }} onInputChange={searchForms} filterOption={() => true} onChange={selectForm} menuPortalTarget={typeof document !== "undefined" ? document.body : null} menuPosition="fixed" styles={modalSelectStyles} placeholder="جست‌وجو و انتخاب فرم" noOptionsMessage={() => "فرمی یافت نشد"}/></FormGroup><h5>{form.title || "فرم تماس ورودی پشتیبان"}</h5>{error && <Alert color="danger">{error}</Alert>}{!locked && <Alert color="info">با ثبت فرم، شماره موبایل جدید تماس‌گیرنده به دفترچه تلفن دانش‌آموز اضافه می‌شود.</Alert>}
    {!student ? <div className="mb-4"><Alert color="warning">برای ادامه، انتخاب دانش‌آموز الزامی است.</Alert><Label htmlFor="incoming-student-search">جست‌وجوی دانش‌آموز</Label><Select inputId="incoming-student-search" isRtl isSearchable isClearable isLoading={studentLoading} options={studentOptions} filterOption={() => true} formatOptionLabel={(option) => <StudentOption student={option.student}/>} menuPortalTarget={typeof document !== "undefined" ? document.body : null} menuPosition="fixed" styles={modalSelectStyles} onInputChange={searchStudents} onChange={(option) => setStudent(option?.student || null)} placeholder="نام، موبایل، کدملی یا نام کاربری را جست‌وجو کنید" noOptionsMessage={() => "دانش‌آموزی یافت نشد"}/></div> : <Alert color="success" className="d-flex justify-content-between align-items-center"><div>دانش‌آموز انتخاب‌شده: <StudentOption student={student}/></div>{!locked && <Button disabled={submitting} size="sm" outline onClick={() => setStudent(null)}>تغییر</Button>}</Alert>}<IncomingAnswerFields questions={questions} answers={answers} setAnswers={setAnswers} questionErrors={questionErrors}/><Row><Col md={6}><Label htmlFor="incoming-call-result">نتیجه تماس</Label><Input id="incoming-call-result" value={result} onChange={(event) => setResult(event.target.value)} required/></Col><Col md={6}><Label htmlFor="incoming-call-note">توضیح اختیاری</Label><Input id="incoming-call-note" value={note} onChange={(event) => setNote(event.target.value)}/></Col></Row><Button color="success" className="mt-3" disabled={blocked || !student?.id || !result.trim() || submitting} onClick={submit}>{submitting ? "در حال ثبت…" : "ثبت نهایی فرم و نتیجه تماس"}</Button>

  </div>
}

StudentOption.propTypes = { student: PropTypes.object.isRequired }
IncomingSupportFormFlow.propTypes = {
  call: PropTypes.object.isRequired, profile: PropTypes.object,
  schoolId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onConflict: PropTypes.func, onSubmitted: PropTypes.func, blocked: PropTypes.bool,
}
CallForm.propTypes = IncomingSupportFormFlow.propTypes
