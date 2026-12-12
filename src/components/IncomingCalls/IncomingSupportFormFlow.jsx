import React, { useEffect, useMemo, useRef, useState } from "react";
import Select from "react-select";
import { Alert, Button, Col, FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row, Spinner } from "reactstrap";
import { createIncomingStudent, getIncomingStudents, getIncomingSupportForm, getIncomingSupportForms, incomingCallErrorMessage, submitIncomingSupportForm } from "../../services/incomingCallService.jsx";

const studentLabel = (student) => student.fullName || student.name || [student.firstName, student.lastName].filter(Boolean).join(" ") || student.username || `دانش‌آموز ${student.id}`;
const errorCode = (error) => error?.response?.data?.code ?? error?.response?.data?.data?.code;
const questionList = (form) => form?.questions || form?.form?.questions || [];
const studentTitle = (student) => student?.name || student?.username || student?.code || `دانش‌آموز ${student?.id}`;
const StudentOption = ({ student }) => <div className="py-1 text-body" style={{ opacity: 1 }}><div className="fw-bold">{studentTitle(student)}</div><div className="small text-muted d-flex flex-wrap gap-2"><span>کد ملی: {student.ssn || "—"}</span><span>کد دانش‌آموز: {student.code || "—"}</span><span dir="ltr">شماره اصلی: {student.phone || "—"}</span></div>{student.contactPhones?.length > 0 && <div className="small mt-1"><span className="text-muted">دفترچه تلفن: </span><span dir="ltr">{student.contactPhones.join("، ")}</span></div>}</div>;
const modalSelectStyles = {
  menuPortal: (base) => ({ ...base, zIndex: 2000 }),
  menu: (base) => ({ ...base, zIndex: 2000, backgroundColor: "#fff", opacity: 1 }),
  menuList: (base) => ({ ...base, backgroundColor: "#fff", opacity: 1 }),
  option: (base, state) => ({ ...base, backgroundColor: state.isFocused ? "#eef3ff" : state.isSelected ? "#dfe8ff" : "#fff", color: "#343a40", opacity: 1 }),
};

