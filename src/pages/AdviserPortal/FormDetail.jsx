import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  FormGroup,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalHeader,
  Progress,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import moment from "moment-jalaali";
import DatePicker from "react-multi-date-picker";
import TimePicker from "react-multi-date-picker/plugins/time_picker";
import persian from "react-date-object/calendars/persian";
import persianFa from "react-date-object/locales/persian_fa";
import Breadcrumbs from "../../components/Common/Breadcrumb";
import Paginations from "../../components/Common/Paginations.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useActiveCall } from "../../context/ActiveCallContext.jsx";
import CallTrackingWarningModal from "./CallTrackingWarningModal.jsx";
import { getCallTrace } from "../../services/voipService.jsx";
import { isQueuedCallResponse, normalizeQueuedCall, pollQueuedCallTrace } from "./queuedCallUtils.js";
import {
  getAdviserSupportFormDetail,
  getAdviserSupportFormStats,
  getAdviserFormStudents,
  getAdviserWorkShifts,
  getStudentAnswers,
  getStudentCallLogs,
  makeCall,
  submitAnswers,
  updateAdviserStudentStatus,
  updateAdviserStudentWorkShift,
} from "../../services/adviserPortalService.jsx";
import {
  getWorkShiftName,
  nextAdviserStudentSort,
  readAdviserStudentQuery,
  updateAdviserStudentQuery,
} from "./formDetailSortUtils.js";
import { buildAnswerPayload, createAnswerCallContext, getAnswerRequestError, getAnswerSubmitMessage, getRequiredQuestionIdsFromError, getSessionForVoipCall, getUnansweredQuestions, getUnansweredRequiredQuestions, hydrateAnswers, isMultiChoiceQuestion } from "./answerFormUtils.js";
import { ADVISER_ACCOUNT_INACTIVE_MESSAGE, closeSupportForm, isAdviserAccountInactiveError, isSupportFormEndedError, SUPPORT_FORM_READ_ONLY_MESSAGE } from "./supportFormAvailability.js";
import { parseFormHeadings } from "./supportFormHeadings.js";
import "./support-form-list.scss";
import { formatReminderDate, toTehranOffsetIso } from "../CallReminders/callReminderUtils.js";

const formatJalali = (value, withTime = false) => {
  if (!value) return "—";
  const numeric = Number(value);
  const date = !Number.isNaN(numeric) && numeric
    ? new Date(numeric < 1_000_000_000_000 ? numeric * 1000 : numeric)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return moment(date).format(withTime ? "jYYYY/jMM/jDD HH:mm" : "jYYYY/jMM/jDD");
};

const formatDuration = (seconds) => {
  if (!seconds) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
};

export const callStatusConfig = {
  0: { label: "بدون وضعیت", color: "secondary" },
  1: { label: "موفق", color: "success" },
  2: { label: "ناموفق/ناقص", color: "danger" },
};

const hasValidCallGroupId = (value) => {
  if (typeof value !== "string") return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "null";
};

// ─── Answer Form Drawer ───────────────────────────────────────────────────────

