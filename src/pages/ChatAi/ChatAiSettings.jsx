import SchoolSelect from "../../components/Common/SchoolSelect.jsx";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Select from "react-select";
import {
  Alert, Badge, Button, Card, CardBody, CardHeader, Col, Container, Form, FormFeedback,
  FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Nav, NavItem, NavLink,
  Row, Spinner, Table,
} from "reactstrap";
import { toast } from "react-toastify";

import Breadcrumbs from "../../components/Common/Breadcrumb.jsx";
import AccessibleSwitch from "../../components/Common/AccessibleSwitch.jsx";
import Paginations from "../../components/Common/Paginations.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getUsers } from "../../services/userService.jsx";
import { getSchools } from "../../services/schoolService.jsx";
import {
  getChatAiRuns, getChatAiSettings, testChatAiConnection, updateChatAiSettings,
} from "../../services/chatAiService.jsx";

const TOOL_LABELS = {
  list_students: "فهرست دانش‌آموزان", list_advisers: "فهرست مشاوران", list_calls: "تماس‌های خروجی",
  list_parent_tags: "تگ‌های مجموعه", list_support_forms: "فرم‌های تماس",
  list_adviser_students: "دانش‌آموزان مشاور", list_support_form_students: "دانش‌آموزان فرم تماس",
  list_support_form_questions: "سوالات فرم تماس", list_answer_sheets: "پاسخ‌نامه‌های فرم تماس",
};
const STATUS = {
  running: ["info", "در حال اجرا"], completed: ["success", "موفق"], failed: ["danger", "ناموفق"],
};
const SECRET_FIELDS = ["externalApiToken", "arvanApiKey"];
const BOOLEAN_FIELDS = [
  "isEnabled", "knowledgeBaseEnabled", "autoSyncEnabled", "guardrailEnabled",
  "promptInjectionProtectionEnabled", "contentModerationEnabled",
];
const NUMBER_FIELDS = [
  "botUserId", "temperature", "maxOutputTokens", "requestTimeoutMs", "historyMessageLimit",
  "maxRetries", "rateLimitPerMinute", "dailyTokenBudget",
];
const EMPTY = { externalApiToken: "", arvanApiKey: "" };
const formatDate = (value) => value ? new Date(value).toLocaleString("fa-IR") : "—";
const userLabel = (u) => u?.full_name || u?.fullName || u?.name || u?.username || `کاربر ${u?.id}`;
const schoolLabel = (s) => s?.name || s?.title || `مجموعه ${s?.id}`;

const normalizeForm = (data = {}) => ({
  ...data,
  externalApiToken: "",
  arvanApiKey: "",
  dailyTokenBudget: data.dailyTokenBudget ?? "",
  botUserId: data.botUserId ?? "",
  embeddingModel: data.embeddingModel ?? "",
  knowledgeBaseName: data.knowledgeBaseName ?? "",
  storageRegion: data.storageRegion ?? "",
  storageBucket: data.storageBucket ?? "",
  storagePrefix: data.storagePrefix ?? "",
  systemPrompt: data.systemPrompt ?? "",
  enabledTools: Array.isArray(data.enabledTools) ? data.enabledTools : [],
  availableTools: Array.isArray(data.availableTools) ? data.availableTools : [],
});

