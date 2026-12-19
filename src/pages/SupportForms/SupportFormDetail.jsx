// src/pages/SupportForms/SupportFormDetail.jsx
import { adviserLimitMessage } from "./adviserLimitMessage.js"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import classnames from "classnames";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Form,
  FormGroup,
  Input,
  InputGroup,
  InputGroupText,
  Label,
  Modal,
  ModalBody,
  ModalHeader,
  Nav,
  NavItem,
  NavLink,
  Row,
  Spinner,
  TabContent,
  TabPane,
} from "reactstrap";
import moment from "moment-jalaali";
import Select from "react-select";

import Breadcrumbs from "../../components/Common/Breadcrumb";
import TableContainer from "../../components/Common/TableContainer";
import Paginations from "../../components/Common/Paginations.jsx";
import DeleteModal from "../../components/Common/DeleteModal.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { adviserStudentStatus, canManageAdviserStudentArchive, isArchivedAssignment } from "./adviserStudentArchiveUtils.js";
import { adviserCapacityConflict, notifyCapacityChanged } from "./adviserCapacityErrorUtils.js";
import { TAG_SELECT_STYLES } from "./tagSelectStyles.js";
import {
  getSupportForm,
  getSupportFormQuestions,
  upsertSupportFormQuestion,
  deleteSupportFormQuestion,
  getSupportFormAdvisers,
  getSupportFormAdviserCandidates,
  bulkAttachSupportFormAdvisers,
  toggleSupportFormAdviserActive,
  detachSupportFormAdviser,
  normalizeSupportFormActive,
  normalizeSupportFormActiveValue,
  getSupportFormAdviserStudents,
  getSupportFormAdviserStudentCandidates,
  attachSupportFormAdviserStudents,
  attachSupportFormAdviserStudentsByTag,
  autoImportAdviserStudents,
  detachSupportFormAdviserStudent,
  detachSupportFormAdviserStudents,
  setSupportFormAdviserStudentArchive,
  getSupportFormAllStudents,
  copySupportForm,
} from "../../services/supportFormService.jsx";
import {
  getParentTags,
  getAllParentTagValues,
} from "../../services/parentTagService.jsx";
import { getGrades } from "../../services/gradeService.jsx";
import CallReminderSettings from "../CallReminders/CallReminderSettings.jsx";

const TAB = {
  OVERVIEW: "1",
  QUESTIONS: "2",
  ADVISERS: "3",
  STUDENTS: "4",
  ALL_STUDENTS: "5",
  INCOMPLETE: "6",
  REMINDERS: "7",
};

const formatDate = (value) => {
  if (!value && value !== 0) return "-";
  const numeric = Number(value);
  const date =
    !Number.isNaN(numeric) && numeric
      ? new Date(numeric < 1_000_000_000_000 ? numeric * 1000 : numeric)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return moment(date).format("jYYYY/jMM/jDD");
};

const StatusBadge = ({ status }) => {
  const value = adviserStudentStatus(status);
  return <Badge color={value.color}>{value.label}</Badge>;
};

const makeClientId = () => `cid_${Math.random().toString(36).slice(2, 9)}`;

const buildQuestion = (data = {}) => ({
  _cid: data._cid || makeClientId(),
  id: data.id,
  question: data.question || "",
  answer: data.answer || "",
  score: data.score ?? 0,
  required: data.required ?? true,
  title: data.title || "",
  type: data.type ?? 0,
  multi_choice: data.multi_choice ?? false,
  rtl: data.rtl ?? false,
  options: Array.isArray(data.options)
    ? data.options.map((o) => ({ _cid: o._cid || makeClientId(), id: o.id, answer: o.answer || "", is_correct: o.is_correct ?? false }))
    : [],
});

// ─── Overview Tab ─────────────────────────────────────────────────────────────