export default function IncomingSupportFormFlow({ call, profile, schoolId, canCreateStudent, onConflict, onSubmitted }) {
  const [form, setForm] = useState(null); const [student, setStudent] = useState(profile?.student || null); const [answers, setAnswers] = useState({}); const [result, setResult] = useState(""); const [note, setNote] = useState("");
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true); const [submitting, setSubmitting] = useState(false); const [error, setError] = useState(""); const [questionErrors, setQuestionErrors] = useState(new Set());
  const [studentOptions, setStudentOptions] = useState([]); const [studentLoading, setStudentLoading] = useState(false); const [createOpen, setCreateOpen] = useState(false); const [creating, setCreating] = useState(false); const [fieldErrors, setFieldErrors] = useState({});
  const [studentForm, setStudentForm] = useState({ name: "", phone: "", username: "", password: "", ssn: "", sexuality: "male", grade: "", major: "" }); const timer = useRef(null); const formTimer = useRef(null);
  useEffect(() => {
    setForm(null); setForms([]); setStudent(profile?.student || null); setAnswers({}); setResult(""); setNote(""); setError(""); setQuestionErrors(new Set()); setStudentOptions([]);
    if (!schoolId || !call?.callId) return undefined;
    const controller = new AbortController(); setLoading(true);
    Promise.all([getIncomingSupportForm(schoolId, controller.signal), getIncomingSupportForms({ schoolId, page: 1, limit: 20, signal: controller.signal })]).then(([data, list]) => { const active = data?.form ?? data ?? null; const available = (list.items || []).filter((item) => item.formType !== "outgoing" && item.type !== "outgoing"); setForms(available); setForm(active || available.find((item) => item.isDefault) || available[0] || null); }).catch((caught) => { if (!controller.signal.aborted) setError(incomingCallErrorMessage(caught)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); clearTimeout(timer.current); clearTimeout(formTimer.current); };
  }, [call?.callId, schoolId]);
  useEffect(() => {
    if (profile?.student?.id) setStudent((current) => current || profile.student);
  }, [profile?.student?.id]);
  const selectForm = (option) => {
    if (!option?.form || Number(option.value) === Number(form?.id)) return;
    const next = option.form;
    if (!questionList(next).length) {
      setError("سؤال‌های این فرم دریافت نشده است؛ فرم دیگری انتخاب کنید یا دوباره تلاش کنید.");
      return;
    }
    setForm(next); setAnswers({}); setQuestionErrors(new Set());
  };
  const questions = useMemo(() => questionList(form), [form]);
  const searchStudents = (value, action) => {
    if (action.action !== "input-change") return value; clearTimeout(timer.current);
    if (!value.trim()) { setStudentOptions([]); return value; }
    timer.current = setTimeout(async () => { setStudentLoading(true); try { const data = await getIncomingStudents({ schoolId, search: value.trim(), page: 1, limit: 20 }); setStudentOptions(data.items.map((item) => ({ value: String(item.id), label: studentTitle(item), student: item }))); } catch (caught) { setError(incomingCallErrorMessage(caught)); } finally { setStudentLoading(false); } }, 350);
    return value;
  };
  const searchForms = (value, action) => {
    if (action.action !== "input-change") return value; clearTimeout(formTimer.current);
    formTimer.current = setTimeout(async () => { try { const data = await getIncomingSupportForms({ schoolId, search: value.trim(), page: 1, limit: 20 }); const available = (data.items || []).filter((item) => item.formType !== "outgoing" && item.type !== "outgoing"); setForms(form && !available.some((item) => Number(item.id) === Number(form.id)) ? [form, ...available] : available); } catch (caught) { setError(incomingCallErrorMessage(caught)); } }, 350);
    return value;
  };
  const setChoice = (question, optionId, checked) => {
    const current = answers[question.id]?.answerIds || [];
    setAnswers({ ...answers, [question.id]: { answerIds: question.multi_choice ? (checked ? [...new Set([...current, optionId])] : current.filter((id) => id !== optionId)) : [optionId] } });
  };
  const createStudent = async () => {
    setCreating(true); setFieldErrors({}); setError("");
    try { const created = await createIncomingStudent({ ...studentForm, schoolId, callerPhone: call.src || call.caller?.phone }); setStudent(created?.student ?? created); setCreateOpen(false); setStudentForm({ name: "", phone: "", username: "", password: "", ssn: "", sexuality: "male", grade: "", major: "" }); }
    catch (caught) { const backendErrors = caught?.response?.data?.errors || {}; setFieldErrors(backendErrors); setError(incomingCallErrorMessage(caught)); }
    finally { setCreating(false); }
  };
  const submit = async () => {
    if (!student?.id || !result.trim()) return;
    setSubmitting(true); setError(""); setQuestionErrors(new Set());
    try {
      const payloadAnswers = questions.map((question) => ({ questionId: Number(question.id), ...(answers[question.id]?.answer != null ? { answer: answers[question.id].answer } : {}), answerIds: answers[question.id]?.answerIds || [] }));
      const response = await submitIncomingSupportForm(call.callId, { schoolId, studentId: student.id, supportFormId: form.id, result, note, answers: payloadAnswers }); await onSubmitted?.(response);
    } catch (caught) {
      const code = errorCode(caught);
      if (caught?.response?.status === 409) { setError("فرم این تماس قبلاً ثبت شده است؛ اطلاعات تماس در حال به‌روزرسانی است."); await onConflict?.(); return; }
      if (code === "INCOMING_SUPPORT_FORM_REQUIRED_ANSWERS") { const ids = caught?.response?.data?.questionIds ?? caught?.response?.data?.data?.questionIds ?? []; setQuestionErrors(new Set(ids.map(Number))); }
      setError(incomingCallErrorMessage(caught));
    } finally { setSubmitting(false); }
  };
  if (loading) return <div className="text-center py-4"><Spinner/><div>در حال دریافت فرم تماس…</div></div>;
  if (!form) return <Alert color="warning">برای این مجموعه فرم تماس پشتیبان فعالی تعریف نشده است.</Alert>;
  const formOptions = forms.map((item) => ({ value: String(item.id), label: `${item.title || `فرم ${item.id}`}${item.isDefault ? " (پیش‌فرض)" : ""}`, form: item }));
  return <div className="border rounded p-3 mt-4"><FormGroup><Label htmlFor="incoming-support-form-select">فرم تماس پشتیبان</Label><Select inputId="incoming-support-form-select" isRtl isSearchable options={formOptions} value={formOptions.find((option) => Number(option.value) === Number(form.id)) || { value: String(form.id), label: form.title, form }} onInputChange={searchForms} filterOption={() => true} onChange={selectForm} menuPortalTarget={typeof document !== "undefined" ? document.body : null} menuPosition="fixed" styles={modalSelectStyles} placeholder="جست‌وجو و انتخاب فرم" noOptionsMessage={() => "فرمی یافت نشد"}/></FormGroup><h5>{form.title || "فرم تماس ورودی پشتیبان"}</h5>{error && <Alert color="danger">{error}</Alert>}{!student ? <div className="mb-4"><Alert color="warning">برای ادامه، انتخاب یا ایجاد دانش‌آموز الزامی است.</Alert><Label htmlFor="incoming-student-search">جست‌وجوی دانش‌آموز</Label><Select inputId="incoming-student-search" isRtl isSearchable isClearable isLoading={studentLoading} options={studentOptions} filterOption={() => true} formatOptionLabel={(option) => <StudentOption student={option.student}/>} menuPortalTarget={typeof document !== "undefined" ? document.body : null} menuPosition="fixed" styles={modalSelectStyles} onInputChange={searchStudents} onChange={(option) => setStudent(option?.student || null)} placeholder="نام، موبایل، کدملی یا نام کاربری را جست‌وجو کنید" noOptionsMessage={() => "دانش‌آموزی یافت نشد"}/>{canCreateStudent && <Button className="mt-2" outline color="primary" onClick={() => setCreateOpen(true)}>ایجاد دانش‌آموز</Button>}</div> : <Alert color="success" className="d-flex justify-content-between align-items-center"><span>دانش‌آموز انتخاب‌شده: <strong>{studentLabel(student)}</strong></span><Button size="sm" outline onClick={() => setStudent(null)}>تغییر</Button></Alert>}{questions.map((question) => <FormGroup key={question.id} className={questionErrors.has(Number(question.id)) ? "border border-danger rounded p-2" : ""}><Label htmlFor={`incoming-answer-${question.id}`}>{question.title || question.question}{question.required && <span className="text-danger"> *</span>}</Label>{[1, 2].includes(Number(question.type)) ? <div>{(question.options || []).map((option) => <div className="form-check py-2" key={option.id} role={question.multi_choice ? "checkbox" : "radio"} tabIndex={0} aria-checked={(answers[question.id]?.answerIds || []).includes(Number(option.id))} onClick={() => setChoice(question, Number(option.id), !(answers[question.id]?.answerIds || []).includes(Number(option.id)))} onKeyDown={(event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); setChoice(question, Number(option.id), !(answers[question.id]?.answerIds || []).includes(Number(option.id))); } }} style={{ cursor: "pointer" }}><Input className="form-check-input" type={question.multi_choice ? "checkbox" : "radio"} name={`question-${question.id}`} checked={(answers[question.id]?.answerIds || []).includes(Number(option.id))} readOnly tabIndex={-1} aria-hidden="true" style={{ pointerEvents: "none" }}/><Label className="form-check-label" style={{ pointerEvents: "none" }}>{option.answer || option.title}</Label></div>)}</div> : <Input id={`incoming-answer-${question.id}`} type={Number(question.type) === 4 ? "datetime-local" : "textarea"} dir={question.rtl ? "rtl" : "ltr"} value={answers[question.id]?.answer || ""} onChange={(event) => setAnswers({ ...answers, [question.id]: { answer: event.target.value, answerIds: [] } })}/>} {questionErrors.has(Number(question.id)) && <small className="text-danger">پاسخ این سؤال الزامی است.</small>}</FormGroup>)}<Row><Col md={6}><Label htmlFor="incoming-call-result">نتیجه تماس</Label><Input id="incoming-call-result" value={result} onChange={(event) => setResult(event.target.value)} required/></Col><Col md={6}><Label htmlFor="incoming-call-note">توضیح اختیاری</Label><Input id="incoming-call-note" value={note} onChange={(event) => setNote(event.target.value)}/></Col></Row><Button color="success" className="mt-3" disabled={!student?.id || !result.trim() || submitting} onClick={submit}>{submitting ? "در حال ثبت…" : "ثبت نهایی فرم و نتیجه تماس"}</Button>
    <Modal isOpen={createOpen} toggle={() => !creating && setCreateOpen(false)} centered><ModalHeader>ایجاد دانش‌آموز</ModalHeader><ModalBody><Row className="g-3">{[["name","نام"],["phone","موبایل اصلی"],["username","نام کاربری"],["password","رمز عبور"],["ssn","کد ملی"],["grade","پایه"],["major","رشته"]].map(([key,label]) => <Col md={6} key={key}><Label>{label}</Label><Input type={key === "password" ? "password" : "text"} value={studentForm[key]} invalid={Boolean(fieldErrors[key])} onChange={(event) => setStudentForm({ ...studentForm, [key]: event.target.value })}/>{fieldErrors[key] && <small className="text-danger">{Array.isArray(fieldErrors[key]) ? fieldErrors[key][0] : fieldErrors[key]}</small>}</Col>)}<Col md={6}><Label>جنسیت</Label><Select isRtl isSearchable options={[{value:"male",label:"پسر"},{value:"female",label:"دختر"}]} value={{ value: studentForm.sexuality, label: studentForm.sexuality === "male" ? "پسر" : "دختر" }} onChange={(option) => setStudentForm({ ...studentForm, sexuality: option.value })}/></Col></Row></ModalBody><ModalFooter><Button onClick={() => setCreateOpen(false)} disabled={creating}>انصراف</Button><Button color="primary" onClick={createStudent} disabled={creating || studentForm.password.length < 10}>{creating ? "در حال ایجاد…" : "ایجاد و انتخاب"}</Button></ModalFooter></Modal>
  </div>;
}
