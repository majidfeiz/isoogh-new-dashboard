import PropTypes from "prop-types"
import IncomingAnswerFields from "./IncomingAnswerFields.jsx"
import React, { useCallback, useEffect, useRef, useState } from "react"
import Select from "react-select"
import { Alert, Button, Col, FormGroup, Input, Label, Row, Spinner } from "reactstrap"
import { getIncomingStudents, getIncomingSupportForm, getIncomingSupportForms, incomingCallErrorMessage, submitIncomingSupportForm } from "../../services/incomingCallService.jsx"

const studentLabel = (student) => student.fullName || student.name || [student.firstName, student.lastName].filter(Boolean).join(" ") || student.username || student.code || `دانش‌آموز ${student.id}`
const errorCode = (error) => error?.response?.data?.code ?? error?.response?.data?.data?.code
const formOption = item => ({
  value: String(item.id),
  label: `${item.title || `فرم ${item.id}`}${item.isDefault ? " (پیش‌فرض)" : ""}`,
})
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
  const [selection, setSelection] = useState(null)
  const [selectionError, setSelectionError] = useState("")
  const [loading, setLoading] = useState(true)
  const [forms, setForms] = useState([])
  const [listError, setListError] = useState("")
  const [listLoading, setListLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [questionErrors, setQuestionErrors] = useState(new Set())
  const [studentOptions, setStudentOptions] = useState([]); const [studentLoading, setStudentLoading] = useState(false)
  const timer = useRef(null)
  const formTimer = useRef(null)
  const listRequest = useRef(null)
  const detailRequest = useRef(null)
  const version = useRef(0)
  const loadedId = useRef(null)

  const loadList = useCallback((search = "", delay = 0) => {
    clearTimeout(formTimer.current)
    listRequest.current?.abort()
    const controller = new AbortController()
    listRequest.current = controller
    const { signal } = controller
    setListLoading(true)
    setListError("")
    const request = async () => {
      try {
        const data = await getIncomingSupportForms({ schoolId, search, page: 1, limit: 20, signal })
        if (signal.aborted) return
        setForms((data.items || []).filter(item =>
          Number.isSafeInteger(+item.id) && +item.id > 0 &&
          Number(item.schoolId ?? item.school_id ?? schoolId) === Number(schoolId) &&
          !item.archivedAt && !item.archived_at && item.status !== "archived" &&
          ![item.formType, item.form_type, item.type].includes("outgoing")
        ).map(formOption))
      } catch (caught) {
        if (!signal.aborted) setListError(incomingCallErrorMessage(caught))
      } finally {
        if (!signal.aborted) setListLoading(false)
      }
    }
    if (delay) formTimer.current = setTimeout(request, delay)
    else request()
  }, [schoolId])

  const selectForm = useCallback(async (option = null) => {
    if (pending.current) return
    const id = option ? Number(option.value) : undefined
    const request = ++version.current
    detailRequest.current?.abort()
    const controller = new AbortController()
    detailRequest.current = controller
    const current = () => !controller.signal.aborted && request === version.current
    setSelection(option)
    setSelectionError("")
    setError("")
    setLoading(true)
    try {
      const data = option
        ? await getIncomingSupportForm(schoolId, controller.signal, id)
        : await getIncomingSupportForm(schoolId, controller.signal)
      if (!current()) return
      const next = data?.form
      if (!option && data?.form === null) return
      if (Number(data?.schoolId) !== Number(schoolId) || !Number.isSafeInteger(+next?.id) || +next.id <= 0 ||
          Number(next.schoolId ?? next.school_id ?? schoolId) !== Number(schoolId) || (option && +next.id !== id)) {
        setSelectionError("اطلاعات دریافتی با فرم یا مجموعه انتخاب‌شده مطابقت ندارد.")
        return
      }
      if (!Array.isArray(next.questions) || !next.questions.length) {
        setSelectionError("این فرم سؤالی ندارد. فرم دیگری انتخاب کنید یا دوباره تلاش کنید.")
        return
      }
      if (loadedId.current !== Number(next.id)) {
        setAnswers({})
        setQuestionErrors(new Set())
      }
      loadedId.current = Number(next.id)
      setForm(next)
      setSelection(formOption({ ...next, isDefault: !option || next.isDefault }))
    } catch (caught) {
      if (!current()) return
      const status = caught?.response?.status
      if (status === 404) {
        setForms([])
        loadList()
        setSelectionError("فرم پیدا نشد یا دیگر فعال نیست. فرم دیگری انتخاب کنید.")
      } else {
        setSelectionError(status === 403 ? "به این فرم دسترسی ندارید." : "دریافت فرم ناموفق بود. اتصال را بررسی کنید.")
      }
    } finally {
      if (current()) setLoading(false)
    }
  }, [schoolId, loadList])

  useEffect(() => {
    if (!schoolId || !call?.callId) return
    loadList()
    selectForm()
    return () => {
      version.current++
      detailRequest.current?.abort()
      listRequest.current?.abort()
      clearTimeout(timer.current)
      clearTimeout(formTimer.current)
      searchVersion.current++
    }
  }, [call?.callId, schoolId, loadList, selectForm])

  const ready = !loading && !selectionError && !!form && Number(selection?.value) === Number(form.id)
  const questions = ready ? form.questions : []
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
    if (action.action === "input-change") loadList(value.trim(), 350)
    else if (action.action === "menu-close" && action.prevInputValue) loadList()
    return value
  }
  const submit = async () => {
    if (!ready || blocked || pending.current || !student?.id || !result.trim()) return
    pending.current = true
    setSubmitting(true); setError(""); setQuestionErrors(new Set())
    try {
      const payloadAnswers = questions.map((question) => ({ questionId: Number(question.id), ...(answers[question.id]?.answer != null ? { answer: answers[question.id].answer } : {}), answerIds: answers[question.id]?.answerIds || [] }))
      const response = await submitIncomingSupportForm(call.callId, { schoolId, studentId: Number(student.id), supportFormId: Number(form.id),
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
  if (!schoolId || !call?.callId) return <Alert color="warning">شناسه تماس یا مجموعه مشخص نیست.</Alert>
  const selectedOption = forms.find(item => item.value === selection?.value) || selection
  return <div className="border rounded p-3 mt-4">
    <FormGroup>
      <Label htmlFor="incoming-support-form-select">فرم تماس پشتیبان</Label>
      <Select isDisabled={submitting} inputId="incoming-support-form-select" isRtl isSearchable
        isLoading={listLoading} options={forms} value={selectedOption} onInputChange={searchForms}
        filterOption={() => true} onChange={selectForm} menuPortalTarget={typeof document !== "undefined" ? document.body : null}
        menuPosition="fixed" styles={modalSelectStyles} placeholder="جست‌وجو و انتخاب فرم"
        noOptionsMessage={() => "فرمی یافت نشد"} />
    </FormGroup>
    {listError && <Alert color="warning">{listError}<Button color="link" onClick={() => loadList()}>بازخوانی فهرست</Button></Alert>}
    {loading && <div role="status" className="text-center py-4"><Spinner size="sm" /> در حال دریافت فرم تماس…</div>}
    {selectionError && <Alert color="danger">{selectionError}<Button color="link" onClick={() => selectForm(selection)}>تلاش مجدد</Button></Alert>}
    {!loading && !selectionError && !form && !listLoading && !listError && <Alert color="warning">
      {forms.length ? "فرم تماس را انتخاب کنید." : "برای این مجموعه فرم تماس پشتیبان فعالی تعریف نشده است."}
    </Alert>}
    {ready && <h5>{form.title || "فرم تماس ورودی پشتیبان"}</h5>}
    {(!loading || selection) && <>
    {error && <Alert color="danger">{error}</Alert>}{!locked && <Alert color="info">با ثبت فرم، شماره موبایل جدید تماس‌گیرنده به دفترچه تلفن دانش‌آموز اضافه می‌شود.</Alert>}
    {!student ? <div className="mb-4"><Alert color="warning">برای ادامه، انتخاب دانش‌آموز الزامی است.</Alert><Label htmlFor="incoming-student-search">جست‌وجوی دانش‌آموز</Label><Select inputId="incoming-student-search" isRtl isSearchable isClearable isLoading={studentLoading} options={studentOptions} filterOption={() => true} formatOptionLabel={(option) => <StudentOption student={option.student}/>} menuPortalTarget={typeof document !== "undefined" ? document.body : null} menuPosition="fixed" styles={modalSelectStyles} onInputChange={searchStudents} onChange={(option) => setStudent(option?.student || null)} placeholder="نام، موبایل، کدملی یا نام کاربری را جست‌وجو کنید" noOptionsMessage={() => "دانش‌آموزی یافت نشد"}/></div> : <Alert color="success" className="d-flex justify-content-between align-items-center"><div>دانش‌آموز انتخاب‌شده: <StudentOption student={student}/></div>{!locked && <Button disabled={submitting} size="sm" outline onClick={() => setStudent(null)}>تغییر</Button>}</Alert>}{ready && <IncomingAnswerFields key={form.id} questions={questions} answers={answers} setAnswers={setAnswers} questionErrors={questionErrors}/>}<Row><Col md={6}><Label htmlFor="incoming-call-result">نتیجه تماس</Label><Input id="incoming-call-result" value={result} onChange={(event) => setResult(event.target.value)} required/></Col><Col md={6}><Label htmlFor="incoming-call-note">توضیح اختیاری</Label><Input id="incoming-call-note" value={note} onChange={(event) => setNote(event.target.value)}/></Col></Row><Button color="success" className="mt-3" disabled={!ready || blocked || !student?.id || !result.trim() || submitting} onClick={submit}>{submitting ? "در حال ثبت…" : "ثبت نهایی فرم و نتیجه تماس"}</Button>
    </>}
  </div>
}

StudentOption.propTypes = { student: PropTypes.object.isRequired }
IncomingSupportFormFlow.propTypes = {
  call: PropTypes.object.isRequired, profile: PropTypes.object,
  schoolId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onConflict: PropTypes.func, onSubmitted: PropTypes.func, blocked: PropTypes.bool,
}
CallForm.propTypes = IncomingSupportFormFlow.propTypes