const OverviewTab = ({ formData, formId, onEdit, onCopy, copyLoading }) => {
  const parseJson = (str) => {
    if (Array.isArray(str)) return str;
    if (!str) return [];
    try {
      let parsed = JSON.parse(str);
      if (typeof parsed === "string") {
        try { parsed = JSON.parse(parsed); } catch { /* not double-encoded */ }
      }
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  };

  const headings = parseJson(formData?.headings);
  const problems = parseJson(formData?.problems);
  const priorities = parseJson(formData?.priorities);
  const questions = formData?.questions || [];

  const statusLabel = { 0: "غیرفعال", 1: "هشدار", 2: "مسدود" };

  return (
    <div>
      <div className="d-flex gap-2 mb-4">
        <Button color="warning" onClick={onEdit}>
          <i className="mdi mdi-pencil me-1" />
          ویرایش فرم
        </Button>
        <Button color="info" onClick={onCopy} disabled={copyLoading}>
          {copyLoading ? "در حال کپی..." : <><i className="mdi mdi-content-copy me-1" />کپی فرم</>}
        </Button>
      </div>

      <Row className="g-3">
        <Col md="6">
          <Label className="text-muted small mb-1">عنوان</Label>
          <p className="fw-semibold">{formData?.title || "-"}</p>
        </Col>
        <Col md="6">
          <Label className="text-muted small mb-1">شماره تماس</Label>
          <p>{formData?.phone_number || "-"}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">تاریخ شروع</Label>
          <p>{formatDate(formData?.start_at)}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">تاریخ پایان</Label>
          <p>{formatDate(formData?.end_at)}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">مدت تماس (ثانیه)</Label>
          <p>{formData?.call_duration ?? "-"}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">تماس همزمان</Label>
          <p>{formData?.concurrent_calls ?? "-"}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">حداقل زمان تایید</Label>
          <p>{formData?.accepted_duration_time ?? "-"}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">تعداد تماس مجاز</Label>
          <p>{formData?.accepted_allow_number_of_calls ?? "-"}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">وضعیت محدودیت تماس</Label>
          <p>{statusLabel[formData?.accepted_allow_number_of_calls_status] ?? "-"}</p>
        </Col>
        <Col md="3">
          <Label className="text-muted small mb-1">مدت انتظار (ثانیه)</Label>
          <p>{formData?.waiting_call_duration ?? "-"}</p>
        </Col>

        {headings.length > 0 && (
          <Col md="12">
            <Label className="text-muted small mb-1">تیترها</Label>
            {headings.map((h, i) => (
              <div key={i} className="mb-1 border-start border-2 ps-2">
                <strong>{h.headings_title || h.title}</strong>
                {(h.headings_body || h.body) && <span className="ms-2 text-muted">{h.headings_body || h.body}</span>}
              </div>
            ))}
          </Col>
        )}

        {problems.length > 0 && (
          <Col md="12">
            <Label className="text-muted small mb-1">مشکلات</Label>
            {problems.map((p, i) => (
              <div key={i} className="mb-1 border-start border-2 border-danger ps-2">
                <strong>{p.problem_title || p.title}</strong>
                {(p.problem_body || p.body) && <span className="ms-2 text-muted">{p.problem_body || p.body}</span>}
              </div>
            ))}
          </Col>
        )}

        {priorities.length > 0 && (
          <Col md="12">
            <Label className="text-muted small mb-1">اولویت‌ها</Label>
            <div className="d-flex flex-wrap gap-2">
              {priorities.map((p, i) => (
                <Badge key={i} color="light" className="text-dark border">
                  شماره {p.phone} — تماس: {p.call_no} — پیامک: {p.sms_no}
                </Badge>
              ))}
            </div>
          </Col>
        )}

        {questions.length > 0 && (
          <Col md="12">
            <Label className="text-muted small mb-1">سوالات ({questions.length})</Label>
            <div className="d-flex flex-column gap-2">
              {questions.map((q, i) => (
                <div key={q.id || i} className="border rounded p-2">
                  <div className="d-flex gap-2 align-items-center">
                    <Badge color="secondary">{i + 1}</Badge>
                    <span className="fw-semibold">{q.question}</span>
                    {q.required && <Badge color="danger" className="ms-auto">اجباری</Badge>}
                    <Badge color={q.type === 0 ? "light" : "info"} className="text-dark border">
                      {q.type === 0 ? "تشریحی" : "چندگزینه‌ای"}
                    </Badge>
                  </div>
                  {q.options?.length > 0 && (
                    <div className="mt-1 ms-3 d-flex flex-wrap gap-1">
                      {q.options.map((opt, oi) => (
                        <Badge key={oi} color={opt.is_correct ? "success" : "light"} className="text-dark border">
                          {opt.answer}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Col>
        )}
      </Row>
    </div>
  );
};

// ─── Questions Tab ─────────────────────────────────────────────────────────────

const QuestionsTab = ({ formId }) => {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [editQ, setEditQ] = useState(null);
  const [deleteModal, setDeleteModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const items = await getSupportFormQuestions(formId);
      setQuestions(items.map(buildQuestion));
    } catch {
      setAlert({ type: "danger", message: "خطا در دریافت سوالات." });
    } finally {
      setLoading(false);
    }
  }, [formId]);

  useEffect(() => { loadQuestions(); }, [loadQuestions]);

  const startEdit = (q) => setEditQ(buildQuestion(q));
  const startNew = () => setEditQ(buildQuestion());

  const handleEditChange = (field, value) =>
    setEditQ((prev) => ({ ...prev, [field]: value }));

  const handleOptionChange = (oi, field, value) =>
    setEditQ((prev) => ({
      ...prev,
      options: prev.options.map((o, idx) => (idx === oi ? { ...o, [field]: value } : o)),
    }));

  const addOption = () =>
    setEditQ((prev) => ({
      ...prev,
      options: [...prev.options, { _cid: makeClientId(), answer: "", is_correct: false }],
    }));

  const removeOption = (oi) =>
    setEditQ((prev) => ({ ...prev, options: prev.options.filter((_, idx) => idx !== oi) }));

  const handleSave = async () => {
    if (!editQ.question.trim()) {
      setAlert({ type: "warning", message: "متن سوال الزامی است." });
      return;
    }
    setSaving(true);
    setAlert(null);
    try {
      const payload = {
        ...(editQ.id ? { id: editQ.id } : {}),
        question: editQ.question.trim(),
        answer: editQ.answer || null,
        score: Number(editQ.score) || 0,
        required: !!editQ.required,
        title: editQ.title || null,
        type: Number(editQ.type) || 0,
        multi_choice: Number(editQ.type) === 4 ? false : !!editQ.multi_choice,
        rtl: !!editQ.rtl,
        options: (Number(editQ.type) === 4 ? [] : editQ.options).map((o) => ({
          ...(o.id ? { id: o.id } : {}),
          answer: o.answer,
          is_correct: !!o.is_correct,
        })),
      };
      await upsertSupportFormQuestion(formId, payload);
      setAlert({ type: "success", message: editQ.id ? "سوال ویرایش شد." : "سوال اضافه شد." });
      setEditQ(null);
      await loadQuestions();
    } catch {
      setAlert({ type: "danger", message: "خطا در ذخیره سوال." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setSaving(true);
    try {
      await deleteSupportFormQuestion(formId, pendingDelete.id);
      setAlert({ type: "success", message: "سوال حذف شد." });
      await loadQuestions();
    } catch {
      setAlert({ type: "danger", message: "خطا در حذف سوال." });
    } finally {
      setSaving(false);
      setDeleteModal(false);
      setPendingDelete(null);
    }
  };

  return (
    <div>
      <DeleteModal
        show={deleteModal}
        onDeleteClick={handleDelete}
        onCloseClick={() => { setDeleteModal(false); setPendingDelete(null); }}
      />
      {alert && <Alert color={alert.type} className="mb-3">{alert.message}</Alert>}

      <div className="d-flex justify-content-end mb-3">
        <Button color="primary" onClick={startNew}>
          <i className="mdi mdi-plus me-1" />
          سوال جدید
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-4"><Spinner color="primary" /></div>
      ) : questions.length === 0 ? (
        <div className="text-center py-4 text-muted">سوالی ثبت نشده است.</div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {questions.map((q, i) => (
            <Card key={q._cid} className="border mb-0">
              <CardBody>
                <div className="d-flex align-items-start justify-content-between gap-2">
                  <div className="flex-grow-1">
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <Badge color="secondary">{i + 1}</Badge>
                      {q.code && <Badge color="light" className="text-dark border font-monospace">{q.code}</Badge>}
                      <span className="fw-semibold">{q.question}</span>
                    </div>
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      <Badge color={q.type === 0 ? "light" : "info"} className="text-dark border">
                        {q.type === 0 ? "تشریحی" : q.type === 4 ? "تاریخ و ساعت تماس بعدی" : "چندگزینه‌ای"}
                      </Badge>
                      {q.required && <Badge color="danger">اجباری</Badge>}
                      {q.multi_choice && <Badge color="warning">چندانتخابی</Badge>}
                      {q.rtl && <Badge color="light" className="text-dark border">RTL</Badge>}
                      {q.score > 0 && <Badge color="light" className="text-dark border">امتیاز: {q.score}</Badge>}
                    </div>
                    {q.options.length > 0 && (
                      <div className="mt-2 d-flex flex-wrap gap-1">
                        {q.options.map((o, oi) => (
                          <Badge key={oi} color={o.is_correct ? "success" : "light"} className="text-dark border">
                            {o.answer}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="d-flex gap-1 flex-shrink-0">
                    <Button size="sm" color="warning" onClick={() => startEdit(q)}>ویرایش</Button>
                    <Button size="sm" color="danger" onClick={() => { setPendingDelete(q); setDeleteModal(true); }}>حذف</Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {editQ && (
        <Modal isOpen toggle={() => setEditQ(null)} size="lg" centered>
          <ModalHeader toggle={() => setEditQ(null)}>
            {editQ.id ? "ویرایش سوال" : "سوال جدید"}
          </ModalHeader>
          <ModalBody>
            {alert && <Alert color={alert.type} className="mb-3">{alert.message}</Alert>}
            <Row className="g-3">
              <Col md="12">
                <FormGroup>
                  <Label>متن سوال *</Label>
                  <Input
                    value={editQ.question}
                    onChange={(e) => handleEditChange("question", e.target.value)}
                    placeholder="متن سوال را وارد کنید"
                  />
                </FormGroup>
              </Col>
              <Col md="6">
                <FormGroup>
                  <Label>عنوان (اختیاری)</Label>
                  <Input
                    value={editQ.title}
                    onChange={(e) => handleEditChange("title", e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md="6">
                <FormGroup>
                  <Label>پاسخ پیش‌فرض (اختیاری)</Label>
                  <Input
                    value={editQ.answer}
                    onChange={(e) => handleEditChange("answer", e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md="4">
                <FormGroup>
                  <Label>نوع</Label>
                  <Input
                    type="select"
                    value={editQ.type}
                    onChange={(e) => handleEditChange("type", Number(e.target.value))}
                  >
                    <option value={0}>تشریحی</option>
                    <option value={1}>چندگزینه‌ای</option>
                    <option value={4}>تاریخ و ساعت تماس بعدی</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md="2">
                <FormGroup>
                  <Label>امتیاز</Label>
                  <Input
                    type="number"
                    value={editQ.score}
                    onChange={(e) => handleEditChange("score", e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md="6" className="d-flex align-items-center gap-4 pt-4">
                <div
                  className="form-check"
                  role="button"
                  tabIndex={0}
                  style={{ cursor: "pointer" }}
                  onClick={() => handleEditChange("required", !editQ.required)}
                  onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); handleEditChange("required", !editQ.required); } }}
                >
                  <input
                    type="checkbox"
                    id="qRequired"
                    className="form-check-input"
                    checked={!!editQ.required}
                    readOnly
                  />
                  <label className="form-check-label" htmlFor="qRequired" style={{ pointerEvents: "none" }}>اجباری</label>
                </div>
                {editQ.type === 1 && (
                  <div
                    className="form-check"
                    role="button"
                    tabIndex={0}
                    style={{ cursor: "pointer" }}
                    onClick={() => handleEditChange("multi_choice", !editQ.multi_choice)}
                    onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); handleEditChange("multi_choice", !editQ.multi_choice); } }}
                  >
                    <input
                      type="checkbox"
                      id="qMulti"
                      className="form-check-input"
                      checked={!!editQ.multi_choice}
                      readOnly
                    />
                    <label className="form-check-label" htmlFor="qMulti" style={{ pointerEvents: "none" }}>چندانتخابی</label>
                  </div>
                )}
                <div
                  className="form-check"
                  role="button"
                  tabIndex={0}
                  style={{ cursor: "pointer" }}
                  onClick={() => handleEditChange("rtl", !editQ.rtl)}
                  onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); handleEditChange("rtl", !editQ.rtl); } }}
                >
                  <input
                    type="checkbox"
                    id="qRtl"
                    className="form-check-input"
                    checked={!!editQ.rtl}
                    readOnly
                  />
                  <label className="form-check-label" htmlFor="qRtl" style={{ pointerEvents: "none" }}>RTL</label>
                </div>
              </Col>

              {editQ.type === 1 && (
                <Col md="12">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <Label className="mb-0">گزینه‌ها</Label>
                    <Button size="sm" color="light" type="button" onClick={addOption}>افزودن گزینه</Button>
                  </div>
                  {editQ.options.map((o, oi) => (
                    <div key={o._cid} className="d-flex gap-2 align-items-center mb-2">
                      <Input
                        value={o.answer}
                        onChange={(e) => handleOptionChange(oi, "answer", e.target.value)}
                        placeholder={`گزینه ${oi + 1}`}
                      />
                      <div
                        className="form-check flex-shrink-0"
                        role="button"
                        tabIndex={0}
                        style={{ cursor: "pointer" }}
                        onClick={() => handleOptionChange(oi, "is_correct", !o.is_correct)}
                        onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); handleOptionChange(oi, "is_correct", !o.is_correct); } }}
                      >
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id={`optCorrect_${oi}`}
                          checked={!!o.is_correct}
                          readOnly
                        />
                        <label className="form-check-label" htmlFor={`optCorrect_${oi}`} style={{ pointerEvents: "none" }}>درست</label>
                      </div>
                      <Button size="sm" color="danger" outline onClick={() => removeOption(oi)}>حذف</Button>
                    </div>
                  ))}
                </Col>
              )}
            </Row>
            <div className="d-flex justify-content-end gap-2 mt-4">
              <Button color="light" onClick={() => setEditQ(null)}>انصراف</Button>
              <Button color="primary" onClick={handleSave} disabled={saving}>
                {saving ? "در حال ذخیره..." : "ذخیره"}
              </Button>
            </div>
          </ModalBody>
        </Modal>
      )}
    </div>
  );
};

// ─── Advisers Tab ──────────────────────────────────────────────────────────────

export const supportFormAdviserCandidatesQueryKey = ({ supportFormId, page, limit = 10, gradeId, search = "", sortBy = "id", sortOrder = "DESC" }) => [
  "support-forms", Number(supportFormId), "adviser-candidates", Number(page), Number(limit), gradeId ? Number(gradeId) : null, String(search).trim(), sortBy, sortOrder,
];

export const AdvisersTab = ({ formId }) => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, lastPage: 1 });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [deleteModal, setDeleteModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [attachSearch, setAttachSearch] = useState("");
  const [attachGradeId, setAttachGradeId] = useState("");
  const [attachResults, setAttachResults] = useState([]);
  const [attachLoading, setAttachLoading] = useState(false);
  const [attachError, setAttachError] = useState("");
  const [attachMeta, setAttachMeta] = useState({ page: 1, limit: 10, total: 0, lastPage: 1 });
  const [selectedCandidateIds, setSelectedCandidateIds] = useState(() => new Set());
  const [attaching, setAttaching] = useState(false);
  const [allGrades, setAllGrades] = useState([]);
  const candidateAbortRef = useRef(null);
  const candidateDebounceRef = useRef(null);
  const candidateQueryKeyRef = useRef(null);
  const pendingToggleIds = useRef(new Set());
  const [toggleLoadingIds, setToggleLoadingIds] = useState({});

  useEffect(() => {
    getGrades({ page: 1, limit: 200 })
      .then((res) => setAllGrades(res.items || []))
      .catch(() => {});
  }, []);

  const fetchData = useCallback(
    async (page = 1, q = search) => {
      setLoading(true);
      setAlert(null);
      try {
        const res = await getSupportFormAdvisers(formId, { page, limit: 10, search: q || undefined });
        setData(res.items || []);
        setMeta(res.pagination || { page, limit: 10, total: 0, lastPage: 1 });
      } catch {
        setAlert({ type: "danger", message: "خطا در دریافت مشاوران." });
      } finally {
        setLoading(false);
      }
    },
    [formId, search]
  );

  useEffect(() => { fetchData(1); }, [fetchData]);

  const handleToggleActive = async (row) => {
    const adviserId = row?.adviser_id || row?.adviser?.id;
    if (!adviserId || pendingToggleIds.current.has(String(adviserId))) return;
    const previousValue = normalizeSupportFormActiveValue(row?.is_active);
    const nextValue = previousValue === 1 ? 0 : 1;
    pendingToggleIds.current.add(String(adviserId));
    setToggleLoadingIds((current) => ({ ...current, [adviserId]: true }));
    setActionLoading(adviserId);
    setData((current) => current.map((item) =>
      (item?.adviser_id || item?.adviser?.id) === adviserId ? { ...item, is_active: nextValue } : item
    ));
    try {
      const updated = await toggleSupportFormAdviserActive(formId, adviserId, nextValue);
      setData((current) => current.map((item) =>
        (item?.adviser_id || item?.adviser?.id) === adviserId
          ? { ...item, ...updated, is_active: updated.is_active }
          : item
      ));
      window.dispatchEvent(new CustomEvent("adviser-support-form-active-changed", {
        detail: { supportFormId: Number(formId), adviserId: Number(adviserId), isActive: updated.is_active },
      }));
    } catch {
      setData((current) => current.map((item) =>
        (item?.adviser_id || item?.adviser?.id) === adviserId ? { ...item, is_active: previousValue } : item
      ));
      setAlert({ type: "danger", message: "خطا در تغییر وضعیت مشاور." });
    } finally {
      pendingToggleIds.current.delete(String(adviserId));
      setToggleLoadingIds((current) => ({ ...current, [adviserId]: false }));
      setActionLoading(null);
    }
  };

  const fetchCandidates = useCallback(async (page = 1, candidateSearch = attachSearch, gradeId = attachGradeId) => {
    candidateAbortRef.current?.abort();
    const controller = new AbortController();
    candidateAbortRef.current = controller;
    const queryKey = supportFormAdviserCandidatesQueryKey({ supportFormId: formId, page, limit: 10, gradeId, search: candidateSearch, sortBy: "id", sortOrder: "DESC" });
    candidateQueryKeyRef.current = JSON.stringify(queryKey);
    setAttachLoading(true);
    setAttachError("");
    try {
      const res = await getSupportFormAdviserCandidates(formId, {
        page,
        limit: 10,
        gradeId: gradeId ? Number(gradeId) : undefined,
        search: candidateSearch.trim() || undefined,
        sortBy: "id",
        sortOrder: "DESC",
      }, controller.signal);
      if (candidateQueryKeyRef.current === JSON.stringify(queryKey)) {
        setAttachResults(res.items || []);
        setAttachMeta(res.pagination || { page, limit: 10, total: 0, lastPage: 1 });
      }
    } catch (error) {
      if (error?.code !== "ERR_CANCELED") setAttachError("خطا در دریافت مشاوران قابل افزودن.");
    } finally {
      if (candidateAbortRef.current === controller) setAttachLoading(false);
    }
  }, [attachGradeId, attachSearch, formId]);

  useEffect(() => {
    clearTimeout(candidateDebounceRef.current);
    candidateDebounceRef.current = setTimeout(() => fetchCandidates(1, attachSearch, attachGradeId), 350);
    return () => clearTimeout(candidateDebounceRef.current);
  }, [attachGradeId, attachSearch, fetchCandidates]);

  useEffect(() => () => candidateAbortRef.current?.abort(), []);

  const handleDetach = async () => {
    const adviserId = pendingDelete?.adviser_id || pendingDelete?.adviser?.id;
    if (!adviserId) return;
    setActionLoading(adviserId);
    try {
      await detachSupportFormAdviser(formId, adviserId);
      await Promise.all([fetchData(meta.page), fetchCandidates(attachMeta.page)]);
      setAlert({ type: "success", message: "مشاور حذف شد." });
    } catch {
      setAlert({ type: "danger", message: "خطا در حذف مشاور." });
    } finally {
      setActionLoading(null);
      setDeleteModal(false);
      setPendingDelete(null);
    }
  };

  const handleBulkAttach = async () => {
    const adviserIds = Array.from(selectedCandidateIds);
    if (!adviserIds.length || attaching) return;
    setAttaching(true);
    try {
      await bulkAttachSupportFormAdvisers(formId, adviserIds);
      setSelectedCandidateIds(new Set());
      await Promise.all([fetchData(meta.page), fetchCandidates(1)]);
      setAlert({ type: "success", message: `${adviserIds.length.toLocaleString("fa-IR")} مشاور اضافه شد.` });
    } catch (error) {
      setAlert({ type: "danger", message: adviserLimitMessage(error) || "خطا در افزودن مشاوران." })
    } finally {
      setAttaching(false);
    }
  };

  const toggleCandidateSelection = useCallback((adviserId) => {
    const normalizedId = Number(adviserId);
    if (!Number.isFinite(normalizedId) || attaching) return;
    setSelectedCandidateIds((current) => {
      const next = new Set(current);
      if (next.has(normalizedId)) next.delete(normalizedId);
      else next.add(normalizedId);
      return next;
    });
  }, [attaching]);

  const advisersColumns = useMemo(
    () => [
      { id: "code", header: "کد", enableSorting: false, cell: ({ row }) => row.original?.adviser?.code || "-" },
      { id: "name", header: "نام", enableSorting: false, cell: ({ row }) => row.original?.adviser?.user?.name || "-" },
      { id: "phone", header: "تلفن", enableSorting: false, cell: ({ row }) => row.original?.adviser?.user?.phone || "-" },
      { id: "ssn", header: "کد ملی", enableSorting: false, cell: ({ row }) => row.original?.adviser?.user?.ssn || "-" },
      {
        id: "is_active",
        header: "وضعیت",
        enableSorting: false,
        cell: ({ row }) => (
          <Badge color={normalizeSupportFormActive(row.original?.is_active) ? "success" : "secondary"}>
            {normalizeSupportFormActive(row.original?.is_active) ? "فعال" : "غیرفعال"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "عملیات",
        enableSorting: false,
        cell: ({ row }) => {
          const adviserId = row.original?.adviser_id || row.original?.adviser?.id;
          return (
            <div className="d-flex gap-1">
              <Button
                size="sm"
                color={normalizeSupportFormActive(row.original?.is_active) ? "danger" : "success"}
                disabled={Boolean(toggleLoadingIds[adviserId])}
                onClick={() => handleToggleActive(row.original)}
              >
                {normalizeSupportFormActive(row.original?.is_active) ? "غیرفعال" : "فعال"}
              </Button>
              <Button
                size="sm"
                color="secondary"
                disabled={actionLoading === adviserId}
                onClick={() => { setPendingDelete(row.original); setDeleteModal(true); }}
              >
                حذف
              </Button>
            </div>
          );
        },
      },
    ],
    [actionLoading, toggleLoadingIds]
  );

  const candidateColumns = useMemo(
    () => [
      { id: "code", header: "کد", enableSorting: false, cell: ({ row }) => row.original?.code || row.original?.adviser?.code || "-" },
      { id: "name", header: "نام", enableSorting: false, cell: ({ row }) => row.original?.user?.name || row.original?.adviser?.user?.name || "-" },
      { id: "phone", header: "تلفن", enableSorting: false, cell: ({ row }) => row.original?.user?.phone || row.original?.adviser?.user?.phone || "-" },
      {
        id: "grades",
        header: "پایه‌ها",
        enableSorting: false,
        cell: ({ row }) => {
          const grades = row.original?.grades || [];
          if (!grades.length) return <span className="text-muted">-</span>;
          return (
            <div className="d-flex flex-wrap gap-1">
              {grades.map((g) => (
                <Badge key={g.id} color="info" className="font-size-11">{g.name}</Badge>
              ))}
            </div>
          );
        },
      },
      {
        id: "select",
        header: "انتخاب",
        enableSorting: false,
        cell: ({ row }) => {
          const adviserId = row.original?.adviser_id || row.original?.adviser?.id || row.original?.id;
          const selected = selectedCandidateIds.has(Number(adviserId));
          return (
            <div
              className="form-check d-inline-flex align-items-center justify-content-center p-2 support-form-question-check"
              role="button"
              tabIndex={attaching ? -1 : 0}
              aria-disabled={attaching}
              onClick={() => toggleCandidateSelection(adviserId)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggleCandidateSelection(adviserId);
                }
              }}
            >
              <input
                type="checkbox"
                className="form-check-input mt-0"
                aria-label={`انتخاب مشاور ${adviserId}`}
                checked={selected}
                disabled={attaching}
                readOnly
              />
            </div>
          );
        },
      },
    ],
    [attaching, selectedCandidateIds, toggleCandidateSelection]
  );

  return (
    <div>
      <DeleteModal
        show={deleteModal}
        onDeleteClick={handleDetach}
        onCloseClick={() => { setDeleteModal(false); setPendingDelete(null); }}
      />
      {alert && <Alert color={alert.type} className="mb-3">{alert.message}</Alert>}

      <Card className="border mb-4">
        <CardHeader className="bg-light"><h6 className="mb-0">افزودن مشاور</h6></CardHeader>
        <CardBody>
          <Form onSubmit={(event) => { event.preventDefault(); clearTimeout(candidateDebounceRef.current); fetchCandidates(1); }}>
            <Row className="g-2 align-items-end">
              <Col md="5">
                <Label className="form-label mb-1" htmlFor="adviser-candidate-search">جستجوی متنی</Label>
                <InputGroup>
                  <InputGroupText><i className="bx bx-search" /></InputGroupText>
                  <Input
                    id="adviser-candidate-search"
                    value={attachSearch}
                    onChange={(e) => setAttachSearch(e.target.value)}
                    placeholder="کد ملی، نام کاربری یا تلفن"
                  />
                </InputGroup>
              </Col>
              <Col md="4">
                <Label className="form-label mb-1" htmlFor="adviser-candidate-grade">فیلتر پایه</Label>
                <InputGroup>
                  <InputGroupText><i className="bx bx-book" /></InputGroupText>
                  <Input
                    id="adviser-candidate-grade"
                    type="select"
                    value={attachGradeId}
                    onChange={(e) => setAttachGradeId(e.target.value)}
                  >
                    <option value="">همه پایه‌ها</option>
                    {allGrades.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </Input>
                </InputGroup>
              </Col>
              <Col md="3" className="d-flex align-items-end gap-2">
                <Button color="primary" type="submit" className="w-100" disabled={attachLoading}>
                  جستجو
                </Button>
                <Button
                  color="light"
                  type="button"
                  className="flex-shrink-0"
                  onClick={() => { setAttachSearch(""); setAttachGradeId(""); }}
                  disabled={attachLoading}
                >
                  ریست
                </Button>
              </Col>
            </Row>
          </Form>
          <div className="mt-3">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <span className="text-muted">{Number(attachMeta.total || 0).toLocaleString("fa-IR")} مشاور قابل افزودن — {selectedCandidateIds.size.toLocaleString("fa-IR")} انتخاب‌شده</span>
                <Button color="success" type="button" onClick={handleBulkAttach} disabled={attaching || selectedCandidateIds.size === 0}>
                  {attaching ? <><Spinner size="sm" className="ms-1" />در حال افزودن...</> : "افزودن مشاوران انتخاب‌شده"}
                </Button>
              </div>
              {attachError && <Alert color="danger">{attachError}<Button type="button" color="link" onClick={() => fetchCandidates(attachMeta.page)}>تلاش دوباره</Button></Alert>}
              <TableContainer
                columns={candidateColumns}
                data={attachResults}
                isGlobalFilter={false}
                isPagination={false}
                isLoading={attachLoading}
                tableClass="table-bordered table-nowrap dt-responsive nowrap w-100"
              />
              {!attachLoading && !attachError && attachResults.length === 0 && <div className="text-center text-muted py-3">مشاور قابل افزودنی یافت نشد.</div>}
              {Number(attachMeta.lastPage) > 1 && <Paginations
                perPageData={10}
                data={attachResults}
                totalRecords={Number(attachMeta.total || 0)}
                totalPages={Number(attachMeta.lastPage || 1)}
                currentPage={Number(attachMeta.page || 1)}
                setCurrentPage={(page) => fetchCandidates(page)}
                isShowingPageLength
                paginationDiv="col-sm-auto"
                paginationClass="pagination pagination-sm mb-0"
              />}
            </div>
        </CardBody>
      </Card>

      <Form
        className="mb-3"
        onSubmit={(e) => { e.preventDefault(); fetchData(1, search); }}
      >
        <Row className="g-2 align-items-end">
          <Col md="8">
            <InputGroup>
              <InputGroupText><i className="bx bx-search" /></InputGroupText>
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در مشاوران متصل"
              />
            </InputGroup>
          </Col>
          <Col md="4" className="d-flex gap-2">
            <Button color="primary" type="submit" className="w-100" disabled={loading}>جستجو</Button>
            <Button color="light" type="button" className="w-100" onClick={() => { setSearch(""); fetchData(1, ""); }}>ریست</Button>
          </Col>
        </Row>
      </Form>

      {loading ? (
        <div className="text-center py-4"><Spinner color="primary" /></div>
      ) : (
        <>
          <TableContainer
            columns={advisersColumns}
            data={data}
            isGlobalFilter={false}
            isPagination={false}
            isLoading={loading}
            tableClass="table-bordered table-nowrap dt-responsive nowrap w-100"
          />
          <Paginations
            perPageData={meta.limit}
            data={data}
            totalRecords={meta.total}
            currentPage={meta.page}
            setCurrentPage={(page) => fetchData(page)}
            isShowingPageLength
            paginationDiv="col-sm-auto"
            paginationClass="pagination pagination-sm mb-0"
          />
        </>
      )}
    </div>
  );
};

// ─── Students Tab (per adviser) ────────────────────────────────────────────────

export const StudentsTab = ({ formId, schoolId }) => {
  const { user, hasPermission } = useAuth();
  const canArchive = canManageAdviserStudentArchive(user, hasPermission);
  const [advisers, setAdvisers] = useState([]);
  const [advisersLoading, setAdvisersLoading] = useState(false);
  const [advisersPagination, setAdvisersPagination] = useState({ page: 1, lastPage: 1, total: 0 });
  const [adviserSearch, setAdviserSearch] = useState("");
  const [selectedAdviser, setSelectedAdviser] = useState("");
  const [selectedAdviserOption, setSelectedAdviserOption] = useState(null);
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, lastPage: 1 });
  const [search, setSearch] = useState("");
  const [archiveFilter, setArchiveFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [deleteModal, setDeleteModal] = useState(false);
  const [bulkDeleteModal, setBulkDeleteModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [pendingArchive, setPendingArchive] = useState(null);

  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidateResults, setCandidateResults] = useState([]);
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [selectedCandidates, setSelectedCandidates] = useState(new Set());
  const [attachLoading, setAttachLoading] = useState(false);

  const [tagModal, setTagModal] = useState(false);
  const [parentTags, setParentTags] = useState([]);
  const [selectedParentTag, setSelectedParentTag] = useState("");
  const [tagValues, setTagValues] = useState([]);
  const [selectedTagValue, setSelectedTagValue] = useState("");
  const [parentTagsLoading, setParentTagsLoading] = useState(false);
  const [parentTagsPagination, setParentTagsPagination] = useState({ page: 1, lastPage: 1, total: 0 });
  const [parentTagSearch, setParentTagSearch] = useState("");
  const [tagValuesLoading, setTagValuesLoading] = useState(false);
  const [tagAlert, setTagAlert] = useState(null);
  const parentTagsRequest = useRef(0);
  const tagValuesRequest = useRef(0);
  const parentTagSearchTimer = useRef(null);
  const advisersRequest = useRef(0);
  const adviserSearchTimer = useRef(null);

  const loadAdvisers = useCallback((page = 1, searchValue = "", append = false) => {
    const requestId = ++advisersRequest.current;
    setAdvisersLoading(true);
    getSupportFormAdvisers(formId, { page, limit: 50, search: searchValue || undefined })
      .then((res) => {
        if (requestId !== advisersRequest.current) return;
        const nextItems = res.items || [];
        setAdvisers((current) => {
          if (!append) return nextItems;
          const byId = new Map(current.map((item) => [String(item.adviser_id || item.adviser?.id || item.id), item]));
          nextItems.forEach((item) => byId.set(String(item.adviser_id || item.adviser?.id || item.id), item));
          return Array.from(byId.values());
        });
        setAdvisersPagination(res.pagination || { page, lastPage: 1, total: nextItems.length });
      })
      .catch(() => { if (requestId === advisersRequest.current) setAlert({ type: "danger", message: "خطا در دریافت مشاوران." }); })
      .finally(() => { if (requestId === advisersRequest.current) setAdvisersLoading(false); });
  }, [formId]);

  useEffect(() => {
    setAdvisers([]);
    setAdviserSearch("");
    setAdvisersPagination({ page: 1, lastPage: 1, total: 0 });
    loadAdvisers(1, "", false);
    return () => { clearTimeout(adviserSearchTimer.current); advisersRequest.current += 1; };
  }, [formId, loadAdvisers]);

  const adviserOptions = useMemo(() => advisers.map((item) => {
    const adviser = item?.adviser || item;
    const userInfo = adviser?.user || {};
    const id = item?.adviser_id || adviser?.id || item?.id;
    const name = userInfo.name || adviser?.name || adviser?.code || `مشاور ${id}`;
    const detail = [adviser?.code, userInfo.phone, userInfo.ssn].filter(Boolean).join(" • ");
    return { value: String(id), label: name, detail };
  }), [advisers]);

  const searchAdvisers = (inputValue, actionMeta) => {
    if (actionMeta.action !== "input-change") return inputValue;
    setAdviserSearch(inputValue);
    clearTimeout(adviserSearchTimer.current);
    adviserSearchTimer.current = setTimeout(() => loadAdvisers(1, inputValue.trim(), false), 350);
    return inputValue;
  };

  const loadMoreAdvisers = () => {
    const page = Number(advisersPagination.page || 1);
    const lastPage = Number(advisersPagination.lastPage || 1);
    if (advisersLoading || page >= lastPage) return;
    loadAdvisers(page + 1, adviserSearch.trim(), true);
  };

  const fetchStudents = useCallback(
    async (page = 1, q = search, archive = archiveFilter) => {
      if (!selectedAdviser) return;
      setLoading(true);
      setAlert(null);
      try {
        const res = await getSupportFormAdviserStudents(formId, selectedAdviser, {
          page,
          limit: 10,
          search: q || undefined,
          archive,
        });
        setData(res.items || []);
        setMeta(res.pagination || { page, limit: 10, total: 0, lastPage: 1 });
      } catch {
        setAlert({ type: "danger", message: "خطا در دریافت دانش‌آموزان." });
      } finally {
        setLoading(false);
      }
    },
    [archiveFilter, formId, selectedAdviser, search]
  );

  useEffect(() => {
    setData([]);
    setMeta({ page: 1, limit: 10, total: 0, lastPage: 1 });
    if (selectedAdviser) fetchStudents(1);
  }, [selectedAdviser]);

  const handleAutoImport = async () => {
    if (!selectedAdviser) return;
    setActionLoading(true);
    try {
      const res = await autoImportAdviserStudents(formId, selectedAdviser);
      const d = res?.data || res || {};
      const added = d.added ?? "-";
      const skipped = d.skipped ?? "-";
      setAlert({ type: "success", message: `وارد شد: ${added} | رد شد: ${skipped}` });
      await fetchStudents(1);
    } catch (error) {
      const conflict = adviserCapacityConflict(error);
      if (conflict) { await fetchStudents(1); notifyCapacityChanged(formId); }
      setAlert({ type: "danger", message: conflict?.message || "خطا در وارد کردن دانش‌آموزان." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleArchive = async () => {
    const row = pendingArchive;
    if (!row || actionLoading) return;
    if (!canArchive || !selectedAdviser) {
      setAlert({ type: "danger", message: "دسترسی آرشیو این تخصیص در دسترس نیست." });
      setPendingArchive(null);
      return;
    }
    if (!row.id) {
      setAlert({ type: "danger", message: "شناسه تخصیص دانش‌آموز در پاسخ فهرست وجود ندارد." });
      setPendingArchive(null);
      return;
    }
    const restoring = isArchivedAssignment(row);
    setActionLoading(row.id);
    try {
      let resolvedSchoolId = schoolId;
      if (!resolvedSchoolId) {
        const form = await getSupportForm(formId);
        const details = form?.data || form;
        resolvedSchoolId = details?.school_id ?? details?.schoolId ?? details?.school?.id;
      }
      if (!resolvedSchoolId) throw new Error("missing-school-id");
      await setSupportFormAdviserStudentArchive(formId, selectedAdviser, row.id, resolvedSchoolId, restoring);
      setPendingArchive(null);
      await fetchStudents(1);
      window.dispatchEvent(new CustomEvent("support-form-assignment-archive-changed", { detail: { formId: String(formId) } }));
      setAlert({ type: "success", message: restoring ? "تخصیص بازگردانده شد." : "تخصیص آرشیو شد." });
    } catch (error) {
      const status = error?.response?.status;
      const conflict = adviserCapacityConflict(error);
      if (conflict) { await fetchStudents(1); notifyCapacityChanged(formId); }
      setAlert({ type: "danger", message: conflict?.message || (error?.message === "missing-school-id"
        ? "شناسه مجموعهٔ فرم تماس در دسترس نیست. صفحه را دوباره بارگذاری کنید."
        : status === 403
        ? "شما اجازهٔ آرشیو یا بازگردانی این تخصیص را ندارید."
        : status === 404 ? "این تخصیص یا فرم تماس پیدا نشد."
          : "تغییر وضعیت آرشیو انجام نشد.") });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDetachOne = async () => {
    const studentId = pendingDelete?.student_id || pendingDelete?.student?.id;
    if (!studentId || !selectedAdviser) return;
    setActionLoading(true);
    try {
      await detachSupportFormAdviserStudent(formId, selectedAdviser, studentId);
      await fetchStudents(meta.page);
      setAlert({ type: "success", message: "دانش‌آموز حذف شد." });
    } catch {
      setAlert({ type: "danger", message: "خطا در حذف دانش‌آموز." });
    } finally {
      setActionLoading(false);
      setDeleteModal(false);
      setPendingDelete(null);
    }
  };

  const handleDetachAll = async () => {
    if (!selectedAdviser) return;
    setActionLoading(true);
    try {
      await detachSupportFormAdviserStudents(formId, selectedAdviser);
      await fetchStudents(1);
      setAlert({ type: "success", message: "تمام دانش‌آموزان حذف شدند." });
    } catch {
      setAlert({ type: "danger", message: "خطا در حذف دانش‌آموزان." });
    } finally {
      setActionLoading(false);
      setBulkDeleteModal(false);
    }
  };

  const handleCandidateSearch = async (e) => {
    e.preventDefault();
    if (!candidateSearch.trim() || !selectedAdviser) return;
    setCandidateLoading(true);
    try {
      const res = await getSupportFormAdviserStudentCandidates(formId, selectedAdviser, {
        page: 1,
        limit: 20,
        search: candidateSearch.trim(),
      });
      setCandidateResults(res.items || []);
      if (!res.items?.length) setAlert({ type: "warning", message: "دانش‌آموزی یافت نشد." });
    } catch {
      setAlert({ type: "danger", message: "خطا در جستجوی دانش‌آموز." });
    } finally {
      setCandidateLoading(false);
    }
  };

  const toggleCandidate = (id) => {
    setSelectedCandidates((prev) => {
      const next = new Set(prev);
      const k = String(id);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });
  };

  const handleAttachSelected = async () => {
    if (!selectedCandidates.size || !selectedAdviser) return;
    setAttachLoading(true);
    try {
      await attachSupportFormAdviserStudents(formId, selectedAdviser, {
        studentIds: Array.from(selectedCandidates).map(Number),
      });
      setSelectedCandidates(new Set());
      await fetchStudents(meta.page);
      setAlert({ type: "success", message: "دانش‌آموزان اضافه شدند." });
    } catch (error) {
      const conflict = adviserCapacityConflict(error);
      if (conflict) { await fetchStudents(1); notifyCapacityChanged(formId); }
      setAlert({ type: "danger", message: conflict?.message || "خطا در افزودن دانش‌آموزان." });
    } finally {
      setAttachLoading(false);
    }
  };

  const handleAttachByTag = async (payload) => {
    if (!selectedAdviser) return;
    setAttachLoading(true);
    setTagAlert(null);
    try {
      const res = await attachSupportFormAdviserStudentsByTag(formId, selectedAdviser, payload);
      const d = res?.data || res || {};
      const added = Number(d.added || 0);
      const skipped = Number(d.skipped || 0);
      const matched = Number(d.matched || 0);
      if (added > 0) {
        await fetchStudents(1);
        setTagAlert({ type: "success", message: `${added.toLocaleString("fa-IR")} دانش‌آموز اضافه شد${skipped ? ` و ${skipped.toLocaleString("fa-IR")} مورد تکراری رد شد` : ""}.` });
      } else if (matched > 0 || skipped > 0) {
        setTagAlert({ type: "warning", message: "دانش‌آموزان این تگ قبلاً به مشاور اضافه شده‌اند و مورد جدیدی برای افزودن وجود ندارد." });
      } else {
        setTagAlert({ type: "warning", message: tagValues.length && !selectedTagValue
          ? "برای این سرتگ زیرتگ تعریف شده است؛ زیرتگ موردنظر را انتخاب کنید."
          : "دانش‌آموزی با تگ انتخاب‌شده در مجموعه این فرم پیدا نشد." });
      }
    } catch (error) {
      const conflict = adviserCapacityConflict(error);
      if (conflict) { await fetchStudents(1); notifyCapacityChanged(formId); }
      setTagAlert({ type: "danger", message: conflict?.message || error?.response?.data?.message || "خطا در افزودن بر اساس تگ." });
    } finally {
      setAttachLoading(false);
    }
  };

  const loadParentTags = (page = 1, searchValue = "", append = false) => {
    const requestId = ++parentTagsRequest.current;
    setParentTagsLoading(true);
    getParentTags({ page, limit: 200, search: searchValue, schoolId, rootOnly: 1, sortBy: "name", sortOrder: "ASC" })
      .then((result) => {
        if (requestId !== parentTagsRequest.current) return;
        const nextItems = result.items || [];
        setParentTags((current) => {
          if (!append) return nextItems;
          const byId = new Map(current.map((tag) => [String(tag.id), tag]));
          nextItems.forEach((tag) => byId.set(String(tag.id), tag));
          return Array.from(byId.values());
        });
        setParentTagsPagination(result.pagination || { page, lastPage: 1, total: nextItems.length });
      })
      .catch(() => { if (requestId === parentTagsRequest.current) setTagAlert({ type: "danger", message: "خطا در دریافت تگ‌ها." }); })
      .finally(() => { if (requestId === parentTagsRequest.current) setParentTagsLoading(false); });
  };

  const openTagModal = () => {
    setTagModal(true);
    setTagAlert(null);
    setSelectedParentTag("");
    setSelectedTagValue("");
    setParentTags([]);
    setTagValues([]);
    setParentTagSearch("");
    setParentTagsPagination({ page: 1, lastPage: 1, total: 0 });
    loadParentTags(1, "", false);
  };

  const loadTagValues = (parentId) => {
    const requestId = ++tagValuesRequest.current;
    setTagValues([]);
    if (!parentId) { setTagValuesLoading(false); return; }
    setTagValuesLoading(true);
    getAllParentTagValues(parentId)
      .then((items) => { if (requestId === tagValuesRequest.current) setTagValues(items || []); })
      .catch(() => { if (requestId === tagValuesRequest.current) setTagAlert({ type: "danger", message: "خطا در دریافت زیرتگ‌ها." }); })
      .finally(() => { if (requestId === tagValuesRequest.current) setTagValuesLoading(false); });
  };

  const closeTagModal = () => {
    clearTimeout(parentTagSearchTimer.current);
    parentTagsRequest.current += 1;
    tagValuesRequest.current += 1;
    setParentTagsLoading(false);
    setTagValuesLoading(false);
    setTagModal(false);
  };

  const searchParentTags = (inputValue, actionMeta) => {
    if (actionMeta.action !== "input-change") return inputValue;
    setParentTagSearch(inputValue);
    clearTimeout(parentTagSearchTimer.current);
    parentTagSearchTimer.current = setTimeout(() => loadParentTags(1, inputValue.trim(), false), 350);
    return inputValue;
  };

  const loadMoreParentTags = () => {
    const page = Number(parentTagsPagination.page || 1);
    const lastPage = Number(parentTagsPagination.lastPage || 1);
    if (parentTagsLoading || page >= lastPage) return;
    loadParentTags(page + 1, parentTagSearch.trim(), true);
  };

  const parentTagOptions = useMemo(() => parentTags.map((tag) => ({
    value: String(tag.id),
    label: tag.name || tag.title || `تگ ${tag.id}`,
    description: tag.description,
  })), [parentTags]);
  const tagValueOptions = useMemo(() => tagValues.map((tag) => ({
    value: String(tag.id),
    label: tag.value || tag.name || tag.title || `زیرتگ ${tag.id}`,
  })), [tagValues]);

  const studentsColumns = useMemo(
    () => [
      { id: "code", header: "کد", enableSorting: false, cell: ({ row }) => row.original?.student?.code || "-" },
      { id: "name", header: "نام", enableSorting: false, cell: ({ row }) => row.original?.student?.user?.name || "-" },
      { id: "ssn", header: "کد ملی", enableSorting: false, cell: ({ row }) => row.original?.student?.user?.ssn || "-" },
      { id: "phone", header: "تلفن", enableSorting: false, cell: ({ row }) => row.original?.student?.user?.phone || "-" },
      {
        id: "status",
        header: "وضعیت",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original?.status} />,
      },
      {
        id: "archive",
        header: "آرشیو",
        enableSorting: false,
        cell: ({ row }) => isArchivedAssignment(row.original) ? <Badge color="secondary">آرشیو شده</Badge> : "—",
      },
      {
        id: "actions",
        header: "عملیات",
        enableSorting: false,
        cell: ({ row }) => {
          const archived = isArchivedAssignment(row.original);
          return (
            <div className="d-flex gap-1">
              {canArchive && <Button size="sm" type="button" color={archived ? "success" : "warning"} outline
                disabled={!!actionLoading} onClick={() => setPendingArchive(row.original)}>
                {actionLoading === row.original?.id ? "در حال انجام..." : archived ? "بازگردانی" : "آرشیو"}
              </Button>}
              <Button
                size="sm"
                color="danger"
                outline
                onClick={() => { setPendingDelete(row.original); setDeleteModal(true); }}
              >
                حذف
              </Button>
            </div>
          );
        },
      },
    ],
    [actionLoading, canArchive]
  );

  const candidateColumns = useMemo(
    () => [
      {
        id: "select",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const id = row.original?.id;
          return (
            <div className="form-check" role="button" tabIndex={0} onClick={() => toggleCandidate(id)}>
              <input type="checkbox" className="form-check-input" checked={selectedCandidates.has(String(id))} readOnly />
            </div>
          );
        },
      },
      { id: "code", header: "کد", enableSorting: false, cell: ({ row }) => row.original?.code || "-" },
      { id: "name", header: "نام", enableSorting: false, cell: ({ row }) => row.original?.user?.name || "-" },
      { id: "ssn", header: "کد ملی", enableSorting: false, cell: ({ row }) => row.original?.user?.ssn || "-" },
      { id: "phone", header: "تلفن", enableSorting: false, cell: ({ row }) => row.original?.user?.phone || "-" },
    ],
    [selectedCandidates]
  );

  return (
    <div>
      <Modal isOpen={!!pendingArchive} toggle={() => { if (!actionLoading) setPendingArchive(null); }} centered>
        <ModalHeader toggle={() => { if (!actionLoading) setPendingArchive(null); }}>
          {isArchivedAssignment(pendingArchive) ? "بازگردانی تخصیص" : "آرشیو تخصیص"}
        </ModalHeader>
        <ModalBody>
          <p>{isArchivedAssignment(pendingArchive)
            ? "این دانش‌آموز از آرشیو بازگردانده شود؟"
            : "این دانش‌آموز آرشیو شود؟"}</p>
          <div className="d-flex justify-content-end gap-2">
            <Button type="button" color="light" disabled={!!actionLoading} onClick={() => setPendingArchive(null)}>انصراف</Button>
            <Button type="button" color={isArchivedAssignment(pendingArchive) ? "success" : "warning"}
              disabled={!!actionLoading} onClick={handleArchive}>
              {actionLoading ? "در حال انجام..." : isArchivedAssignment(pendingArchive) ? "بازگردانی" : "آرشیو"}
            </Button>
          </div>
        </ModalBody>
      </Modal>
      <DeleteModal
        show={deleteModal}
        onDeleteClick={handleDetachOne}
        onCloseClick={() => { setDeleteModal(false); setPendingDelete(null); }}
      />
      <DeleteModal
        show={bulkDeleteModal}
        onDeleteClick={handleDetachAll}
        onCloseClick={() => setBulkDeleteModal(false)}
      />

      {alert && <Alert color={alert.type} className="mb-3">{alert.message}</Alert>}

      <Row className="g-2 align-items-end mb-4">
        <Col md="6">
          <Label htmlFor="support-form-adviser-select">انتخاب مشاور</Label>
          <Select
            inputId="support-form-adviser-select"
            isRtl
            isClearable
            isSearchable
            menuPortalTarget={typeof document !== "undefined" ? document.body : null}
            menuPosition="fixed"
            menuPlacement="auto"
            options={adviserOptions}
            value={adviserOptions.find((option) => option.value === String(selectedAdviser)) || selectedAdviserOption}
            isLoading={advisersLoading}
            placeholder={advisersLoading && !adviserOptions.length ? "در حال دریافت مشاوران..." : "نام، کد یا شماره مشاور را جست‌وجو کنید..."}
            loadingMessage={() => "در حال دریافت مشاوران..."}
            noOptionsMessage={({ inputValue }) => inputValue ? "مشاوری مطابق جست‌وجو پیدا نشد" : "مشاوری به این فرم متصل نیست"}
            onInputChange={searchAdvisers}
            onMenuScrollToBottom={loadMoreAdvisers}
            onChange={(option) => { setSelectedAdviser(option?.value || ""); setSelectedAdviserOption(option || null); }}
            formatOptionLabel={(option) => <div><span>{option.label}</span>{option.detail && <small className="d-block text-muted">{option.detail}</small>}</div>}
            styles={TAG_SELECT_STYLES}
          />
          <small className="text-muted d-block mt-2"><i className="bx bx-search ms-1" />برای پیدا کردن سریع مشاور، بخشی از نام، کد یا شماره او را وارد کنید.</small>
        </Col>
        {selectedAdviser && (
          <Col md="6" className="d-flex gap-2">
            <Button color="info" onClick={handleAutoImport} disabled={!!actionLoading}>
              <i className="mdi mdi-import me-1" />
              وارد کردن دانش‌آموزان من
            </Button>
            <Button color="warning" outline onClick={openTagModal}>
              افزودن با تگ
            </Button>
            <Button color="danger" outline onClick={() => setBulkDeleteModal(true)}>
              حذف همه
            </Button>
          </Col>
        )}
      </Row>

      {selectedAdviser && (
        <>
          <Card className="border mb-4">
            <CardHeader className="bg-light"><h6 className="mb-0">افزودن دستی دانش‌آموز</h6></CardHeader>
            <CardBody>
              <Form onSubmit={handleCandidateSearch}>
                <Row className="g-2 align-items-end">
                  <Col md="6">
                    <InputGroup>
                      <InputGroupText><i className="bx bx-search" /></InputGroupText>
                      <Input
                        value={candidateSearch}
                        onChange={(e) => setCandidateSearch(e.target.value)}
                        placeholder="نام، کد ملی یا تلفن دانش‌آموز"
                      />
                    </InputGroup>
                  </Col>
                  <Col md="3">
                    <Button color="primary" type="submit" className="w-100" disabled={candidateLoading}>
                      {candidateLoading ? "جستجو..." : "جستجو"}
                    </Button>
                  </Col>
                  <Col md="3">
                    <Button
                      color="success"
                      type="button"
                      className="w-100"
                      disabled={attachLoading || selectedCandidates.size === 0}
                      onClick={handleAttachSelected}
                    >
                      {attachLoading ? "در حال افزودن..." : `افزودن (${selectedCandidates.size})`}
                    </Button>
                  </Col>
                </Row>
              </Form>
              {candidateResults.length > 0 && (
                <div className="mt-3">
                  <TableContainer
                    columns={candidateColumns}
                    data={candidateResults}
                    isGlobalFilter={false}
                    isPagination={false}
                    isLoading={candidateLoading}
                    tableClass="table-bordered table-nowrap dt-responsive nowrap w-100"
                  />
                </div>
              )}
            </CardBody>
          </Card>

          <Form
            className="mb-3"
            onSubmit={(e) => { e.preventDefault(); fetchStudents(1); }}
          >
            <Row className="g-2 align-items-end">
              <Col md="5">
                <InputGroup>
                  <InputGroupText><i className="bx bx-search" /></InputGroupText>
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجو در لیست" />
                </InputGroup>
              </Col>
              <Col md="3">
                <Label for="studentsArchiveFilter" className="mb-1">وضعیت آرشیو</Label>
                <Input id="studentsArchiveFilter" type="select" value={archiveFilter} onChange={(event) => {
                  setArchiveFilter(event.target.value);
                  fetchStudents(1, search, event.target.value);
                }}>
                  <option value="all">همه</option>
                  <option value="active">فعال</option>
                  <option value="archived">آرشیو شده</option>
                </Input>
              </Col>
              <Col md="4" className="d-flex gap-2">
                <Button color="primary" type="submit" className="w-100" disabled={loading}>جستجو</Button>
                <Button color="light" type="button" className="w-100" onClick={() => { setSearch(""); setArchiveFilter("all"); fetchStudents(1, "", "all"); }}>ریست</Button>
              </Col>
            </Row>
          </Form>

          {loading ? (
            <div className="text-center py-4"><Spinner color="primary" /></div>
          ) : (
            <>
              <TableContainer
                columns={studentsColumns}
                data={data}
                isGlobalFilter={false}
                isPagination={false}
                isLoading={loading}
                tableClass="table-bordered table-nowrap dt-responsive nowrap w-100"
              />
              <Paginations
                perPageData={meta.limit}
                data={data}
                totalRecords={meta.total}
                currentPage={meta.page}
                setCurrentPage={(page) => fetchStudents(page)}
                isShowingPageLength
                paginationDiv="col-sm-auto"
                paginationClass="pagination pagination-sm mb-0"
              />
            </>
          )}
        </>
      )}

      <Modal isOpen={tagModal} toggle={closeTagModal} centered size="lg">
        <ModalHeader toggle={closeTagModal}>افزودن دانش‌آموز بر اساس تگ</ModalHeader>
        <ModalBody>
          {tagAlert && <Alert color={tagAlert.type} className="mb-3">{tagAlert.message}</Alert>}
          <Row className="g-3">
            <Col md="12">
              <Label className="fw-semibold">سرتگ</Label>
              <Select
                inputId="support-form-parent-tag"
                isRtl
                isClearable
                isSearchable
                menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                menuPosition="fixed"
                className="support-tag-select"
                classNamePrefix="support-tag-select"
                options={parentTagOptions}
                value={parentTagOptions.find((option) => option.value === String(selectedParentTag)) || null}
                isLoading={parentTagsLoading}
                isDisabled={parentTagsLoading && parentTagOptions.length === 0}
                placeholder={parentTagsLoading ? "در حال دریافت تگ‌ها..." : "نام تگ را جست‌وجو کنید..."}
                loadingMessage={() => "در حال دریافت تگ‌ها..."}
                noOptionsMessage={({ inputValue }) => inputValue ? "تگی مطابق جست‌وجو پیدا نشد" : "تگی برای این مجموعه تعریف نشده است"}
                onInputChange={searchParentTags}
                onMenuScrollToBottom={loadMoreParentTags}
                onChange={(option) => {
                  const tagId = option?.value || "";
                  setSelectedParentTag(tagId);
                  setSelectedTagValue("");
                  setTagAlert(null);
                  loadTagValues(tagId);
                }}
                formatOptionLabel={(option) => <div><span>{option.label}</span>{option.description && <small className="d-block text-muted">{option.description}</small>}</div>}
                styles={TAG_SELECT_STYLES}
              />
              <small className="text-muted d-block mt-2"><i className="bx bx-search ms-1" />برای پیدا کردن سریع تگ، بخشی از نام آن را بنویسید.</small>
            </Col>
            <Col md="12">
              <Label className="fw-semibold">زیرتگ {tagValuesLoading
                ? <span className="text-muted fw-normal">(در حال بررسی)</span>
                : tagValues.length ? <span className="text-danger fw-normal">(الزامی)</span>
                  : <span className="text-muted fw-normal">(برای این سرتگ تعریف نشده)</span>}</Label>
              <Select
                inputId="support-form-child-tag"
                isRtl
                isClearable
                isSearchable
                menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                menuPosition="fixed"
                className="support-tag-select"
                classNamePrefix="support-tag-select"
                options={tagValueOptions}
                value={tagValueOptions.find((option) => option.value === String(selectedTagValue)) || null}
                isLoading={tagValuesLoading}
                isDisabled={!selectedParentTag || tagValuesLoading}
                placeholder={!selectedParentTag ? "ابتدا سرتگ را انتخاب کنید" : tagValuesLoading ? "در حال دریافت زیرتگ‌ها..." : "جست‌وجو و انتخاب زیرتگ"}
                loadingMessage={() => "در حال دریافت زیرتگ‌ها..."}
                noOptionsMessage={() => "زیرتگی یافت نشد"}
                onChange={(option) => setSelectedTagValue(option?.value || "")}
                styles={TAG_SELECT_STYLES}
              />
              {selectedParentTag && tagValues.length > 0 && !selectedTagValue && <small className="text-warning d-block mt-2"><i className="bx bx-info-circle ms-1" />دانش‌آموزان براساس زیرتگ دسته‌بندی شده‌اند؛ یک زیرتگ را انتخاب کنید.</small>}
            </Col>
          </Row>
          <div className="d-flex justify-content-end gap-2 mt-4">
            <Button color="light" onClick={closeTagModal}>انصراف</Button>
            <Button
              color="primary"
              disabled={attachLoading || tagValuesLoading || !selectedParentTag || (tagValues.length > 0 && !selectedTagValue)}
              onClick={() => {
                const payload = {};
                if (selectedParentTag) payload.tagId = Number(selectedParentTag);
                if (selectedTagValue) payload.subTagId = Number(selectedTagValue);
                handleAttachByTag(payload);
              }}
            >
              {attachLoading ? "در حال افزودن..." : "افزودن"}
            </Button>
          </div>
        </ModalBody>
      </Modal>
    </div>
  );
};

// ─── All Students Tab ──────────────────────────────────────────────────────────

export const AllStudentsTab = ({ formId, schoolId, incompleteOnly = false }) => {
  const { user, hasPermission } = useAuth();
  const canArchive = canManageAdviserStudentArchive(user, hasPermission);
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, lastPage: 1 });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [archiveFilter, setArchiveFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [pendingArchive, setPendingArchive] = useState(null);

  const fetchData = useCallback(
    async (page = 1, currentSearch = search, currentStatus = statusFilter, currentArchive = archiveFilter) => {
      setLoading(true);
      setAlert(null);
      try {
        const res = await getSupportFormAllStudents(formId, {
          page,
          limit: 10,
          search: currentSearch || undefined,
          status: incompleteOnly ? 2 : currentStatus !== "" ? currentStatus : undefined,
          archive: currentArchive,
        });
        setData(res.items || []);
        setMeta(res.pagination || { page, limit: 10, total: 0, lastPage: 1 });
      } catch {
        setAlert({ type: "danger", message: incompleteOnly ? "خطا در دریافت تماس‌های ناقص." : "خطا در دریافت دانش‌آموزان." });
      } finally {
        setLoading(false);
      }
    },
    [archiveFilter, formId, incompleteOnly, search, statusFilter]
  );

  useEffect(() => { fetchData(1); }, [formId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleArchive = async () => {
    const row = pendingArchive;
    if (!row || actionLoading) return;
    if (!canArchive || !row.id) {
      setPendingArchive(null);
      setAlert({ type: "danger", message: "شناسه تخصیص یا دسترسی آرشیو در دسترس نیست." });
      return;
    }
    const adviserId = row.adviser_id ?? row.adviser?.id;
    if (!adviserId) {
      setPendingArchive(null);
      setAlert({ type: "danger", message: "شناسه مشاور این تخصیص در پاسخ فهرست وجود ندارد." });
      return;
    }
    const restoring = isArchivedAssignment(row);
    setActionLoading(row.id);
    try {
      let resolvedSchoolId = schoolId;
      if (!resolvedSchoolId) {
        const form = await getSupportForm(formId);
        const details = form?.data || form;
        resolvedSchoolId = details?.school_id ?? details?.schoolId ?? details?.school?.id;
      }
      if (!resolvedSchoolId) throw new Error("missing-school-id");
      await setSupportFormAdviserStudentArchive(formId, adviserId, row.id, resolvedSchoolId, restoring);
      setPendingArchive(null);
      await fetchData(1);
      window.dispatchEvent(new CustomEvent("support-form-assignment-archive-changed", { detail: { formId: String(formId) } }));
      setAlert({ type: "success", message: restoring ? "تخصیص بازگردانده شد." : "تخصیص آرشیو شد." });
    } catch (error) {
      const status = error?.response?.status;
      const conflict = adviserCapacityConflict(error);
      if (conflict) { await fetchData(1); notifyCapacityChanged(formId); }
      setAlert({ type: "danger", message: conflict?.message || (error?.message === "missing-school-id"
        ? "شناسه مجموعهٔ فرم تماس در دسترس نیست. صفحه را دوباره بارگذاری کنید."
        : status === 403 ? "شما اجازهٔ آرشیو یا بازگردانی این تخصیص را ندارید."
          : status === 404 ? "این تخصیص یا فرم تماس پیدا نشد."
            : "تغییر وضعیت آرشیو انجام نشد.") });
    } finally {
      setActionLoading(null);
    }
  };

  const columns = useMemo(
    () => [
      { id: "code", header: "کد دانش‌آموز", enableSorting: false, cell: ({ row }) => row.original?.student?.code || "-" },
      { id: "name", header: "نام", enableSorting: false, cell: ({ row }) => row.original?.student?.user?.name || "-" },
      {
        id: "adviser",
        header: "مشاور",
        enableSorting: false,
        cell: ({ row }) => {
          const a = row.original?.adviser;
          return a?.user?.name || a?.code || (row.original?.adviser_id ? `مشاور ${row.original.adviser_id}` : "-");
        },
      },
      {
        id: "status",
        header: "وضعیت",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original?.status} />,
      },
      {
        id: "archive",
        header: "آرشیو",
        enableSorting: false,
        cell: ({ row }) => isArchivedAssignment(row.original) ? <Badge color="secondary">آرشیو شده</Badge> : "—",
      },
      {
        id: "actions",
        header: "عملیات",
        enableSorting: false,
        cell: ({ row }) => canArchive ? <Button size="sm" type="button" outline
          color={isArchivedAssignment(row.original) ? "success" : "warning"}
          disabled={!!actionLoading} onClick={() => setPendingArchive(row.original)}>
          {actionLoading === row.original?.id ? "در حال انجام..." : isArchivedAssignment(row.original) ? "بازگردانی" : "آرشیو"}
        </Button> : "—",
      },
    ],
    [actionLoading, canArchive]
  );

  return (
    <div>
      <Modal isOpen={!!pendingArchive} toggle={() => { if (!actionLoading) setPendingArchive(null); }} centered>
        <ModalHeader toggle={() => { if (!actionLoading) setPendingArchive(null); }}>
          {isArchivedAssignment(pendingArchive) ? "بازگردانی تخصیص" : "آرشیو تخصیص"}
        </ModalHeader>
        <ModalBody>
          <p>{isArchivedAssignment(pendingArchive)
            ? "این دانش‌آموز از آرشیو بازگردانده شود؟"
            : "این دانش‌آموز آرشیو شود؟"}</p>
          <div className="d-flex justify-content-end gap-2">
            <Button type="button" color="light" disabled={!!actionLoading} onClick={() => setPendingArchive(null)}>انصراف</Button>
            <Button type="button" color={isArchivedAssignment(pendingArchive) ? "success" : "warning"}
              disabled={!!actionLoading} onClick={handleArchive}>
              {actionLoading ? "در حال انجام..." : isArchivedAssignment(pendingArchive) ? "بازگردانی" : "آرشیو"}
            </Button>
          </div>
        </ModalBody>
      </Modal>
      {alert && <Alert color={alert.type} className="mb-3">{alert.message}</Alert>}

      <Form
        className="mb-3"
        onSubmit={(e) => { e.preventDefault(); fetchData(1); }}
      >
        <Row className="g-2 align-items-end">
          <Col md="4">
            <Label className="mb-1">جستجوی دانش‌آموز</Label>
            <InputGroup>
              <InputGroupText><i className="bx bx-search" /></InputGroupText>
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجو (نام، کد ملی)" />
            </InputGroup>
          </Col>
          {!incompleteOnly && <Col md="2">
            <Label className="mb-1">وضعیت تماس</Label>
            <Input type="select" value={statusFilter} onChange={(e) => {
              setStatusFilter(e.target.value);
              fetchData(1, search, e.target.value, archiveFilter);
            }}>
              <option value="">همه وضعیت‌ها</option>
              <option value="0">بدون وضعیت</option>
              <option value="1">تماس موفق</option>
              <option value="2">ناقص</option>
            </Input>
          </Col>}
          <Col md="2">
            <Label className="mb-1">وضعیت آرشیو</Label>
            <Input type="select" value={archiveFilter} onChange={(e) => {
              setArchiveFilter(e.target.value);
              fetchData(1, search, statusFilter, e.target.value);
            }}>
              <option value="all">همه</option>
              <option value="active">فعال</option>
              <option value="archived">آرشیو شده</option>
            </Input>
          </Col>
          <Col md="4" className="d-flex gap-2">
            <Button color="primary" type="submit" className="w-100" disabled={loading}>جستجو</Button>
            <Button color="light" type="button" className="w-100" onClick={() => {
              setSearch(""); setStatusFilter(""); setArchiveFilter("all"); fetchData(1, "", "", "all");
            }}>ریست</Button>
          </Col>
        </Row>
      </Form>

      {loading ? (
        <div className="text-center py-4"><Spinner color="primary" /></div>
      ) : (
        <>
          <TableContainer
            columns={columns}
            data={data}
            isGlobalFilter={false}
            isPagination={false}
            isLoading={loading}
            tableClass="table-bordered table-nowrap dt-responsive nowrap w-100"
          />
          <Paginations
            perPageData={meta.limit}
            data={data}
            totalRecords={meta.total}
            currentPage={meta.page}
            setCurrentPage={fetchData}
            isShowingPageLength
            paginationDiv="col-sm-auto"
            paginationClass="pagination pagination-sm mb-0"
          />
        </>
      )}
    </div>
  );
};

// ─── Incomplete Calls Tab ────────────────────────────────────────────────────

const IncompleteCallsTab = (props) => <AllStudentsTab {...props} incompleteOnly />;

// ─── Main Page ─────────────────────────────────────────────────────────────────

const SupportFormDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const [activeTab, setActiveTab] = useState(TAB.OVERVIEW);
  const [formData, setFormData] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [copyLoading, setCopyLoading] = useState(false);

  document.title = "مدیریت فرم تماس | داشبورد آیسوق";

  const loadForm = useCallback(async () => {
    setFormLoading(true);
    try {
      const res = await getSupportForm(id);
      setFormData(res?.data || res);
    } catch {
      setAlert({ type: "danger", message: "خطا در دریافت اطلاعات فرم تماس." });
    } finally {
      setFormLoading(false);
    }
  }, [id]);

  useEffect(() => { loadForm(); }, [loadForm]);

  const handleCopy = async () => {
    setCopyLoading(true);
    try {
      const res = await copySupportForm(id);
      const newId = res?.data?.id || res?.id;
      setAlert({ type: "success", message: `فرم با موفقیت کپی شد.${newId ? " در حال انتقال..." : ""}` });
      if (newId) {
        setTimeout(() => navigate(`/support-forms/${newId}/edit`), 1200);
      }
    } catch {
      setAlert({ type: "danger", message: "خطا در کپی فرم." });
    } finally {
      setCopyLoading(false);
    }
  };

  const tabs = [
    { id: TAB.OVERVIEW, label: "اطلاعات", icon: "bx bx-info-circle" },
    { id: TAB.QUESTIONS, label: "سوالات", icon: "bx bx-question-mark" },
    { id: TAB.ADVISERS, label: "مشاوران", icon: "bx bx-user-voice" },
    { id: TAB.STUDENTS, label: "دانش‌آموزان", icon: "bx bx-group" },
    { id: TAB.ALL_STUDENTS, label: "همه دانش‌آموزان", icon: "bx bx-list-ul" },
    { id: TAB.INCOMPLETE, label: "تماس‌های ناقص", icon: "bx bx-phone-off" },
    ...(hasPermission("support-forms.show") ? [{ id: TAB.REMINDERS, label: "یادآوری تماس بعدی", icon: "bx bx-alarm" }] : []),
  ];

  return (
    <div className="page-content">
      <div className="container-fluid">
        <Breadcrumbs
          title="فرم تماس"
          breadcrumbItem={formData?.title ? `مدیریت: ${formData.title}` : "مدیریت فرم تماس"}
        />

        {alert && (
          <Alert color={alert.type} className="mb-3" toggle={() => setAlert(null)}>
            {alert.message}
          </Alert>
        )}

        <Row>
          <Col lg={12}>
            <Card>
              <CardHeader className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div>
                  <h4 className="card-title mb-1">
                    {formLoading ? <Spinner size="sm" /> : (formData?.title || "فرم تماس")}
                  </h4>
                  <p className="text-muted mb-0">
                    مدیریت جامع فرم تماس — سوالات، مشاوران، دانش‌آموزان و تماس‌ها
                  </p>
                </div>
                <div className="d-flex gap-2">
                  <Button color="light" onClick={() => navigate(-1)}>
                    <i className="mdi mdi-arrow-right me-1" />
                    بازگشت
                  </Button>
                </div>
              </CardHeader>
              <CardBody>
                <Nav tabs className="nav-tabs-custom mb-4">
                  {tabs.map((tab) => (
                    <NavItem key={tab.id}>
                      <NavLink
                        className={classnames({ active: activeTab === tab.id })}
                        onClick={() => setActiveTab(tab.id)}
                        style={{ cursor: "pointer" }}
                      >
                        <i className={`${tab.icon} me-1`} />
                        {tab.label}
                      </NavLink>
                    </NavItem>
                  ))}
                </Nav>

                <TabContent activeTab={activeTab}>
                  <TabPane tabId={TAB.OVERVIEW}>
                    {formLoading ? (
                      <div className="text-center py-4"><Spinner color="primary" /></div>
                    ) : formData ? (
                      <OverviewTab
                        formData={formData}
                        formId={id}
                        onEdit={() => navigate(`/support-forms/${id}/edit`)}
                        onCopy={handleCopy}
                        copyLoading={copyLoading}
                      />
                    ) : null}
                  </TabPane>

                  <TabPane tabId={TAB.QUESTIONS}>
                    {activeTab === TAB.QUESTIONS && <QuestionsTab formId={id} />}
                  </TabPane>

                  <TabPane tabId={TAB.ADVISERS}>
                    {activeTab === TAB.ADVISERS && <AdvisersTab formId={id} />}
                  </TabPane>

                  <TabPane tabId={TAB.STUDENTS}>
                    {activeTab === TAB.STUDENTS && <StudentsTab formId={id} schoolId={formData?.school_id ?? formData?.schoolId ?? formData?.school?.id} />}
                  </TabPane>

                  <TabPane tabId={TAB.ALL_STUDENTS}>
                    {activeTab === TAB.ALL_STUDENTS && <AllStudentsTab formId={id} schoolId={formData?.school_id ?? formData?.schoolId ?? formData?.school?.id} />}
                  </TabPane>

                  <TabPane tabId={TAB.INCOMPLETE}>
                    {activeTab === TAB.INCOMPLETE && <IncompleteCallsTab formId={id} schoolId={formData?.school_id ?? formData?.schoolId ?? formData?.school?.id} />}
                  </TabPane>
                  <TabPane tabId={TAB.REMINDERS}>
                    {activeTab === TAB.REMINDERS && <CallReminderSettings supportFormId={id} schoolId={formData?.school_id ?? formData?.schoolId ?? formData?.school?.id} />}
                  </TabPane>
                </TabContent>
              </CardBody>
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
};

export default SupportFormDetail;