const validate = (form, saved) => {
  const errors = {};
  const https = (key, label) => {
    if (!form[key]) return;
    try { if (new URL(form[key]).protocol !== "https:") errors[key] = `${label} باید HTTPS باشد.`; }
    catch { errors[key] = `${label} معتبر نیست.`; }
  };
  https("externalApiBaseUrl", "آدرس External API");
  https("arvanGatewayBaseUrl", "آدرس درگاه آروان");
  const range = (key, min, max, label) => {
    const n = Number(form[key]);
    if (form[key] === "" || !Number.isFinite(n) || n < min || n > max) errors[key] = `${label} باید بین ${min} و ${max} باشد.`;
  };
  range("temperature", 0, 2, "Temperature"); range("maxOutputTokens", 128, 32000, "حداکثر توکن خروجی");
  range("requestTimeoutMs", 1000, 300000, "مهلت درخواست"); range("historyMessageLimit", 2, 100, "تعداد پیام تاریخچه");
  range("maxRetries", 0, 10, "تعداد تلاش مجدد"); range("rateLimitPerMinute", 1, 1000, "محدودیت درخواست");
  if (form.botUserId !== "" && (!Number.isInteger(Number(form.botUserId)) || Number(form.botUserId) < 1)) errors.botUserId = "کاربر ربات نامعتبر است.";
  if (form.dailyTokenBudget !== "" && Number(form.dailyTokenBudget) < 1000) errors.dailyTokenBudget = "بودجه روزانه حداقل ۱۰۰۰ توکن است.";
  if ((form.systemPrompt || "").length > 20000) errors.systemPrompt = "System prompt حداکثر ۲۰۰۰۰ کاراکتر است.";
  if (form.isEnabled) {
    if (!form.botUserId) errors.botUserId = "انتخاب کاربر ربات الزامی است.";
    if (!form.externalApiBaseUrl) errors.externalApiBaseUrl = "آدرس External API الزامی است.";
    if (!form.externalApiToken && !saved.externalApiTokenConfigured) errors.externalApiToken = "توکن External API الزامی است.";
    if (!form.arvanGatewayBaseUrl) errors.arvanGatewayBaseUrl = "آدرس درگاه آروان الزامی است.";
    if (!form.arvanApiKey && !saved.arvanApiKeyConfigured) errors.arvanApiKey = "کلید آروان الزامی است.";
    if (!String(form.chatModel || "").trim()) errors.chatModel = "مدل چت الزامی است.";
  }
  if (form.knowledgeBaseEnabled) {
    [["knowledgeBaseName", "نام پایگاه دانش"], ["embeddingModel", "مدل embedding"], ["storageRegion", "Region"], ["storageBucket", "Bucket"]]
      .forEach(([key, label]) => { if (!String(form[key] || "").trim()) errors[key] = `${label} الزامی است.`; });
  }
  if (form.autoSyncEnabled) {
    if (!form.knowledgeBaseEnabled) errors.autoSyncEnabled = "برای همگام‌سازی خودکار، پایگاه دانش را فعال کنید.";
    if (!String(form.storagePrefix || "").trim()) errors.storagePrefix = "Prefix برای همگام‌سازی خودکار الزامی است.";
  }
  if (form.enabledTools.some((tool) => !form.availableTools.includes(tool))) errors.enabledTools = "ابزار فعال نامعتبر است.";
  return errors;
};

const Field = ({ label, name, form, setField, errors, type = "text", dir, disabled, help, min, max }) => (
  <FormGroup>
    <Label for={`ai-${name}`}>{label}</Label>
    <Input id={`ai-${name}`} name={name} type={type} dir={dir} value={form[name] ?? ""}
      onChange={(e) => setField(name, e.target.value)} invalid={!!errors[name]} disabled={disabled} min={min} max={max} />
    <FormFeedback>{errors[name]}</FormFeedback>{help && <small className="text-muted">{help}</small>}
  </FormGroup>
);

