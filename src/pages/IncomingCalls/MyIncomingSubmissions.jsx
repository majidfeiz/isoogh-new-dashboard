import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Select from "react-select";
import { Alert, Button, Card, CardBody, Col, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row, Table } from "reactstrap";
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx";
import Paginations from "../../components/Common/Paginations.jsx";
import AccessibleSwitch from "../../components/Common/AccessibleSwitch.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getMyIncomingSubmissions, getMyIncomingSubmission, updateMyIncomingSubmission, incomingCallErrorMessage } from "../../services/incomingCallService.jsx";
import { changedSubmissionAnswers, validateSubmissionAnswers } from "../../helpers/incomingSubmissionUtils.js";
import { formatDateTime, RequestState, SchoolPicker } from "./IncomingCallsCommon.jsx";

const submissionName = (value) => typeof value === "string" && value.trim() ? value : "—";
const submissionError = (error) => [403, 404].includes(error?.response?.status) ? "پاسخ‌نامه در دسترس نیست یا اجازه مشاهده و ویرایش آن را ندارید." : incomingCallErrorMessage(error);
const SubmissionEditor = ({ id, schoolId, onClose, onSaved }) => {
  const [original, setOriginal] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setRows([]); setOriginal([]); setError("");
    getMyIncomingSubmission(id, schoolId, controller.signal).then((data) => { if (!controller.signal.aborted) { setOriginal(data); setRows(data); } }).catch((caught) => { if (!controller.signal.aborted) setError(submissionError(caught)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, schoolId, revision]);
  const change = (questionId, updates) => setRows((current) => current.map((row) => row.questionId === questionId ? { ...row, ...updates } : row));
  const changes = changedSubmissionAnswers(original, rows);
  const save = async () => {
    const validation = validateSubmissionAnswers(rows);
    if (validation) { setError(validation); return; }
    if (!changes.length) return;
    setSaving(true); setError("");
    try { await updateMyIncomingSubmission(id, schoolId, changes); onSaved(); setRevision((value) => value + 1); }
    catch (caught) { setError(submissionError(caught)); if ([403, 404].includes(caught?.response?.status)) { setRows([]); setOriginal([]); } }
    finally { setSaving(false); }
  };
  return <Modal isOpen toggle={saving ? undefined : onClose} size="lg" centered><ModalHeader toggle={saving ? undefined : onClose}>پاسخ‌نامه {id}</ModalHeader><ModalBody>
    {error && <Alert color="danger">{error}</Alert>}
    {loading ? <div role="status">در حال دریافت پاسخ‌نامه…</div> : rows.map((row) => <div key={row.questionId} className="mb-4"><Label htmlFor={`submission-question-${row.questionId}`}>{row.question.title}{row.question.required ? " *" : ""}</Label>
      {[1, 2].includes(row.question.type) ? row.question.multiChoice ? <div className="d-grid gap-2">{row.question.options.map((option) => <AccessibleSwitch key={option.id} label={option.label} checked={row.answerIds.includes(option.id)} onChange={(checked) => change(row.questionId, { answer: "", answerIds: checked ? [...row.answerIds, option.id] : row.answerIds.filter((id) => id !== option.id) })} />)}</div> : <Select inputId={`submission-question-${row.questionId}`} isRtl isSearchable isClearable options={row.question.options.map((option) => ({ value: option.id, label: option.label }))} value={row.question.options.filter((option) => row.answerIds.includes(option.id)).map((option) => ({ value: option.id, label: option.label }))[0] || null} onChange={(option) => change(row.questionId, { answer: "", answerIds: option ? [option.value] : [] })} placeholder="جست‌وجو و انتخاب پاسخ" noOptionsMessage={() => "گزینه‌ای یافت نشد"} /> : <Input id={`submission-question-${row.questionId}`} type={row.question.type === 4 ? "datetime-local" : "textarea"} value={row.answer} onChange={(event) => change(row.questionId, { answer: event.target.value, answerIds: [] })} />}
      {!row.question.required && <Button size="sm" color="link" disabled={saving} onClick={() => change(row.questionId, { answer: "", answerIds: [] })}>پاک‌کردن پاسخ</Button>}
    </div>)}
  </ModalBody><ModalFooter><Button disabled={saving} onClick={onClose}>بستن</Button><Button color="primary" disabled={loading || saving || !changes.length} onClick={save}>{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</Button></ModalFooter></Modal>;
};

const SubmissionList = ({ schoolId }) => {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [revision, setRevision] = useState(0);
  const search = params.get("search") || "", callId = params.get("callId") || "", formId = params.get("formId") || "", from = params.get("from") || "", to = params.get("to") || "";
  const filter = (key, value) => { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); next.delete("page"); setParams(next); };
  useEffect(() => {
    const controller = new AbortController(); setItems([]); setError("");
    if (!schoolId) return () => controller.abort();
    setLoading(true);
    const timer = setTimeout(() => getMyIncomingSubmissions({ schoolId, page, limit: 20, search, callId, formId, from, to, signal: controller.signal }).then((data) => { if (!controller.signal.aborted) { setItems(data.items); setMeta(data.pagination); } }).catch((caught) => { if (!controller.signal.aborted) setError(submissionError(caught)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }), 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [schoolId, page, search, callId, formId, from, to, revision]);
  return <><Row className="g-3 my-2">{[["search", "جست‌وجوی دانش‌آموز", search], ["callId", "شناسه تماس", callId], ["formId", "شناسه فرم", formId], ["from", "از تاریخ شمسی", from], ["to", "تا پایان روز", to]].map(([key, label, value]) => <Col md="4" key={key}><Label htmlFor={`submission-filter-${key}`}>{label}</Label><Input id={`submission-filter-${key}`} value={value} onChange={(event) => filter(key, event.target.value)} placeholder={["from", "to"].includes(key) ? "1405/09/23" : ""} /></Col>)}</Row>
    {!schoolId ? <Alert color="info">مجموعه را انتخاب کنید.</Alert> : <RequestState loading={loading} error={error} empty={!items.length} onRetry={() => setRevision((value) => value + 1)} emptyText="پاسخ‌نامه‌ای ثبت نکرده‌اید یا نتیجه‌ای مطابق فیلترها یافت نشد." />}
    {!!items.length && !loading && <><div className="table-responsive"><Table bordered><thead><tr><th>پاسخ‌نامه</th><th>تماس</th><th>نام دانش‌آموز</th><th>فرم تماس</th><th>زمان ثبت</th><th>عملیات</th></tr></thead><tbody>{items.map((item) => <tr key={item.answerSessionId}><td>{item.answerSessionId}</td><td>{item.incomingCallId}</td><td>{submissionName(item.studentName)}</td><td>{submissionName(item.supportFormTitle)}</td><td>{formatDateTime(item.submittedAt)}</td><td><Button color="primary" size="sm" onClick={() => setSelected(item.answerSessionId)}>مشاهده و ویرایش</Button></td></tr>)}</tbody></Table></div><Paginations perPageData={meta.limit || 20} data={items} totalRecords={meta.total} currentPage={page} setCurrentPage={(value) => { const next = new URLSearchParams(params); next.set("page", String(value)); setParams(next); }} /></>}
    {selected != null && <SubmissionEditor id={selected} schoolId={schoolId} onClose={() => setSelected(null)} onSaved={() => { setItems([]); setRevision((value) => value + 1); }} />}
  </>;
};
export default function MyIncomingSubmissions() {
  document.title = "پاسخ‌نامه‌های من | آیسوق";
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const schoolId = params.get("schoolId") || "";
  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="تماس‌های ورودی" breadcrumbItem="پاسخ‌نامه‌های من" /><Card><CardBody><SchoolPicker value={schoolId} onChange={(value) => { const next = new URLSearchParams(params); value ? next.set("schoolId", value) : next.delete("schoolId"); next.delete("page"); next.delete("formId"); setParams(next); }} /><SubmissionList key={`${user?.id}:${schoolId}`} schoolId={schoolId} /></CardBody></Card></div></div>;
}
