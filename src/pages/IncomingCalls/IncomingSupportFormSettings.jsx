import React, { useCallback, useEffect, useState } from "react";
import Select from "react-select";
import { Alert, Button, Card, CardBody, Col, FormGroup, Input, Label, Row, Spinner } from "reactstrap";
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx";
import AccessibleSwitch from "../../components/Common/AccessibleSwitch.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getIncomingSupportForm, getIncomingSupportForms, incomingCallErrorMessage, saveIncomingSupportForm, setDefaultIncomingSupportForm } from "../../services/incomingCallService.jsx";
import { SchoolPicker } from "./IncomingCallsCommon.jsx";

const TYPE_OPTIONS = [{ value: 0, label: "تشریحی" }, { value: 1, label: "چند گزینه‌ای" }, { value: 2, label: "فهرست کشویی" }, { value: 4, label: "تاریخ و ساعت تماس بعدی" }];
const emptyQuestion = () => ({ question: "", title: "", type: 0, required: true, multi_choice: false, rtl: true, options: [] });
const normalizeQuestion = (question = {}) => ({ ...emptyQuestion(), ...question, type: Number(question.type || 0), options: (question.options || []).map((option) => ({ id: option.id, answer: option.answer || "" })) });

export default function IncomingSupportFormSettings() {
  const { selectedSchoolId, setSelectedSchoolId } = useAuth();
  const [schoolId, setSchoolId] = useState(String(selectedSchoolId || ""));
  const [form, setForm] = useState({ title: "فرم تماس ورودی", questions: [emptyQuestion()] });
  const [forms, setForms] = useState([]); const [defaultForm, setDefaultForm] = useState(null); const [formsLoading, setFormsLoading] = useState(false); const [defaultSaving, setDefaultSaving] = useState(false);
  const [loading, setLoading] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setForm({ title: "فرم تماس ورودی", questions: [emptyQuestion()] }); setForms([]); setDefaultForm(null); setNotice(""); setError("");
    if (!schoolId) return;
    const controller = new AbortController(); setLoading(true);
    try { setFormsLoading(true); const [data, list] = await Promise.all([getIncomingSupportForm(schoolId, controller.signal), getIncomingSupportForms({ schoolId, page: 1, limit: 20, signal: controller.signal })]); const active = data?.form ?? data; const incomingForms = (list.items || []).filter((item) => item.formType !== "outgoing" && item.type !== "outgoing"); setForms(incomingForms); setDefaultForm(active || incomingForms.find((item) => item.isDefault) || null); if (active) setForm({ title: active.title || "فرم تماس ورودی", questions: (active.questions || []).map(normalizeQuestion).length ? active.questions.map(normalizeQuestion) : [emptyQuestion()] }); }
    catch (caught) { if (!controller.signal.aborted) setError(incomingCallErrorMessage(caught)); }
    finally { if (!controller.signal.aborted) { setLoading(false); setFormsLoading(false); } }
    return () => controller.abort();
  }, [schoolId]);
  useEffect(() => { let cleanup; load().then((fn) => { cleanup = fn; }); return () => cleanup?.(); }, [load]);
  const updateQuestion = (index, values) => setForm((current) => ({ ...current, questions: current.questions.map((question, itemIndex) => itemIndex === index ? { ...question, ...values } : question) }));
  const changeDefault = async (option) => {
    if (!option || Number(option.value) === Number(defaultForm?.id)) return;
    setDefaultSaving(true); setError(""); setNotice("");
    try { const updated = await setDefaultIncomingSupportForm(schoolId, option.value); setDefaultForm(updated?.form ?? updated ?? option.form); setForms((items) => items.map((item) => ({ ...item, isDefault: Number(item.id) === Number(option.value) }))); setNotice("فرم پیش‌فرض تماس پشتیبان تغییر کرد."); }
    catch (caught) { setError(incomingCallErrorMessage(caught)); } finally { setDefaultSaving(false); }
  };
  const submit = async () => {
    if (!schoolId || !form.title.trim() || form.questions.some((question) => !question.question.trim())) { setError("عنوان فرم و متن همه سؤال‌ها الزامی است."); return; }
    const emptyOptionQuestions = form.questions.reduce((indexes, question, index) => {
      const needsOptions = [1, 2].includes(Number(question.type));
      const validOptions = (question.options || []).filter((option) => String(option.answer || "").trim());
      return needsOptions && validOptions.length === 0 ? [...indexes, index + 1] : indexes;
    }, []);
    if (emptyOptionQuestions.length) { setError(`برای سؤال‌های ${emptyOptionQuestions.join("، ")} حداقل یک گزینه وارد کنید.`); return; }
    setSaving(true); setError(""); setNotice("");
    try { await saveIncomingSupportForm({ schoolId, title: form.title, questions: form.questions.map((question) => ({ question: question.question.trim(), title: question.title.trim(), type: Number(question.type), required: Boolean(question.required), multi_choice: Number(question.type) === 4 ? false : Boolean(question.multi_choice), rtl: Boolean(question.rtl), options: [1, 2].includes(Number(question.type)) ? question.options.filter((option) => option.answer.trim()).map((option) => ({ ...(option.id ? { id: option.id } : {}), answer: option.answer.trim() })) : [] })) }); setNotice("نسخه جدید فرم تماس پشتیبان فعال شد."); await load(); }
    catch (caught) { setError(incomingCallErrorMessage(caught)); } finally { setSaving(false); }
  };
  const formOptions = forms.map((item) => ({ value: String(item.id), label: `${item.title || `فرم ${item.id}`}${item.isDefault ? " (پیش‌فرض)" : ""}`, form: item }));
  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="تماس‌های ورودی" breadcrumbItem="فرم تماس پشتیبان"/><Card><CardBody><Row className="g-3"><Col lg={4}><SchoolPicker value={schoolId} onChange={(value) => { setSchoolId(value); setSelectedSchoolId(value); }}/></Col><Col lg={4}><FormGroup><Label>فرم پیش‌فرض تماس ورودی</Label><Select isRtl isSearchable isLoading={formsLoading || defaultSaving} isDisabled={!schoolId || defaultSaving} options={formOptions} value={formOptions.find((option) => Number(option.value) === Number(defaultForm?.id)) || null} onChange={changeDefault} placeholder="جست‌وجو و انتخاب فرم پیش‌فرض" noOptionsMessage={() => "فرم ورودی یافت نشد"}/></FormGroup></Col><Col lg={4}><FormGroup><Label for="incoming-support-form-title">عنوان فرم جدید</Label><Input id="incoming-support-form-title" value={form.title} disabled={!schoolId || loading} onChange={(event) => setForm({ ...form, title: event.target.value })}/></FormGroup></Col></Row>{error && <Alert color="danger">{error}</Alert>}{notice && <Alert color="success">{notice}</Alert>}{loading ? <div className="text-center py-5"><Spinner/></div> : schoolId && <>{form.questions.map((question, index) => <Card className="border mt-3" key={index}><CardBody><div className="d-flex justify-content-between mb-3"><h5>سؤال {index + 1}</h5><Button color="danger" size="sm" disabled={form.questions.length === 1} onClick={() => setForm({ ...form, questions: form.questions.filter((_, itemIndex) => itemIndex !== index) })}>حذف</Button></div><Row className="g-3"><Col md={8}><Label>متن سؤال</Label><Input value={question.question} onChange={(event) => updateQuestion(index, { question: event.target.value })}/></Col><Col md={4}><Label>عنوان کوتاه</Label><Input value={question.title} onChange={(event) => updateQuestion(index, { title: event.target.value })}/></Col><Col md={4}><Label>نوع پاسخ</Label><Select isRtl isSearchable options={TYPE_OPTIONS} value={TYPE_OPTIONS.find((option) => option.value === question.type)} onChange={(option) => updateQuestion(index, { type: option.value, multi_choice: option.value === 4 ? false : question.multi_choice, options: [1, 2].includes(option.value) ? (question.options.length ? question.options : [{ answer: "" }]) : [] })}/></Col><Col md={8} className="d-flex gap-4 align-items-end"><AccessibleSwitch checked={question.required} onChange={(checked) => updateQuestion(index, { required: checked })} label="پاسخ اجباری"/><AccessibleSwitch checked={question.rtl} onChange={(checked) => updateQuestion(index, { rtl: checked })} label="راست‌به‌چپ"/>{question.type !== 4 && <AccessibleSwitch checked={question.multi_choice} onChange={(checked) => updateQuestion(index, { multi_choice: checked })} label="چند انتخابی"/>}</Col>{[1, 2].includes(question.type) && <Col xs={12}><Label>گزینه‌ها <span className="text-danger">*</span></Label>{question.options.map((option, optionIndex) => <div className="d-flex gap-2 mb-2" key={optionIndex}><Input placeholder={`گزینه ${optionIndex + 1}`} value={option.answer} onChange={(event) => updateQuestion(index, { options: question.options.map((item, itemIndex) => itemIndex === optionIndex ? { ...item, answer: event.target.value } : item) })}/><Button color="danger" outline onClick={() => updateQuestion(index, { options: question.options.filter((_, itemIndex) => itemIndex !== optionIndex) })}>حذف</Button></div>)}<Button outline onClick={() => updateQuestion(index, { options: [...question.options, { answer: "" }] })}>افزودن گزینه</Button><div className="form-text">برای سؤال گزینه‌ای، وارد کردن حداقل یک گزینه الزامی است.</div></Col>}</Row></CardBody></Card>)}<div className="d-flex gap-2 mt-3"><Button outline onClick={() => setForm({ ...form, questions: [...form.questions, emptyQuestion()] })}>افزودن سؤال</Button><Button color="primary" disabled={saving} onClick={submit}>{saving ? "در حال ذخیره…" : "ذخیره و فعال‌سازی نسخه جدید"}</Button></div></>}</CardBody></Card></div></div>;
}