const ChatAiSettings = () => {
  document.title = "تنظیمات ربات هوشمند چت | داشبورد آیسوق";
  const auth = useAuth();
  const canUpdate = auth.hasPermission("chat.ai.settings.update");
  const canRuns = auth.hasPermission("chat.ai.runs.index");
  const [tab, setTab] = useState("settings");
  const [saved, setSaved] = useState({});
  const [form, setForm] = useState(normalizeForm());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [errors, setErrors] = useState({});
  const [testResult, setTestResult] = useState(null);
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const userSearchTimerRef = useRef(null);
  const [schools, setSchools] = useState([]);
  const [secretVisible, setSecretVisible] = useState({});
  const [deleteSecret, setDeleteSecret] = useState(null);
  const [runs, setRuns] = useState([]);
  const [runsMeta, setRunsMeta] = useState({ page: 1, limit: 20, total: 0, lastPage: 1 });
  const [runsLoading, setRunsLoading] = useState(false);
  const [schoolRequired, setSchoolRequired] = useState(false);
  const [filters, setFilters] = useState({ schoolId: "", actorUserId: "", status: "" });
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(normalizeForm(saved)), [form, saved]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try { const data = await getChatAiSettings(); setSaved(data); setForm(normalizeForm(data)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadSettings(); }, [loadSettings]);
  const loadUsers = useCallback(async (search = "") => {
    if (!canUpdate && !canRuns) return;
    setUsersLoading(true);
    try { const result = await getUsers({ limit: 100, search }); setUsers(result.items || []); }
    catch { setUsers([]); }
    finally { setUsersLoading(false); }
  }, [canRuns, canUpdate]);
  useEffect(() => { loadUsers(); }, [loadUsers]);
  useEffect(() => () => clearTimeout(userSearchTimerRef.current), []);
  useEffect(() => { if (!canRuns) return; getSchools({ limit: 100 }).then((r) => setSchools(r.items || [])).catch(() => {}); }, [canRuns]);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setField = (name, value) => { setForm((prev) => ({ ...prev, [name]: value })); setErrors((prev) => ({ ...prev, [name]: undefined })); };
  const searchUsers = (value, { action } = {}) => {
    if (action !== "input-change") return value;
    clearTimeout(userSearchTimerRef.current);
    userSearchTimerRef.current = setTimeout(() => loadUsers(value.trim()), 350);
    return value;
  };
  const buildPayload = () => {
    const payload = {};
    Object.keys(form).forEach((key) => {
      if (key === "availableTools" || SECRET_FIELDS.includes(key)) return;
      const current = form[key]; const original = normalizeForm(saved)[key];
      if (JSON.stringify(current) === JSON.stringify(original)) return;
      if (NUMBER_FIELDS.includes(key)) payload[key] = current === "" ? null : Number(current);
      else payload[key] = current;
    });
    SECRET_FIELDS.forEach((key) => { if (form[key]) payload[key] = form[key]; });
    return payload;
  };
  const save = async ({ thenTest = false } = {}) => {
    const nextErrors = validate(form, saved); setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return false;
    setSaving(true);
    try {
      const data = await updateChatAiSettings(buildPayload());
      const next = Object.keys(data || {}).length ? data : await getChatAiSettings();
      setSaved(next); setForm(normalizeForm(next)); toast.success("تنظیمات ربات هوشمند ذخیره شد.");
      if (thenTest) await runTest();
      return true;
    } finally { setSaving(false); }
  };
  const runTest = async () => {
    setTesting(true); setTestResult(null);
    try { setTestResult(await testChatAiConnection()); }
    finally { setTesting(false); }
  };
  const copy = async (value) => { await navigator.clipboard.writeText(String(value)); toast.success("کپی شد."); };
  const confirmDeleteSecret = async () => {
    const key = deleteSecret; setDeleteSecret(null); setSaving(true);
    try { await updateChatAiSettings({ [key]: "" }); const data = await getChatAiSettings(); setSaved(data); setForm(normalizeForm(data)); toast.success("کلید حذف شد."); }
    finally { setSaving(false); }
  };
  const loadRuns = useCallback(async (page = 1) => {
    if (!canRuns) return; setRunsLoading(true);
    try { const data = await getChatAiRuns({ ...filters, page, limit: runsMeta.limit }); setRuns(data.items); setRunsMeta(data.meta); setSchoolRequired(false); }
    catch (e) { if (e?.response?.status === 403 && !filters.schoolId) setSchoolRequired(true); setRuns([]); }
    finally { setRunsLoading(false); }
  }, [canRuns, filters, runsMeta.limit]);
  useEffect(() => { if (tab === "runs") loadRuns(1); }, [tab, loadRuns]);

  if (loading) return <div className="page-content"><Container fluid><div className="placeholder-glow py-5"><span className="placeholder col-12 py-5" /></div></Container></div>;
  const disabled = !canUpdate || saving;
  const userOptions = users.map((user) => ({ value: String(user.id), label: userLabel(user), user }));
  const selectedBotUser = userOptions.find((option) => option.value === String(form.botUserId)) ||
    (form.botUserId ? { value: String(form.botUserId), label: `کاربر ${form.botUserId}` } : null);
  const section = (title, children) => <Card className="mb-3"><CardHeader><strong>{title}</strong></CardHeader><CardBody><Row>{children}</Row></CardBody></Card>;
  const bool = (key, label, help) => <Col md="6" className="mb-3"><AccessibleSwitch checked={!!form[key]} disabled={disabled} label={label} onChange={(v) => setField(key, v)} /><small className="text-muted d-block mt-1">{help}</small>{errors[key] && <small className="text-danger">{errors[key]}</small>}</Col>;

  return <div className="page-content" dir="rtl"><Container fluid>
    <Breadcrumbs title="چت آنلاین" breadcrumbItem="تنظیمات ربات هوشمند چت" />
    <Nav tabs className="mb-3">
      <NavItem><NavLink href="#" active={tab === "settings"} onClick={(e) => { e.preventDefault(); setTab("settings"); }}>تنظیمات</NavLink></NavItem>
      {canRuns && <NavItem><NavLink href="#" active={tab === "runs"} onClick={(e) => { e.preventDefault(); setTab("runs"); }}>مانیتورینگ اجراها</NavLink></NavItem>}
    </Nav>
    {tab === "settings" ? <Form onSubmit={(e) => { e.preventDefault(); save(); }}>
      {!canUpdate && <Alert color="info">تنظیمات در حالت فقط خواندنی نمایش داده می‌شود.</Alert>}
      {section("وضعیت و هویت ربات", <>
        {bool("isEnabled", "فعال‌بودن ربات", "کاربر انتخاب‌شده باید کاربر سیستمی اختصاصی ربات باشد.")}
        <Col md="6"><FormGroup><Label htmlFor="chat-ai-bot-user">کاربر ربات</Label><Select inputId="chat-ai-bot-user" isRtl isSearchable isClearable isLoading={usersLoading} isDisabled={disabled} options={userOptions} value={selectedBotUser} placeholder="نام یا شناسه کاربر را جستجو کنید" noOptionsMessage={() => "کاربری یافت نشد"} loadingMessage={() => "در حال جستجو…"} filterOption={() => true} onInputChange={searchUsers} onChange={(option) => setField("botUserId", option?.value || "")} />{errors.botUserId && <small className="text-danger d-block mt-1">{errors.botUserId}</small>}</FormGroup></Col>
        <Col xs="12"><small className="text-muted">آخرین بروزرسانی: {formatDate(saved.updatedAt)}</small></Col>
      </>)}
      {section("External API", <>
        <Col md="6"><Field label="آدرس پایه External API" name="externalApiBaseUrl" form={form} setField={setField} errors={errors} dir="ltr" disabled={disabled} /></Col>
        <Col md="6"><FormGroup><Label>توکن External API <Badge color={saved.externalApiTokenConfigured ? "success" : "secondary"}>{saved.externalApiTokenConfigured ? "تنظیم شده" : "تنظیم نشده"}</Badge></Label>{canUpdate && <div className="d-flex gap-2"><Input type={secretVisible.externalApiToken ? "text" : "password"} dir="ltr" value={form.externalApiToken} placeholder={saved.externalApiTokenMasked || "توکن جدید"} invalid={!!errors.externalApiToken} onChange={(e) => setField("externalApiToken", e.target.value)} /><Button type="button" color="light" aria-label="نمایش یا مخفی‌کردن توکن" onClick={() => setSecretVisible((p) => ({ ...p, externalApiToken: !p.externalApiToken }))}><i className="bx bx-show" /></Button>{saved.externalApiTokenConfigured && <Button type="button" color="danger" outline onClick={() => setDeleteSecret("externalApiToken")}>حذف</Button>}</div>}<FormFeedback className={errors.externalApiToken ? "d-block" : ""}>{errors.externalApiToken}</FormFeedback><small className="text-muted">همه داده‌های ربات فقط از External API خوانده می‌شوند.</small></FormGroup></Col>
      </>)}
      {section("درگاه هوش مصنوعی آروان", <>
        <Col md="6"><Field label="آدرس پایه درگاه" name="arvanGatewayBaseUrl" form={form} setField={setField} errors={errors} dir="ltr" disabled={disabled} /></Col>
        <Col md="6"><FormGroup><Label>کلید API آروان <Badge color={saved.arvanApiKeyConfigured ? "success" : "secondary"}>{saved.arvanApiKeyConfigured ? "تنظیم شده" : "تنظیم نشده"}</Badge></Label>{canUpdate && <div className="d-flex gap-2"><Input type={secretVisible.arvanApiKey ? "text" : "password"} dir="ltr" value={form.arvanApiKey} placeholder={saved.arvanApiKeyMasked || "کلید جدید"} invalid={!!errors.arvanApiKey} onChange={(e) => setField("arvanApiKey", e.target.value)} /><Button type="button" color="light" onClick={() => setSecretVisible((p) => ({ ...p, arvanApiKey: !p.arvanApiKey }))}><i className="bx bx-show" /></Button>{saved.arvanApiKeyConfigured && <Button type="button" color="danger" outline onClick={() => setDeleteSecret("arvanApiKey")}>حذف</Button>}</div>}<FormFeedback className={errors.arvanApiKey ? "d-block" : ""}>{errors.arvanApiKey}</FormFeedback></FormGroup></Col>
        {[ ["chatModel", "مدل چت", "text"], ["embeddingModel", "مدل Embedding", "text"], ["temperature", "Temperature", "number"], ["maxOutputTokens", "حداکثر توکن خروجی", "number"], ["requestTimeoutMs", "مهلت درخواست (ms)", "number"], ["maxRetries", "تلاش مجدد", "number"], ["historyMessageLimit", "تعداد پیام تاریخچه", "number"] ].map(([name,label,type]) => <Col md="6" key={name}><Field label={label} name={name} type={type} form={form} setField={setField} errors={errors} dir={type === "text" ? "ltr" : undefined} disabled={disabled} /></Col>)}
      </>)}
      {section("محدودیت مصرف", <><Col md="6"><Field label="محدودیت درخواست در دقیقه" name="rateLimitPerMinute" type="number" form={form} setField={setField} errors={errors} disabled={disabled} help="تعداد درخواست مجاز در هر دقیقه" /></Col><Col md="6"><Field label="بودجه روزانه توکن" name="dailyTokenBudget" type="number" form={form} setField={setField} errors={errors} disabled={disabled} help="خالی به معنی نامحدود؛ مستقل از محدودیت تعداد درخواست" /></Col></>)}
      {section("پایگاه دانش و همگام‌سازی", <>
        {bool("knowledgeBaseEnabled", "فعال‌سازی پایگاه دانش", "برای بازیابی محتوای پایگاه دانش")}{bool("autoSyncEnabled", "همگام‌سازی خودکار", "نیازمند Bucket و Prefix معتبر")}
        {[ ["knowledgeBaseName", "نام پایگاه دانش"], ["storageRegion", "Region"], ["storageBucket", "Bucket"], ["storagePrefix", "Prefix"] ].map(([name,label]) => <Col md="6" key={name}><Field label={label} name={name} form={form} setField={setField} errors={errors} dir="ltr" disabled={disabled || !form.knowledgeBaseEnabled} /></Col>)}
      </>)}
      {section("گاردریل", <>
        {bool("guardrailEnabled", "فعال‌سازی گاردریل", "کنترل داده حساس و محتوای ورودی")}{bool("promptInjectionProtectionEnabled", "محافظت Prompt Injection", "شناسایی تلاش برای دورزدن دستورها")}{bool("contentModerationEnabled", "پایش محتوا", "بررسی محتوای نامناسب")}
        <Col md="6"><FormGroup><Label>رفتار با داده حساس</Label><Input type="select" value={form.sensitiveDataAction || "redact"} disabled={disabled || !form.guardrailEnabled} onChange={(e) => setField("sensitiveDataAction", e.target.value)}><option value="mask">مخفی‌سازی بخشی از داده</option><option value="redact">حذف داده حساس</option><option value="block">مسدودسازی کامل پیام</option></Input></FormGroup></Col>
      </>)}
      {section("System Prompt و ابزارها", <>
        <Col xs="12"><FormGroup><Label>System Prompt</Label><Input type="textarea" rows="8" value={form.systemPrompt} disabled={disabled} invalid={!!errors.systemPrompt} onChange={(e) => setField("systemPrompt", e.target.value)} /><div className="d-flex justify-content-between"><FormFeedback>{errors.systemPrompt}</FormFeedback><small className="text-muted">{(form.systemPrompt || "").length.toLocaleString("fa-IR")} / ۲۰٬۰۰۰</small></div></FormGroup></Col>
        <Col xs="12"><Label>ابزارهای فعال</Label><div className="d-flex flex-wrap gap-3">{form.availableTools.map((tool) => <Label key={tool} className="border rounded p-2 mb-0"><Input type="checkbox" className="ms-2" checked={form.enabledTools.includes(tool)} disabled={disabled} onChange={(e) => setField("enabledTools", e.target.checked ? [...form.enabledTools, tool] : form.enabledTools.filter((x) => x !== tool))} />{TOOL_LABELS[tool] || tool}</Label>)}</div>{errors.enabledTools && <small className="text-danger">{errors.enabledTools}</small>}</Col>
      </>)}
      {canUpdate && <Card><CardBody className="d-flex flex-wrap gap-2 align-items-center"><Button color="primary" type="submit" disabled={saving || !dirty}>{saving ? <Spinner size="sm" /> : "ذخیره تنظیمات"}</Button><Button color="success" type="button" disabled={saving || testing} onClick={() => dirty ? save({ thenTest: true }) : runTest()}>{testing ? <Spinner size="sm" /> : dirty ? "ذخیره و تست اتصال" : "تست اتصال"}</Button><small className="text-muted">تست درگاه ممکن است مصرف بسیار کمی ایجاد کند.</small></CardBody></Card>}
      {testing && <Alert color="info" className="mt-3"><Spinner size="sm" className="ms-2" />در حال بررسی External API و درگاه هوش مصنوعی…</Alert>}
      {testResult?.ok && <Alert color="success" className="mt-3">اتصال برقرار است. مدل: <code>{testResult.aiGateway?.model || "—"}</code> — شناسه پیگیری: <code>{testResult.correlationId}</code> <Button type="button" size="sm" color="link" onClick={() => copy(testResult.correlationId)}>کپی</Button></Alert>}
    </Form> : <Card><CardHeader><Row className="g-2"><Col md="4"><SchoolSelect  value={filters.schoolId} invalid={schoolRequired && !filters.schoolId} onChange={(e) => setFilters((p) => ({ ...p, schoolId: e.target.value }))}><option value="">همه مجموعه‌ها</option>{schools.map((s) => <option key={s.id} value={s.id}>{schoolLabel(s)}</option>)}</SchoolSelect>{schoolRequired && <FormFeedback>انتخاب مجموعه برای حساب شما الزامی است.</FormFeedback>}</Col><Col md="3"><Select inputId="chat-ai-run-actor" isRtl isSearchable isClearable isLoading={usersLoading} options={userOptions} value={userOptions.find((option) => option.value === String(filters.actorUserId)) || null} placeholder="جستجوی کاربر اجراکننده" noOptionsMessage={() => "کاربری یافت نشد"} loadingMessage={() => "در حال جستجو…"} filterOption={() => true} onInputChange={searchUsers} onChange={(option) => setFilters((p) => ({ ...p, actorUserId: option?.value || "" }))} /></Col><Col md="3"><Input type="select" value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}><option value="">همه وضعیت‌ها</option><option value="running">در حال اجرا</option><option value="completed">موفق</option><option value="failed">ناموفق</option></Input></Col><Col md="2"><Button color="primary" className="w-100" onClick={() => loadRuns(1)}>اعمال فیلتر</Button></Col></Row></CardHeader><CardBody className="p-0">{runsLoading ? <div className="text-center p-5"><Spinner /></div> : <div className="table-responsive"><Table hover className="mb-0 align-middle"><thead><tr><th>وضعیت</th><th>Correlation ID</th><th>مجموعه / کاربر</th><th>گفتگو</th><th>مدل و ابزارها</th><th>توکن‌ها</th><th>مدت</th><th>شروع / پایان</th><th>خطا</th></tr></thead><tbody>{runs.map((run) => { const status = STATUS[run.status] || ["secondary", run.status]; const tools = run.tools_used || run.toolsUsed || []; const correlation = run.correlation_id || run.correlationId; return <tr key={run.id}><td><Badge color={status[0]}>{status[1]}</Badge></td><td><code dir="ltr">{correlation}</code><Button color="link" size="sm" onClick={() => copy(correlation)}><i className="bx bx-copy" /></Button></td><td>#{run.school_id ?? run.schoolId}<br/><small>کاربر #{run.actor_user_id ?? run.actorUserId}</small></td><td><Button tag={Link} to="/chat" size="sm" outline color="primary">گفتگو #{run.conversation_id ?? run.conversationId}</Button></td><td><code>{run.model || "—"}</code><div>{tools.map((t) => <Badge key={t} color="light" className="text-dark ms-1">{TOOL_LABELS[t] || t}</Badge>)}</div></td><td>ورودی: {Number(run.prompt_tokens || 0).toLocaleString("fa-IR")}<br/>خروجی: {Number(run.completion_tokens || 0).toLocaleString("fa-IR")}<br/><strong>کل: {(Number(run.prompt_tokens || 0) + Number(run.completion_tokens || 0)).toLocaleString("fa-IR")}</strong></td><td>{run.duration_ms == null ? "—" : `${Number(run.duration_ms).toLocaleString("fa-IR")} ms`}</td><td>{formatDate(run.created_at)}<br/><small>{formatDate(run.completed_at)}</small></td><td>{run.status === "failed" ? <code>{run.error_code || "—"}</code> : "—"}</td></tr>; })}{!runs.length && <tr><td colSpan="9" className="text-center text-muted py-5">هنوز اجرایی برای ربات ثبت نشده است.</td></tr>}</tbody></Table></div>}</CardBody><CardBody><Paginations perPageData={runsMeta.limit} data={runs} totalRecords={runsMeta.total} currentPage={runsMeta.page} setCurrentPage={loadRuns} isShowingPageLength={false} paginationDiv="col-sm-auto" paginationClass="pagination pagination-sm mb-0" /></CardBody></Card>}
    <Modal isOpen={!!deleteSecret} toggle={() => setDeleteSecret(null)}><ModalHeader toggle={() => setDeleteSecret(null)}>حذف کلید</ModalHeader><ModalBody>با حذف این credential، اتصال ربات تا ثبت کلید جدید از کار می‌افتد. ادامه می‌دهید؟</ModalBody><ModalFooter><Button color="danger" onClick={confirmDeleteSecret}>حذف کلید</Button><Button color="secondary" onClick={() => setDeleteSecret(null)}>انصراف</Button></ModalFooter></Modal>
  </Container></div>;
};

export default ChatAiSettings;