export const AnswerDrawer = ({ open, onClose, student, form, callContext, onSubmitted, canEdit = true, onFormEnded }) => {
  const { studentId, voipCallId } = callContext || {};
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(null);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [answersLoading, setAnswersLoading] = useState(false);
  const [answersReady, setAnswersReady] = useState(false);
  const [answerError, setAnswerError] = useState("");
  const [invalidQuestionIds, setInvalidQuestionIds] = useState([]);
  const [currentSession, setCurrentSession] = useState(null);
  const submittingRef = useRef(false);
  const questionRefs = useRef(new Map());

  useEffect(() => {
    let cancelled = false;
    setAnswers({});
    setCurrentSession(null);
    setAnswersReady(false);
    setSessionsOpen(false);
    setConfirmationOpen(false);
    setAnswerError("");
    setInvalidQuestionIds([]);
    setAnswersLoading(false);
    if (!open) return undefined;
    if (!voipCallId) {
      setAnswerError("تماس معتبر پیدا نشد");
      return undefined;
    }
    setAnswersLoading(true);
    getStudentAnswers(callContext.formId, studentId, voipCallId)
      .then((sessions) => {
        if (cancelled) return;
        const session = getSessionForVoipCall(sessions, voipCallId);
        setCurrentSession(session);
        setAnswers(hydrateAnswers(form?.questions || [], session));
        setAnswersReady(true);
      })
      .catch((error) => {
        if (cancelled) return;
        setAnswerError(getAnswerRequestError(error));
      })
      .finally(() => { if (!cancelled) setAnswersLoading(false); });
    return () => { cancelled = true; };
  }, [open, studentId, callContext?.formId, form?.questions, voipCallId]);

  const clearQuestionError = (questionId) => {
    setInvalidQuestionIds((current) => current.filter((id) => Number(id) !== Number(questionId)));
  };

  const setAnswer = (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    clearQuestionError(questionId);
  };

  const clearAnswer = (questionId) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  };

  const toggleCheckbox = (questionId, optionId) => {
    setAnswers((prev) => {
      const current = prev[questionId] || [];
      return {
        ...prev,
        [questionId]: current.includes(optionId)
          ? current.filter((x) => x !== optionId)
          : [...current, optionId],
      };
    });
    clearQuestionError(questionId);
  };

  const questions = form?.questions || [];
  const unansweredCount = getUnansweredQuestions(questions, answers).length;
  const isComplete = unansweredCount === 0;

  const showRequiredErrors = (missingQuestions) => {
    const ids = missingQuestions.map((question) => Number(question.id));
    setInvalidQuestionIds(ids);
    setConfirmationOpen(false);
    requestAnimationFrame(() => questionRefs.current.get(ids[0])?.scrollIntoView?.({ behavior: "smooth", block: "center" }));
  };

  const validateRequiredAnswers = () => {
    const missing = getUnansweredRequiredQuestions(questions, answers);
    if (missing.length) showRequiredErrors(missing);
    return missing.length === 0;
  };

  const handleSubmitRequest = () => {
    if (!validateRequiredAnswers()) return;
    if (isComplete) handleSubmit(true);
    else setConfirmationOpen(true);
  };

  const handleSubmit = async (callSuccessful) => {
    if (!canEdit || submittingRef.current) return;
    if (!validateRequiredAnswers()) return;
    submittingRef.current = true;
    setSubmittingAction(callSuccessful ? "success" : "incomplete");
    setSubmitting(true);
    setAnswerError("");
    try {
      const result = await submitAnswers({
        formId: callContext.formId,
        studentId,
        answers: buildAnswerPayload(questions, answers),
        voipCallId,
        callSuccessful,
      });
      if (Number(result?.voipCallId) !== Number(voipCallId)) throw new Error("شناسه تماس پاسخ ذخیره‌شده با تماس انتخاب‌شده مطابقت ندارد");
      const refreshedSessions = await getStudentAnswers(callContext.formId, studentId, voipCallId);
      getSessionForVoipCall(refreshedSessions, voipCallId);
      toast.success(getAnswerSubmitMessage(result));
      setConfirmationOpen(false);
      onSubmitted?.(result);
      onClose();
    } catch (error) {
      const serverQuestionIds = getRequiredQuestionIdsFromError(error, questions);
      if (serverQuestionIds.length) {
        showRequiredErrors(questions.filter((question) => serverQuestionIds.includes(Number(question.id))));
      }
      if (isSupportFormEndedError(error)) {
        onFormEnded?.(error);
        setAnswerError(SUPPORT_FORM_READ_ONLY_MESSAGE);
      } else {
        setAnswerError(getAnswerRequestError(error));
      }
      setConfirmationOpen(false);
    } finally {
      submittingRef.current = false;
      setSubmittingAction(null);
      setSubmitting(false);
    }
  };

  const sessions = currentSession ? [currentSession] : [];

  return (
    <Modal isOpen={open} toggle={() => !submitting && onClose()} size="lg" scrollable>
      <ModalHeader toggle={() => !submitting && onClose()}>
        <div>
          <div className="fw-semibold">تکمیل فرم تماس</div>
          {student && (
            <small className="text-muted fw-normal">
              {student.name} — {student.phone}
            </small>
          )}
        </div>
      </ModalHeader>
      <ModalBody className="p-4">
        {!canEdit ? <Alert color="warning">{SUPPORT_FORM_READ_ONLY_MESSAGE}</Alert> : null}
        {invalidQuestionIds.length > 0 ? <Alert color="danger">لطفاً تمام سؤال‌های اجباری را تکمیل کنید.</Alert> : null}
        {answerError ? <Alert color="danger">{answerError}</Alert> : null}
        {answersLoading ? <div className="text-center py-5"><Spinner color="primary" /><div className="text-muted mt-2">در حال دریافت پاسخنامه تماس...</div></div> : null}
        {!answersLoading && <>
        {sessions.length > 0 && (
          <div className="mb-4">
            <Button
              color="light"
              size="sm"
              className="w-100 d-flex align-items-center justify-content-between"
              onClick={() => setSessionsOpen((v) => !v)}
            >
              <span>
                <i className="bx bx-history me-2" />
                پاسخ‌های قبلی ({sessions.length} جلسه)
              </span>
              <i className={`bx bx-chevron-${sessionsOpen ? "up" : "down"}`} />
            </Button>
            {sessionsOpen && (
              <div className="border rounded p-3 mt-2">
                {sessions.map((sess, idx) => (
                  <div
                    key={idx}
                    className="border-bottom pb-2 mb-2 last:border-0"
                  >
                    <small className="text-muted fw-semibold">
                      {formatJalali(sess.createdAt || sess.created_at, true)}
                    </small>
                    {(sess.answers || []).map((a, ai) => { const answerQuestion = questions.find((item) => Number(item.id) === Number(a.questionId ?? a.question_id)); return (
                      <div key={ai} className="ms-2 mt-1 small">
                        <span className="text-muted">{a.questionText || a.question}: </span>
                        <span>{Number(a.type ?? a.questionType ?? a.question_type ?? answerQuestion?.type) === 4 ? formatReminderDate(a.answer || a.answerText, form?.timezone) : (a.answer || a.answerText || "—")}</span>
                      </div>
                    ); })}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {student?.tagValues?.length > 0 && (
          <div className="border rounded p-3 mb-4">
            <h6 className="mb-3"><i className="bx bx-info-circle me-1" />اطلاعات تکمیلی دانش‌آموز</h6>
            <div className="d-flex flex-wrap gap-2">
              {student.tagValues.map((item) => (
                <span className="bg-light rounded px-3 py-2" key={item.tagId}>
                  <span className="text-muted small">{item.title}: </span>
                  <span className="fw-semibold">{item.value}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="vstack gap-4">
          {(form?.questions || []).map((q, idx) => {
            const isInvalid = invalidQuestionIds.includes(Number(q.id));
            return (
            <div key={q.id} ref={(node) => { if (node) questionRefs.current.set(Number(q.id), node); }}>
            <FormGroup className={`mb-0 rounded p-2 ${isInvalid ? "border border-danger" : ""}`}>
              <Label className="fw-semibold">
                {idx + 1}. {q.text}
                {q.required && <span className="text-danger ms-1">*</span>}
              </Label>

              {q.type === 0 && (
                <Input
                  type="textarea"
                  rows={3}
                  value={answers[q.id] || ""}
                  disabled={!canEdit}
                  invalid={isInvalid}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  placeholder="پاسخ خود را بنویسید..."
                />
              )}

              {q.type === 4 && (
                <div>
                  <DatePicker
                    calendar={persian}
                    locale={persianFa}
                    format="YYYY/MM/DD HH:mm"
                    plugins={[<TimePicker key="time" position="bottom" hideSeconds />]}
                    value={answers[q.id] ? new Date(answers[q.id]) : null}
                    onChange={(value) => setAnswer(q.id, toTehranOffsetIso(value))}
                    inputClass={`form-control ${isInvalid ? "is-invalid" : ""}`}
                    disabled={!canEdit}
                    placeholder="تاریخ و ساعت تماس بعدی"
                    calendarPosition="bottom-right"
                    className="adviser-call-date-picker-popup"
                    zIndex={11000}
                    portal
                    portalTarget={typeof document !== "undefined" ? document.body : undefined}
                    fixRelativePosition
                  />
                  {canEdit && answers[q.id] && <div className="mt-2 d-flex gap-2 align-items-center"><Button type="button" size="sm" outline color="secondary" onClick={() => clearAnswer(q.id)}>پاک‌کردن</Button>{currentSession && <span className="text-warning small">یادآوری‌های قبلی لغو و دوباره زمان‌بندی می‌شوند</span>}</div>}
                </div>
              )}

              {(q.type === 1 || q.type === 2) && !isMultiChoiceQuestion(q) && (
                <div className={`vstack gap-2 mt-1 rounded ${isInvalid ? "border border-danger p-2" : ""}`}>
                  {q.options.map((opt) => (
                    <div
                      key={opt.id}
                      className="form-check"
                      role="button"
                      tabIndex={canEdit ? 0 : -1}
                      style={{ cursor: canEdit ? "pointer" : "default" }}
                      onClick={() => canEdit && setAnswer(q.id, opt.id)}
                      onKeyDown={(e) => { if (canEdit && (e.key === " " || e.key === "Enter")) { e.preventDefault(); setAnswer(q.id, opt.id); } }}
                    >
                      <input
                        className="form-check-input"
                        type="radio"
                        name={`q-${q.id}`}
                        id={`opt-${q.id}-${opt.id}`}
                        value={opt.id}
                        checked={answers[q.id] === opt.id}
                        disabled={!canEdit}
                        readOnly
                      />
                      <label
                        className="form-check-label"
                        htmlFor={`opt-${q.id}-${opt.id}`}
                        style={{ pointerEvents: "none" }}
                      >
                        {opt.label}
                      </label>
                    </div>
                  ))}
                  {canEdit && !q.required && answers[q.id] != null && answers[q.id] !== "" && (
                    <div>
                      <Button type="button" color="secondary" outline size="sm" onClick={() => clearAnswer(q.id)}>
                        <i className="bx bx-reset me-1" />
                        پاک کردن انتخاب
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {(q.type === 1 || q.type === 2) && isMultiChoiceQuestion(q) && (
                <div className={`vstack gap-2 mt-1 rounded ${isInvalid ? "border border-danger p-2" : ""}`}>
                  {q.options.map((opt) => (
                    <div
                      key={opt.id}
                      className="form-check"
                      role="button"
                      tabIndex={canEdit ? 0 : -1}
                      style={{ cursor: canEdit ? "pointer" : "default" }}
                      onClick={() => canEdit && toggleCheckbox(q.id, opt.id)}
                      onKeyDown={(e) => { if (canEdit && (e.key === " " || e.key === "Enter")) { e.preventDefault(); toggleCheckbox(q.id, opt.id); } }}
                    >
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`opt-${q.id}-${opt.id}`}
                        checked={(answers[q.id] || []).includes(opt.id)}
                        disabled={!canEdit}
                        readOnly
                      />
                      <label
                        className="form-check-label"
                        htmlFor={`opt-${q.id}-${opt.id}`}
                        style={{ pointerEvents: "none" }}
                      >
                        {opt.label}
                      </label>
                    </div>
                  ))}
                </div>
              )}

              {q.type === 3 && (
                <Input
                  type="number"
                  value={answers[q.id] ?? ""}
                  disabled={!canEdit}
                  invalid={isInvalid}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  placeholder="عدد را وارد کنید..."
                />
              )}
              {isInvalid ? <div className="text-danger small mt-2">پاسخ به این سؤال الزامی است</div> : null}
            </FormGroup>
            </div>
          );})}
        </div>

        <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
          <Button color="light" onClick={onClose} disabled={submitting}>
            انصراف
          </Button>
          <Button color="primary" onClick={handleSubmitRequest} disabled={!canEdit || submitting || !answersReady}>
            {submitting ? <Spinner size="sm" className="me-2" /> : <i className="bx bx-save me-2" />}
            ثبت پاسخ‌ها
          </Button>
        </div>
        </>}
      </ModalBody>
      <Modal isOpen={confirmationOpen} toggle={() => !submitting && setConfirmationOpen(false)} centered>
        <ModalHeader toggle={() => !submitting && setConfirmationOpen(false)}>نتیجه تماس</ModalHeader>
        <ModalBody>
          <p className="mb-2 fw-semibold">پاسخنامه کامل نیست. آیا با این حال تماس موفق ثبت شود؟</p>
          <div className="alert alert-warning py-2 small">تعداد سؤال‌های بی‌پاسخ: {unansweredCount}</div>
          <div className="d-flex justify-content-end gap-2 mt-3">
            <Button color="light" onClick={() => setConfirmationOpen(false)} disabled={submitting}>انصراف</Button>
            <Button color="danger" onClick={() => handleSubmit(false)} disabled={!canEdit || submitting}>
              {submittingAction === "incomplete" && <Spinner size="sm" className="me-2" />}
              ثبت ناموفق/ناقص
            </Button>
            <Button color="success" onClick={() => handleSubmit(true)} disabled={!canEdit || submitting}>
              {submittingAction === "success" && <Spinner size="sm" className="me-2" />}
              ثبت تماس موفق
            </Button>
          </div>
        </ModalBody>
      </Modal>
    </Modal>
  );
};

// ─── Stats Bar ────────────────────────────────────────────────────────────────

const StatsBar = ({ stats, loading }) => {
  if (loading)
    return (
      <Card className="mb-4 border-0 shadow-sm">
        <CardBody className="py-4 text-center">
          <Spinner color="primary" size="sm" />
        </CardBody>
      </Card>
    );
  if (!stats) return null;

  const total      = stats.totalStudents      ?? stats.total      ?? 0;
  const called     = stats.calledStudents     ?? stats.called     ?? 0;
  const notCalled  = stats.notCalledStudents  ?? stats.notCalled  ?? stats.not_called  ?? 0;
  const answered   = stats.answeredStudents   ?? stats.answered   ?? 0;
  const totalCalls = stats.totalCalls         ?? stats.total_calls ?? 0;
  const pct        = Math.min(stats.completionPercent ?? (total > 0 ? Math.round((called / total) * 100) : 0), 100);

  const items = [
    { label: "کل دانش‌آموزان",      value: total,      icon: "bx-group",        color: "primary"   },
    { label: "تماس گرفته شده",      value: called,     icon: "bx-phone-call",   color: "success"   },
    { label: "تماس نگرفته شده",     value: notCalled,  icon: "bx-phone-off",    color: "danger"    },
    { label: "دارای پاسخنامه",      value: answered,   icon: "bx-notepad",      color: "info"      },
    { label: "مجموع تماس‌ها",       value: totalCalls, icon: "bx-phone",        color: "warning"   },
    { label: "درصد تکمیل",          value: `${pct}%`,  icon: "bx-bar-chart-alt-2", color: "secondary" },
  ];

  return (
    <Card className="mb-4 border-0 shadow-sm">
      <CardBody>
        <Row className="g-3 text-center mb-3">
          {items.map(({ label, value, icon, color }) => (
            <Col key={label} xs={6} md={4} lg={2}>
              <div className={`bg-${color} bg-opacity-10 rounded-3 p-3 h-100`}>
                <i className={`bx ${icon} font-size-22 text-${color} mb-1 d-block`} />
                <h5 className="mb-0 fw-bold">{value}</h5>
                <small className="text-muted">{label}</small>
              </div>
            </Col>
          ))}
        </Row>
        <div>
          <div className="d-flex align-items-center justify-content-between mb-1">
            <span className="text-muted small">درصد تکمیل تماس‌ها</span>
            <span className="fw-semibold small">{pct}%</span>
          </div>
          <Progress
            value={pct}
            color={pct >= 80 ? "success" : pct >= 40 ? "warning" : "primary"}
            style={{ height: 8, borderRadius: 4 }}
          />
        </div>
      </CardBody>
    </Card>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

const FormDetail = () => {
  const { formId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = useAuth();

  const [form, setForm] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, total: 0, lastPage: 1 });
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [callStatus, setCallStatus] = useState(searchParams.get("status") ?? "");
  const [workShiftId, setWorkShiftId] = useState(searchParams.get("workShiftId") ?? "");
  const [sort, setSort] = useState(() => readAdviserStudentQuery(searchParams).sort);
  const [loading, setLoading] = useState(false);
  const [workShifts, setWorkShifts] = useState([]);
  const [workShiftsLoading, setWorkShiftsLoading] = useState(true);
  const [workShiftsError, setWorkShiftsError] = useState(false);
  const [updatingShiftIds, setUpdatingShiftIds] = useState({});
  const [updatingStatusIds, setUpdatingStatusIds] = useState({});

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [answerCallContext, setAnswerCallContext] = useState(null);
  const [statusValidationError, setStatusValidationError] = useState(null);
  const [callTrackingWarningOpen, setCallTrackingWarningOpen] = useState(false);
  const [queuedCall, setQueuedCall] = useState(null);
  const queuedTraceRequest = useRef(null);

  const callCooldown = useRef({});
  const shiftRequestVersions = useRef({});
  const statusRequests = useRef({});
  const studentsRequest = useRef(null);
  const accessDeniedHandled = useRef(false);
  const [callingIds, setCallingIds] = useState({});
  const [accountInactive, setAccountInactive] = useState(false);
  const { activeCall, hydrate, setSchoolId, setBlockedOpen } = useActiveCall();

  const canEdit = form?.canEdit === true;
  const canCall = form?.canCall === true && !accountInactive;
  const isReadOnly = Boolean(form) && (form.isClosed === true || !canEdit);
  const canUpdateStudentStatus = hasPermission("adviser-portal.students.update");
  const statusSchoolId = Number(form?.schoolId ?? location.state?.schoolId);
  useEffect(() => { if (statusSchoolId) setSchoolId(statusSchoolId); }, [setSchoolId, statusSchoolId]);

  const handleFormEnded = useCallback((error) => {
    if (!isSupportFormEndedError(error)) return false;
    setForm((current) => closeSupportForm(current, error));
    return true;
  }, []);
  const handleAccountInactive = useCallback((error) => {
    if (!isAdviserAccountInactiveError(error)) return false;
    setAccountInactive(true);
    toast.error(ADVISER_ACCOUNT_INACTIVE_MESSAGE);
    return true;
  }, []);

  document.title = `فرم تماس | داشبورد آیسوق`;

  const fetchForm = useCallback(async () => {
    setForm(null);
    try {
      const f = await getAdviserSupportFormDetail(formId);
      setForm(f);
    } catch (error) {
      if (isSupportFormEndedError(error)) {
        setForm((current) => closeSupportForm(current, error));
        return;
      }
      setForm(null);
      if (error?.response?.status === 403 && !accessDeniedHandled.current) {
        accessDeniedHandled.current = true;
        setData([]);
        setStats(null);
        toast.error("این فرم برای شما فعال نیست");
        const schoolId = location.state?.schoolId;
        navigate(schoolId ? `/adviser-calls/schools/${schoolId}/planned-calls` : "/adviser-calls", { replace: true });
      }
    }
  }, [formId, location.state?.schoolId, navigate]);

  useEffect(() => { accessDeniedHandled.current = false; }, [formId]);
  useEffect(() => { setAccountInactive(false); }, [formId, location.state?.schoolId]);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const s = await getAdviserSupportFormStats(formId);
      setStats(s);
    } catch {
      setStats(null);
    } finally {
      setStatsLoading(false);
    }
  }, [formId]);

  const fetchStudents = useCallback(
    async (page = 1, q = "", status = "", shiftId = "", currentSort = { by: "id", order: "ASC" }) => {
      studentsRequest.current?.abort();
      const controller = new AbortController();
      studentsRequest.current = controller;
      setLoading(true);
      try {
        const res = await getAdviserFormStudents({
          formId,
          page,
          limit: 15,
          search: q,
          status,
          workShiftId: shiftId,
          sortBy: currentSort.by,
          sortOrder: currentSort.order,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setData(res.items || []);
        setMeta(res.pagination || { page, limit: 15, total: 0, lastPage: 1 });
      } catch (error) {
        if (error?.code === "ERR_CANCELED" || controller.signal.aborted) return;
        setData([]);
      } finally {
        if (studentsRequest.current === controller && !controller.signal.aborted) setLoading(false);
      }
    },
    [formId]
  );

  useEffect(() => () => studentsRequest.current?.abort(), []);
  useEffect(() => () => queuedTraceRequest.current?.abort(), []);

  const fetchWorkShifts = useCallback(async (force = false) => {
    setWorkShiftsLoading(true);
    setWorkShiftsError(false);
    try {
      const items = await getAdviserWorkShifts({ force });
      setWorkShifts(items);
    } catch {
      setWorkShiftsError(true);
    } finally {
      setWorkShiftsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchForm();
    fetchStats();
    fetchWorkShifts();
  }, [fetchForm, fetchStats, fetchWorkShifts]);

  useEffect(() => {
    const query = readAdviserStudentQuery(searchParams);
    setSearch(query.search);
    setCallStatus(query.status);
    setWorkShiftId(query.workShiftId);
    setSort(query.sort);
    fetchStudents(query.page, query.search, query.status, query.workShiftId, query.sort);
  }, [fetchStudents, searchParams]);

  useEffect(() => {
    if (search === (searchParams.get("search") || "")) return undefined;
    const timeout = setTimeout(() => {
      setSearchParams((current) => updateAdviserStudentQuery(current, { search, page: 1 }));
    }, 400);
    return () => clearTimeout(timeout);
  }, [search, searchParams, setSearchParams]);

  const handleCallClick = async (student) => {
    if (!canCall) return;
    const id = student.studentId ?? student.id;
    if (activeCall?.navigationLocked) { setBlockedOpen(true); return; }
    if (callCooldown.current[id]) return;

    callCooldown.current[id] = true;
    setCallingIds((p) => ({ ...p, [id]: true }));

    setTimeout(() => {
      callCooldown.current[id] = false;
      setCallingIds((p) => ({ ...p, [id]: false }));
    }, 5000);

    try {
      const result = await makeCall({ supportFormId: Number(formId), studentId: id });
      if (isQueuedCallResponse(result)) {
        const queued = normalizeQueuedCall(result);
        hydrate({ ...result, ...queued, studentName: student.name, formTitle: form?.title }, { schoolId: statusSchoolId, supportFormId: Number(formId), studentId: id });
        const context = createAnswerCallContext({ formId, studentId: id, voipCallId: queued.voipCallId, student, isNewCall: true });
        if (!context) throw new Error("voipCallId is required");
        setQueuedCall(queued);
        setAnswerCallContext(context);
        toast.success("درخواست تماس در صف قرار گرفت");
        queuedTraceRequest.current?.abort();
        const controller = new AbortController();
        queuedTraceRequest.current = controller;
        pollQueuedCallTrace({ traceId: queued.traceId, getTrace: getCallTrace, signal: controller.signal })
          .then((trace) => {
            if (controller.signal.aborted) return;
            fetchStudents(meta.page, search, callStatus, workShiftId, sort);
            fetchStats();
            if (trace?.status === "completed") {
              setDrawerOpen(true);
            }
          })
          .catch(() => {});
        return;
      }
      if (!hasValidCallGroupId(result?.callGroupId)) {
        setCallTrackingWarningOpen(true);
        return;
      }
      toast.success("تماس برقرار شد");
      const context = createAnswerCallContext({ formId, studentId: id, voipCallId: result?.voipCallId, student, isNewCall: true });
      if (!context) throw new Error("voipCallId is required");
      setAnswerCallContext(context);
      setDrawerOpen(true);
      fetchStudents(meta.page, search, callStatus, workShiftId, sort);
      fetchStats();
    } catch (error) {
      const conflict = error?.response?.data?.data ?? error?.response?.data;
      if (error?.response?.status === 409 && conflict?.code === "ADVISER_CALL_ALREADY_QUEUED" && conflict.activeCall) {
        hydrate(conflict.activeCall);
        toast.info("تماس قبلی شما همچنان در صف است");
        navigate(`/adviser-calls/forms/${conflict.activeCall.supportFormId}/students/${conflict.activeCall.studentId}`, { replace: true, state: { schoolId: conflict.activeCall.schoolId } });
        return;
      }
      if (!handleAccountInactive(error)) handleFormEnded(error);
      callCooldown.current[id] = false;
      setCallingIds((p) => ({ ...p, [id]: false }));
    }
  };

  const handleViewAnswers = async (student) => {
    try {
      const targetStudentId = student.studentId ?? student.id;
      const currentContext = answerCallContext?.formId === Number(formId) && answerCallContext?.studentId === Number(targetStudentId)
        ? answerCallContext
        : null;
      const explicitCallId = student?.lastVoipCallId;
      const callId = currentContext?.voipCallId || explicitCallId || (await getStudentCallLogs({
        formId: Number(formId),
        studentId: targetStudentId,
        page: 1,
        limit: 1,
      })).items?.[0]?.voipCallId;
      if (!callId) {
        toast.error("تماس معتبر پیدا نشد");
        return;
      }
      const context = currentContext || createAnswerCallContext({ formId, studentId: targetStudentId, voipCallId: callId, student });
      if (!context) {
        toast.error("تماس معتبر پیدا نشد");
        return;
      }
      setAnswerCallContext(context);
      setDrawerOpen(true);
    } catch {
      // handled by httpClient
    }
  };

  const handleAnswerSubmitted = (result) => {
    const returnedStatus = Number(result?.status);
    if ([0, 1, 2].includes(returnedStatus) && answerCallContext?.student) {
      setData((current) => current
        .map((student) => student.studentId === answerCallContext.studentId
          ? { ...student, status: returnedStatus, hasAnswers: true }
          : student)
        .filter((student) => callStatus === "" || String(student.status) === callStatus));
    }
    fetchStudents(meta.page, search, callStatus, workShiftId, sort);
    fetchStats();
  };

  const handleCallStatusChange = (status) => {
    setSearchParams((current) => updateAdviserStudentQuery(current, { status, page: 1 }));
  };

  const handleWorkShiftFilterChange = (shiftId) => {
    setSearchParams((current) => updateAdviserStudentQuery(current, { workShiftId: shiftId, page: 1 }));
  };

  const handleStatusSort = () => {
    const nextSort = nextAdviserStudentSort(sort, "status");
    setSearchParams((current) => updateAdviserStudentQuery(current, { sortBy: nextSort.by, sortOrder: nextSort.order, page: 1 }));
  };

  const handleWorkShiftSort = () => {
    const nextSort = nextAdviserStudentSort(sort, "workShiftId");
    setSearchParams((current) => updateAdviserStudentQuery(current, { sortBy: nextSort.by, sortOrder: nextSort.order, page: 1 }));
  };

  const handleWorkShiftChange = async (student, selectedWorkShiftId) => {
    if (!canEdit) return;
    const studentId = student.studentId;
    if (updatingShiftIds[studentId]) return;

    const requestVersion = (shiftRequestVersions.current[studentId] || 0) + 1;
    shiftRequestVersions.current[studentId] = requestVersion;
    setUpdatingShiftIds((prev) => ({ ...prev, [studentId]: true }));

    try {
      const updated = await updateAdviserStudentWorkShift({
        formId: Number(formId),
        studentId,
        workShiftId: Number(selectedWorkShiftId),
      });
      if (shiftRequestVersions.current[studentId] !== requestVersion) return;
      setData((prev) => prev.map((item) => (
        item.studentId === studentId
          ? { ...item, workShiftId: updated.workShiftId, workShift: updated.workShift }
          : item
      )));
      toast.success("شیفت دانش‌آموز به‌روزرسانی شد");
    } catch (error) {
      if (shiftRequestVersions.current[studentId] !== requestVersion) return;
      if (handleFormEnded(error)) return;
      const status = error?.response?.status;
      if (status === 403) {
        toast.error("اجازه تغییر شیفت این دانش‌آموز را ندارید یا دانش‌آموز به شما تخصیص داده نشده است");
      } else if (status === 404) {
        toast.error("دانش‌آموز یا شیفت انتخاب‌شده یافت نشد؛ اطلاعات دوباره دریافت شد");
        await Promise.allSettled([
          fetchWorkShifts(true),
          fetchStudents(meta.page, search, callStatus, workShiftId, sort),
        ]);
      } else {
        toast.error(error?.response?.data?.message || "به‌روزرسانی شیفت انجام نشد");
      }
    } finally {
      if (shiftRequestVersions.current[studentId] === requestVersion) {
        setUpdatingShiftIds((prev) => ({ ...prev, [studentId]: false }));
      }
    }
  };

  const handleStudentStatusChange = async (student, selectedStatus) => {
    const assignmentId = Number(student.id);
    const nextStatus = Number(selectedStatus);
    if (!canUpdateStudentStatus || !Number.isInteger(assignmentId) || assignmentId <= 0) return;
    if (!Number.isInteger(statusSchoolId) || statusSchoolId <= 0 || ![0, 1, 2].includes(nextStatus)) return;
    if (Number(student.status ?? 0) === nextStatus || statusRequests.current[assignmentId]) return;

    statusRequests.current[assignmentId] = true;
    setUpdatingStatusIds((current) => ({ ...current, [assignmentId]: true }));
    try {
      const updated = await updateAdviserStudentStatus({
        formId: Number(formId),
        assignmentId,
        schoolId: statusSchoolId,
        status: nextStatus,
      });
      setData((current) => current.map((item) => (
        Number(item.id) === assignmentId ? { ...item, status: updated.status } : item
      )));
      toast.success("وضعیت تماس دانش‌آموز به‌روزرسانی شد");
      await Promise.allSettled([
        fetchStudents(meta.page, search, callStatus, workShiftId, sort),
        fetchStats(),
      ]);
    } catch (error) {
      const responseStatus = error?.response?.status;
      const responseData = error?.response?.data?.data ?? error?.response?.data;
      if (responseStatus === 422 && responseData?.code === "REQUIRED_QUESTIONS_INCOMPLETE_FOR_STATUS") {
        setStatusValidationError({
          message: responseData.message || "ابتدا سؤال‌های اجباری فرم تماس را تکمیل کنید.",
          errors: Array.isArray(responseData.errors) ? responseData.errors : [],
          student,
          studentId: Number(responseData.studentId ?? student.studentId),
          supportFormId: Number(responseData.supportFormId ?? formId),
          voipCallId: Number(responseData.voipCallId) || null,
        });
        toast.error(responseData.message || "ابتدا سؤال‌های اجباری فرم تماس را تکمیل کنید.");
      } else if (responseStatus === 403) {
        toast.error("اجازه تغییر وضعیت این تخصیص را ندارید");
        await Promise.allSettled([
          fetchStudents(meta.page, search, callStatus, workShiftId, sort),
          fetchStats(),
        ]);
      } else if (responseStatus !== 401) {
        toast.error(error?.response?.data?.message || "به‌روزرسانی وضعیت تماس انجام نشد");
      }
    } finally {
      delete statusRequests.current[assignmentId];
      setUpdatingStatusIds((current) => ({ ...current, [assignmentId]: false }));
    }
  };

  const handleCompleteStatusAnswers = () => {
    if (!statusValidationError?.voipCallId) return;
    const context = createAnswerCallContext({
      formId: statusValidationError.supportFormId,
      studentId: statusValidationError.studentId,
      voipCallId: statusValidationError.voipCallId,
      student: statusValidationError.student,
    });
    if (!context) return;
    setAnswerCallContext(context);
    setStatusValidationError(null);
    setDrawerOpen(true);
  };

  const formTitle = form?.title || `فرم ${formId}`;
  const formHeadings = parseFormHeadings(form?.headings);

  return (
    <div className="page-content">
      <div className="container-fluid">
        <Breadcrumbs
          title="تماس مشاوران"
          breadcrumbItem={formTitle}
          titleLink="/adviser-calls"
        />

        {isReadOnly && <Alert color="warning" className="d-flex align-items-center gap-2"><i className="bx bx-lock-alt font-size-18" />{SUPPORT_FORM_READ_ONLY_MESSAGE}</Alert>}
        {accountInactive && <Alert color="danger" className="d-flex align-items-center gap-2"><i className="bx bx-user-x font-size-18" />{ADVISER_ACCOUNT_INACTIVE_MESSAGE}</Alert>}

        {/* Form Info Panel */}
        {form && (
          <Card className="support-form-detail-hero mb-4 border-0 shadow-sm">
            <CardBody className="p-4">
              <Row className="align-items-center g-4">
                <Col lg>
                  <div className="d-flex align-items-start gap-3">
                    <div className="support-form-detail-hero__icon">
                      <i className="bx bx-support" />
                    </div>
                    <div className="flex-grow-1 overflow-hidden">
                      <h4 className="mb-3 fw-semibold lh-base">{form.title || "بدون عنوان"}</h4>
                      {formHeadings.length > 0 && (
                        <div className="support-form-headings support-form-headings--detail mb-0">
                          <div className="support-form-headings__label">
                            <i className="bx bx-list-ul" />
                            سرفصل‌های فرم تماس
                          </div>
                          <div className="row g-2">
                            {formHeadings.map((heading, index) => {
                              const showBody = heading.body && heading.body !== heading.title;
                              return (
                                <div className="col-md-6" key={`${heading.title}-${index}`}>
                                  <div className="support-form-heading support-form-heading--detail">
                                    <span className="support-form-heading__index">{index + 1}</span>
                                    <div className="overflow-hidden">
                                      <span className="support-form-heading__title">{heading.title || heading.body}</span>
                                      {showBody && <span className="support-form-heading__body">{heading.body}</span>}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </Col>
                <Col lg="auto" className="support-form-detail-meta d-flex flex-wrap gap-3 text-muted small">
                  {form.callDuration > 0 && (
                    <span>
                      <i className="bx bx-time me-1 text-primary" />
                      مدت تماس: {formatDuration(form.callDuration)}
                    </span>
                  )}
                  {form.startAt && (
                    <span>
                      <i className="bx bx-calendar me-1 text-success" />
                      شروع: {formatJalali(form.startAt)}
                    </span>
                  )}
                  {form.endAt && (
                    <span>
                      <i className="bx bx-calendar-x me-1 text-danger" />
                      پایان: {formatJalali(form.endAt)}
                    </span>
                  )}
                </Col>
              </Row>
            </CardBody>
          </Card>
        )}

        {/* Stats */}
        <StatsBar stats={stats} loading={statsLoading} />

        {/* Student Table */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="d-flex flex-wrap align-items-center gap-2 bg-white border-bottom">
            <h5 className="mb-0 me-auto">لیست دانش‌آموزان</h5>

            <div className="d-flex align-items-center gap-2 flex-wrap">
              {loading && <Spinner size="sm" color="primary" />}
              {workShiftsError && (
                <Button color="warning" outline size="sm" onClick={() => fetchWorkShifts(true)}>
                  <i className="bx bx-refresh me-1" />
                  تلاش مجدد دریافت شیفت‌ها
                </Button>
              )}

              <div className="btn-group">
                {[
                  { value: "", label: "همه" },
                  { value: "0", label: "بدون وضعیت" },
                  { value: "1", label: "موفق" },
                  { value: "2", label: "ناموفق/ناقص" },
                ].map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    className={`btn btn-sm ${callStatus === value ? "btn-primary" : "btn-outline-primary"}`}
                    onClick={() => handleCallStatusChange(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <Input
                type="select"
                bsSize="sm"
                value={workShiftId}
                disabled={workShiftsLoading || workShiftsError}
                onChange={(event) => handleWorkShiftFilterChange(event.target.value)}
                style={{ width: 180 }}
                aria-label="فیلتر شیفت"
              >
                <option value="">همه شیفت‌ها</option>
                {workShifts.map((shift) => (
                  <option key={shift.id} value={shift.id}>{shift.name}</option>
                ))}
              </Input>

              <div className="input-group input-group-sm" style={{ width: 220 }}>
                <span className="input-group-text">
                  <i className="bx bx-search" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="نام، تلفن، کد ملی یا شیفت..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setSearchParams((current) => updateAdviserStudentQuery(current, { search, page: 1 }));
                    }
                  }}
                />
              </div>
            </div>
          </CardHeader>

          <CardBody className="p-0">
            {loading && data.length === 0 ? (
              <div className="text-center py-5">
                <Spinner color="primary" />
              </div>
            ) : data.length === 0 ? (
              <div className="text-center py-5">
                <i className="bx bx-user-x display-4 text-muted" />
                <h5 className="mt-3 text-muted">دانش‌آموزی یافت نشد</h5>
              </div>
            ) : (
              <div className="table-responsive">
                <Table className="table-hover align-middle mb-0" dir="rtl">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: 50 }}>#</th>
                      <th>نام</th>
                      <th>تلفن</th>
                      <th>کد ملی</th>
                      <th style={{ width: 100 }}>تماس موفق</th>
                      <th style={{ width: 100 }}>تماس ناموفق/ناقص</th>
                      <th style={{ width: 110 }}>مجموع تماس‌ها</th>
                      <th>آخرین تماس</th>
                      <th style={{ width: 80 }}>پاسخ</th>
                      <th style={{ minWidth: 210 }} role="button" onClick={handleStatusSort}>
                        وضعیت تماس
                        {sort.by === "status" && <i className={`bx bx-sort-${sort.order === "ASC" ? "up" : "down"} ms-1`} />}
                      </th>
                      <th style={{ minWidth: 170 }} role="button" onClick={handleWorkShiftSort}>
                        شیفت دانش‌آموز
                        {sort.by === "workShiftId" && <i className={`bx bx-sort-${sort.order === "ASC" ? "up" : "down"} ms-1`} />}
                      </th>
                      <th style={{ width: 120 }}>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((student, idx) => (
                      <tr key={student.id}>
                        <td className="text-muted small">
                          {(meta.page - 1) * meta.limit + idx + 1}
                        </td>
                        <td className="fw-semibold">
                          {student.name || "—"}
                          {student.tagValues?.length > 0 && (
                            <div className="border-top mt-2 pt-2">
                              <div className="text-muted small mb-1">اطلاعات تکمیلی دانش‌آموز</div>
                              <div className="d-flex flex-wrap gap-1">
                                {student.tagValues.map((item) => (
                                  <span className="badge bg-light text-dark fw-normal" key={item.tagId}>
                                    {item.title}: {item.value}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="text-muted small">{student.phone || "—"}</span>
                        </td>
                        <td>
                          <span className="text-muted small">{student.ssn || "—"}</span>
                        </td>
                        <td>
                          <Badge color="success" pill>{student.successfulCallCount}</Badge>
                        </td>
                        <td>
                          <Badge color="danger" pill>{student.failedCallCount}</Badge>
                        </td>
                        <td>
                          <Badge color="primary" pill>{student.totalCallCount}</Badge>
                        </td>
                        <td className="text-muted small">
                          {formatJalali(student.lastCallAt, true)}
                        </td>
                        <td>
                          {student.hasAnswers ? (
                            <i className="bx bx-check-circle text-success font-size-18" />
                          ) : (
                            <i className="bx bx-x-circle text-danger font-size-18" />
                          )}
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <Badge color={(callStatusConfig[student.status] || callStatusConfig[0]).color} pill>
                              {(callStatusConfig[student.status] || callStatusConfig[0]).label}
                            </Badge>
                            <Input
                              type="select"
                              bsSize="sm"
                              aria-label={`تغییر وضعیت تماس ${student.name || student.studentId || student.id}`}
                              value={String(student.status ?? 0)}
                              disabled={!canUpdateStudentStatus || updatingStatusIds[student.id] || !Number.isInteger(statusSchoolId) || statusSchoolId <= 0}
                              onClick={(event) => event.stopPropagation()}
                              onChange={(event) => handleStudentStatusChange(student, event.target.value)}
                              style={{ minWidth: 115 }}
                            >
                              {Object.entries(callStatusConfig).map(([value, config]) => (
                                <option key={value} value={value}>{config.label}</option>
                              ))}
                            </Input>
                            {updatingStatusIds[student.id] && <Spinner size="sm" color="primary" />}
                          </div>
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <Input
                              type="select"
                              bsSize="sm"
                              value={student.workShiftId ?? ""}
                              disabled={!canEdit || workShiftsLoading || workShiftsError || updatingShiftIds[student.studentId]}
                              onChange={(event) => handleWorkShiftChange(student, event.target.value)}
                            >
                              {workShiftsLoading && <option value="">در حال دریافت شیفت‌ها...</option>}
                              {!workShiftsLoading && (
                                student.workShiftId === null || !workShifts.some((shift) => String(shift.id) === String(student.workShiftId))
                              ) && <option value={student.workShiftId ?? ""}>{getWorkShiftName(student)}</option>}
                              {workShifts.map((shift) => (
                                <option key={shift.id} value={shift.id}>{shift.name}</option>
                              ))}
                            </Input>
                            {updatingShiftIds[student.studentId] && <Spinner size="sm" color="primary" />}
                          </div>
                        </td>
                        <td>
                          <div className="d-flex gap-1">
                            <Button
                              color="primary"
                              size="sm"
                              disabled={!canCall || activeCall?.navigationLocked || callingIds[student.studentId ?? student.id]}
                              onClick={() => handleCallClick(student)}
                              title={activeCall?.navigationLocked ? "ابتدا منتظر ارسال تماس فعلی بمانید" : "برقراری تماس"}
                            >
                              {callingIds[student.studentId ?? student.id] ? (
                                <><Spinner size="sm" className="me-1" />در حال ثبت درخواست تماس…</>
                              ) : (
                                <i className="bx bx-phone" />
                              )}
                            </Button>
                            <Button
                              color="success"
                              size="sm"
                              onClick={() =>
                                navigate(
                                  `/adviser-calls/forms/${formId}/students/${student.studentId}`,
                                  {
                                    state: {
                                      schoolId: location.state?.schoolId ?? form?.schoolId,
                                      returnTo: `${location.pathname}${location.search}`,
                                    },
                                  }
                                )
                              }
                              title="مشاهده پروفایل دانش‌آموز"
                            >
                              <i className="bx bx-user" />
                            </Button>
                            <Button
                              color="info"
                              size="sm"
                              outline
                              onClick={() => handleViewAnswers(student)}
                              title="مشاهده / تکمیل پاسخ‌ها"
                            >
                              <i className="bx bx-show" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </CardBody>
        </Card>

        {!loading && meta.total > 0 && (
          <div className="mt-3">
            <Paginations
              perPageData={meta.limit}
              data={data}
              totalRecords={meta.total}
              currentPage={meta.page}
              setCurrentPage={(page) => setSearchParams((current) => updateAdviserStudentQuery(current, { page }))}
              isShowingPageLength={true}
              paginationDiv="col-sm-auto"
              paginationClass="pagination pagination-sm mb-0"
            />
          </div>
        )}
      </div>

      {queuedCall ? <Alert color="info" className="mt-3">درخواست تماس در صف قرار دارد (شناسه صف: {queuedCall.queueJobId ?? "—"}، پیشرفت: {queuedCall.progress.toLocaleString("fa-IR")}٪). {queuedCall.traceId ? <Link to={`/voip/call-traces?traceId=${queuedCall.traceId}`}>مشاهده رهگیری</Link> : null}</Alert> : null}

      <AnswerDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        student={answerCallContext?.student}
        form={form}
        callContext={answerCallContext}
        onSubmitted={handleAnswerSubmitted}
        canEdit={canEdit}
        onFormEnded={handleFormEnded}
      />
      <Modal isOpen={Boolean(statusValidationError)} toggle={() => setStatusValidationError(null)} centered>
        <ModalHeader toggle={() => setStatusValidationError(null)}>تکمیل سؤال‌های اجباری</ModalHeader>
        <ModalBody>
          <Alert color="warning" className="mb-3">{statusValidationError?.message}</Alert>
          {statusValidationError?.errors?.length > 0 ? (
            <div className="mb-3">
              <div className="fw-semibold mb-2">سؤال‌های ناقص:</div>
              <ul className="mb-0 ps-3">
                {statusValidationError.errors.map((item, index) => (
                  <li key={item.questionId ?? index} className="mb-1">{item.title || `سؤال ${item.questionId}`}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="d-flex justify-content-end gap-2">
            <Button color="light" onClick={() => setStatusValidationError(null)}>بستن</Button>
            {statusValidationError?.voipCallId ? (
              <Button color="primary" onClick={handleCompleteStatusAnswers}>
                <i className="bx bx-edit me-1" />
                تکمیل پاسخ‌نامه
              </Button>
            ) : null}
          </div>
        </ModalBody>
      </Modal>
      <CallTrackingWarningModal
        open={callTrackingWarningOpen}
        onAcknowledge={() => setCallTrackingWarningOpen(false)}
      />
    </div>
  );
};

export default FormDetail;
