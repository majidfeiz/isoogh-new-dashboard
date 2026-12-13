import SchoolSelect from "../../components/Common/SchoolSelect.jsx";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Card, CardBody, CardHeader, Col, Container, FormGroup, Input, Label, Row, Spinner, Table } from "reactstrap";
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { SchoolPicker } from "../IncomingCalls/IncomingCallsCommon.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { activateSchoolSms, createSchoolSmsTemplate, executeSchoolSmsTest, getDefaultSchoolSmsSettings, getSchoolSmsSettings, getSchoolSmsTemplates, saveDefaultSchoolSmsSettings, saveSchoolSmsSettings, testSchoolSmsConnection, testSendSchoolSms, updateSchoolSmsTemplate } from "../../services/schoolSmsService.jsx";
import { addServiceToken, apiErrorMessage, canonicalServiceTemplate, createIdempotencyKey, credentialStatusOf, defaultSettingsPayload, defaultSystemAccountReady, settingsPayload, SMS_VARIABLES, validateTemplate } from "./schoolSmsUtils.js";

const emptyTemplate = { title: "", body: "", lineType: "promotional", providerTemplate: "", variableKeys: [] };
const statusView = { connected: ["success", "متصل"], failed: ["danger", "ناموفق"], inactive: ["secondary", "غیرفعال"] };
const isAdminRole = (user) => (user?.roles || []).some((role) => ["admin", "super_manager"].includes(String(typeof role === "string" ? role : role?.name).toLowerCase()));

export default function SchoolSmsSettings() {
  document.title = "پیامک مجموعه | داشبورد آیسوق";
  const { selectedSchoolId, setSelectedSchoolId, hasPermission, user } = useAuth();
  const [schoolId, setSchoolId] = useState(String(selectedSchoolId || ""));
  const [settings, setSettings] = useState(null);
  const [defaultSettings, setDefaultSettings] = useState(null);
  const [defaultForm, setDefaultForm] = useState({ sender: "", unitPrice: "", apiKey: "" });
  const [defaultLoading, setDefaultLoading] = useState(false);
  const [showDefaultKey, setShowDefaultKey] = useState(false);
  const [defaultTest, setDefaultTest] = useState({ recipient: "", message: "پیام آزمایشی سامانه پیامکی" });
  const [defaultTestResult, setDefaultTestResult] = useState(null);
  const [form, setForm] = useState({ lineType: "promotional", sender: "", apiKey: "" });
  const [templates, setTemplates] = useState([]);
  const [template, setTemplate] = useState(emptyTemplate);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState("");
  const testSendKey = useRef(null);
  const bodyRef = useRef(null);
  const canManageDefaults = hasPermission("school-sms.settings.activate") && isAdminRole(user);

  const loadDefaults = useCallback(async (signal) => {
    if (!canManageDefaults) return;
    setDefaultLoading(true);
    try {
      const next = await getDefaultSchoolSmsSettings({ signal });
      if (signal?.aborted) return;
      const normalized = next || { sender: null, unitPrice: 0, hasApiKey: false, encryptionReady: false, updatedAt: null };
      setDefaultSettings(normalized);
      setDefaultForm({ sender: normalized.sender || "", unitPrice: normalized.unitPrice ?? "", apiKey: "" });
    } catch (e) {
      if (e?.code !== "ERR_CANCELED") setError(apiErrorMessage(e, "دریافت تنظیمات حساب پیش‌فرض ناموفق بود."));
    } finally { if (!signal?.aborted) setDefaultLoading(false); }
  }, [canManageDefaults]);
  useEffect(() => { const controller = new AbortController(); loadDefaults(controller.signal); return () => controller.abort(); }, [loadDefaults]);

  const load = useCallback(async (id, signal) => {
    if (!id) return;
    setLoading(true); setError(""); setSettings(null); setTemplates([]); setTemplate(emptyTemplate); setEditingId(null); testSendKey.current = null;
    try {
      const [nextSettings, nextTemplates] = await Promise.all([
        hasPermission("school-sms.settings.show") ? getSchoolSmsSettings(id, { signal }) : null,
        hasPermission("school-sms.templates.index") ? getSchoolSmsTemplates(id, { signal }) : [],
      ]);
      if (signal.aborted) return;
      setSettings(nextSettings ? { ...nextSettings, isEnabled: nextSettings.isEnabled === true } : null); setTemplates(nextTemplates);
      if (nextSettings) setForm({ lineType: nextSettings.lineType || "promotional", sender: nextSettings.sender || "", apiKey: "" });
    } catch (e) { if (e?.code !== "ERR_CANCELED") setError("دریافت اطلاعات پیامک ناموفق بود."); }
    finally { if (!signal.aborted) setLoading(false); }
  }, [hasPermission]);
  useEffect(() => { const controller = new AbortController(); load(schoolId, controller.signal); return () => controller.abort(); }, [schoolId, load]);
  const changeSchool = (value) => { setSettings(null); setTemplates([]); setForm({ lineType: "promotional", sender: "", apiKey: "" }); setSchoolId(value); setSelectedSchoolId(value); };
  const run = async (name, task, definitive = true) => { setBusy(name); try { const result = await task(); if (definitive) testSendKey.current = null; await load(schoolId, new AbortController().signal); return result; } finally { setBusy(""); } };
  const saveSettings = () => run("save", () => saveSchoolSmsSettings(settingsPayload(schoolId, form)));
  const testSend = async () => { testSendKey.current ||= createIdempotencyKey(); try { await run("test-send", () => testSendSchoolSms(Number(schoolId), testSendKey.current), false); testSendKey.current = null; } catch (e) { if (e?.code !== "ECONNABORTED" && e?.code !== "ERR_NETWORK") testSendKey.current = null; } };
  const insertVariable = (key) => { if (template.lineType === "service") { setTemplate((old) => addServiceToken(old, key)); return; } const el = bodyRef.current; const token = `{{${key}}}`; const start = el?.selectionStart ?? template.body.length; const end = el?.selectionEnd ?? start; setTemplate((old) => ({ ...old, body: old.body.slice(0, start) + token + old.body.slice(end), variableKeys: old.variableKeys.includes(key) ? old.variableKeys : [...old.variableKeys, key] })); requestAnimationFrame(() => el?.focus()); };
  const saveTemplate = async () => { const canonical = template.lineType === "service" ? canonicalServiceTemplate(template) : template; const message = validateTemplate(canonical); if (message) { setError(message); return; } const payload = { schoolId: Number(schoolId), title: canonical.title.trim(), body: canonical.body, lineType: canonical.lineType, providerTemplate: canonical.lineType === "service" ? canonical.providerTemplate.trim() : null, variableKeys: canonical.variableKeys }; await run("template", () => editingId ? updateSchoolSmsTemplate(editingId, payload) : createSchoolSmsTemplate(payload)); };
  const saveDefaults = async () => {
    const unitPrice = Number(defaultForm.unitPrice);
    if (!Number.isInteger(unitPrice) || unitPrice <= 0) { setError("قیمت هر segment باید عدد صحیح مثبت باشد."); return; }
    setBusy("defaults");
    try {
      await saveDefaultSchoolSmsSettings(defaultSettingsPayload(defaultForm));
      await loadDefaults(new AbortController().signal);
      setDefaultForm((old) => ({ ...old, apiKey: "" }));
      setShowDefaultKey(false);
      toast.success("تنظیمات حساب پیش‌فرض ذخیره شد.");
      if (schoolId) await load(schoolId, new AbortController().signal);
      window.dispatchEvent(new CustomEvent("school-sms:default-settings-updated"));
      window.dispatchEvent(new CustomEvent("billing-wallet:invalidate"));
    } catch (e) { setError(apiErrorMessage(e, "ذخیره تنظیمات حساب پیش‌فرض ناموفق بود.")); } finally { setBusy(""); }
  };
  const sendDefaultTest = async () => {
    if (!schoolId || !defaultTest.recipient.trim() || !defaultTest.message.trim()) { setError("برای ارسال تست، مجموعه، شماره گیرنده و متن پیام را وارد کنید."); return; }
    setBusy("default-test"); setDefaultTestResult(null); setError("");
    try {
      const result = await executeSchoolSmsTest({ schoolId: Number(schoolId), recipient: defaultTest.recipient.trim(), message: defaultTest.message.trim(), idempotencyKey: createIdempotencyKey() });
      setDefaultTestResult(result); toast.success("پیامک آزمایشی در صف ارسال قرار گرفت.");
    } catch (e) { setError(apiErrorMessage(e, "ارسال پیامک آزمایشی ناموفق بود.")); }
    finally { setBusy(""); }
  };
  const defaultCredentialStatus = credentialStatusOf(defaultSettings);

  return <div className="page-content"><Container fluid><Breadcrumbs title="تنظیمات" breadcrumbItem="پیامک مجموعه" />
    {canManageDefaults && <Card><CardHeader><h5 className="mb-0">تنظیمات سراسری حساب پیش‌فرض سیستم</h5></CardHeader><CardBody>
      {defaultLoading ? <div className="text-center py-3"><Spinner /></div> : defaultSettings && <>
        {defaultCredentialStatus === "ready" && <Alert color="success">API Key فعال و قابل استفاده است.</Alert>}
        {defaultCredentialStatus === "fallback" && <Alert color="warning">{defaultSettings.credentialMessage || "کلید ذخیره‌شده قابل رمزگشایی نبود و سامانه موقتاً از API Key سرویس OTP استفاده می‌کند. لطفاً API Key را مجدداً ذخیره کنید."}</Alert>}
        {defaultCredentialStatus === "requires_reentry" && <Alert color="danger">{defaultSettings.credentialMessage || "API Key ذخیره‌شده قابل استفاده نیست. لطفاً API Key را مجدداً وارد و ذخیره کنید."}</Alert>}
        {defaultCredentialStatus === "missing" && <Alert color="danger">API Key حساب پیش‌فرض تنظیم نشده است.</Alert>}
        {!defaultSettings.encryptionReady && <Alert color="danger">کلید رمزنگاری سامانه پیامکی روی Backend تنظیم نشده است. قبل از ذخیره API Key، متغیر SCHOOL_SMS_ENCRYPTION_KEY را تنظیم و Backend را restart کنید.</Alert>}
        <Row><Col md="4"><FormGroup><Label>فرستنده پیش‌فرض</Label><Input value={defaultForm.sender} onChange={(e) => setDefaultForm({ ...defaultForm, sender: e.target.value })} /></FormGroup></Col><Col md="4"><FormGroup><Label>قیمت ریالی هر segment</Label><Input type="number" min="1" step="1" value={defaultForm.unitPrice} onChange={(e) => setDefaultForm({ ...defaultForm, unitPrice: e.target.value })} /></FormGroup></Col><Col md="4"><FormGroup><Label>API Key پیش‌فرض</Label><div className="input-group"><Input type={showDefaultKey ? "text" : "password"} autoComplete="new-password" value={defaultForm.apiKey} disabled={!defaultSettings.encryptionReady} placeholder={defaultSettings.hasApiKey ? "کلید قبلی حفظ می‌شود" : "کلید API"} onChange={(e) => setDefaultForm({ ...defaultForm, apiKey: e.target.value })} /><Button type="button" outline disabled={!defaultSettings.encryptionReady} onClick={() => setShowDefaultKey(!showDefaultKey)}>{showDefaultKey ? "پنهان" : "نمایش"}</Button></div></FormGroup></Col></Row>
        <div className="d-flex gap-2 flex-wrap"><Button color={defaultCredentialStatus === "requires_reentry" ? "danger" : "primary"} disabled={!!busy || !defaultSettings.encryptionReady} onClick={saveDefaults}>{["fallback","requires_reentry"].includes(defaultCredentialStatus) ? "ثبت مجدد API Key" : "ذخیره تنظیمات سراسری"}</Button><Badge color={defaultSettings.hasApiKey ? "success" : "secondary"} className="align-self-center">{defaultSettings.hasApiKey ? "API Key ثبت شده" : "API Key ثبت نشده"}</Badge></div>
        <div className="border-top mt-4 pt-4"><h6>ارسال تست حساب پیش‌فرض</h6><Row className="g-3"><Col md="4"><Label>شماره گیرنده</Label><Input inputMode="tel" value={defaultTest.recipient} onChange={(e) => setDefaultTest({ ...defaultTest, recipient: e.target.value })} /></Col><Col md="8"><Label>متن آزمایشی</Label><Input value={defaultTest.message} onChange={(e) => setDefaultTest({ ...defaultTest, message: e.target.value })} /></Col></Row><Button outline color="warning" className="mt-3" disabled={!!busy || !schoolId || !defaultSystemAccountReady(defaultSettings) || defaultCredentialStatus === "requires_reentry"} onClick={sendDefaultTest}>ارسال تست</Button>{defaultTestResult && <Alert color="success" className="mt-3"><div>پیامک آزمایشی در صف ارسال قرار گرفت.</div><div>شناسه جاب: {defaultTestResult.job?.id || defaultTestResult.jobId || "—"}</div>{defaultTestResult.preview && <div>{defaultTestResult.preview.characterCount ?? "—"} کاراکتر، {defaultTestResult.preview.encoding || "—"}، {defaultTestResult.preview.segmentCount ?? "—"} بخش</div>}<div className="mt-2"><Button tag={Link} to={`/school-sms/jobs?schoolId=${schoolId}`} size="sm" color="link">مشاهده جاب‌ها و پیام‌ها</Button></div></Alert>}</div>
      </>}
    </CardBody></Card>}
    <Card><CardBody><Row><Col lg="5"><SchoolPicker value={schoolId} onChange={changeSchool} disabled={busy || loading} /></Col></Row></CardBody></Card>
    {error && <Alert color="danger">{error}</Alert>}{loading && <div className="text-center py-5"><Spinner /></div>}
    {!schoolId && <Alert color="info">برای مدیریت پیامک، مجموعه را انتخاب کنید.</Alert>}
    {!loading && schoolId && settings && <Card><CardHeader className="d-flex justify-content-between"><h5 className="mb-0">اتصال کاوه‌نگار</h5><Badge color={statusView[settings.connectionStatus]?.[0] || "secondary"}>{statusView[settings.connectionStatus]?.[1] || settings.connectionStatus}</Badge></CardHeader><CardBody>
      {settings.connectionStatus === "failed" && settings.lastError && <Alert color="danger">{settings.lastError}</Alert>}
      <Row><Col md="4"><FormGroup><Label>نوع خط</Label><Input type="select" value={form.lineType} disabled={!hasPermission("school-sms.settings.manage")} onChange={(e) => setForm({ ...form, lineType: e.target.value })}><option value="promotional">تبلیغاتی</option><option value="service">خدماتی</option></Input></FormGroup></Col><Col md="4"><FormGroup><Label>شماره فرستنده</Label><Input value={form.sender} disabled={!hasPermission("school-sms.settings.manage")} onChange={(e) => setForm({ ...form, sender: e.target.value })} /></FormGroup></Col><Col md="4"><FormGroup><Label>API Key</Label><div className="input-group"><Input type={showKey ? "text" : "password"} autoComplete="new-password" value={form.apiKey} disabled={!hasPermission("school-sms.settings.manage")} placeholder={settings.hasApiKey ? "کلید قبلی حفظ می‌شود" : "کلید API"} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} /><Button type="button" outline onClick={() => setShowKey(!showKey)}>{showKey ? "پنهان" : "نمایش"}</Button></div></FormGroup></Col></Row>
      {hasPermission("school-sms.settings.manage") && <div className="d-flex gap-2 flex-wrap"><Button color="primary" disabled={!!busy} onClick={saveSettings}>ذخیره اتصال</Button><Button outline color="primary" disabled={!!busy} onClick={() => run("test", () => testSchoolSmsConnection(Number(schoolId)))}>تست اتصال</Button><Button outline color="warning" disabled={!!busy} onClick={testSend}>ارسال پیام آزمایشی</Button></div>}
      {canManageDefaults && <div className="border-top mt-4 pt-4"><Label>منبع اعتبار</Label><Input type="select"  value={settings.credentialSource} onChange={(e) => run("activation", () => activateSchoolSms({ schoolId: Number(schoolId), isEnabled: settings.isEnabled, credentialSource: e.target.value }))}><option value="school">اعتبار کاوه‌نگار مدرسه</option><option value="system" disabled={!defaultSystemAccountReady(defaultSettings)}>کیف پول ای‌سوق مدرسه</option></Input>{!defaultSystemAccountReady(defaultSettings) && <Alert color="secondary" className="mt-2">حساب پیش‌فرض سیستم هنوز API Key، فرستنده، قیمت معتبر و زیرساخت رمزنگاری آماده ندارد.</Alert>}{settings.credentialSource === "system" && <Alert color="warning" className="mt-2">هزینه هر ارسال از موجودی کیف پول مجموعه کسر می‌شود؛ پیش از ارسال موجودی را بررسی کنید.</Alert>}<Button color={settings.isEnabled ? "danger" : "success"} outline disabled={!!busy || (!settings.isEnabled && settings.credentialSource === "system" && !defaultSystemAccountReady(defaultSettings))} onClick={() => run("activation", () => activateSchoolSms({ schoolId: Number(schoolId), isEnabled: !settings.isEnabled, credentialSource: settings.credentialSource }))}>{settings.isEnabled ? "غیرفعال کردن سرویس" : "فعال کردن سرویس"}</Button></div>}
    </CardBody></Card>}
    {!loading && schoolId && hasPermission("school-sms.templates.index") && <Card><CardHeader><h5 className="mb-0">قالب‌ها</h5></CardHeader><CardBody>
      {hasPermission("school-sms.templates.manage") && <div className="border rounded p-3 mb-4"><Row><Col md="4"><Label>عنوان</Label><Input value={template.title} onChange={(e) => setTemplate({ ...template, title: e.target.value })} /></Col><Col md="4"><Label>نوع خط</Label><Input type="select" value={template.lineType} onChange={(e) => setTemplate({ ...template, lineType: e.target.value, providerTemplate: e.target.value === "service" ? template.providerTemplate : "", variableKeys: e.target.value === "service" ? template.variableKeys.slice(0, 3) : template.variableKeys })}><option value="promotional">تبلیغاتی</option><option value="service">خدماتی</option></Input></Col>{template.lineType === "service" && <Col md="4"><Label>نام قالب کاوه‌نگار</Label><Input value={template.providerTemplate} onChange={(e) => setTemplate({ ...template, providerTemplate: e.target.value })} /></Col>}</Row><Label className="mt-3">متن قالب</Label><Input innerRef={bodyRef} type="textarea" rows="4" value={template.body} onChange={(e) => setTemplate({ ...template, body: e.target.value })} /><div className="d-flex gap-2 flex-wrap my-2">{SMS_VARIABLES.map((item) => <Button key={item.key} size="sm" outline type="button" disabled={template.lineType === "service" && template.variableKeys.length >= 3 && !template.variableKeys.includes(item.key)} onClick={() => insertVariable(item.key)}>{item.label}</Button>)}</div><div className="small text-muted mb-2">در خط خدماتی ترتیب متغیرها معادل token، token2 و token3 است.</div><Button color="primary" disabled={!!busy} onClick={saveTemplate}>{editingId ? "ذخیره ویرایش" : "ساخت قالب"}</Button></div>}
      {templates.length === 0 ? <div className="text-muted text-center py-4">قالبی ثبت نشده است.</div> : <div className="table-responsive"><Table><thead><tr><th>عنوان</th><th>نوع خط</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>{templates.map((item) => <tr key={item.id}><td>{item.title}</td><td>{item.lineType === "service" ? "خدماتی" : "تبلیغاتی"}</td><td><Badge color={item.isActive === false ? "secondary" : "success"}>{item.isActive === false ? "غیرفعال" : "فعال"}</Badge></td><td>{hasPermission("school-sms.templates.manage") && <div className="d-flex gap-2"><Button size="sm" outline onClick={() => { setEditingId(item.id); setTemplate({ title: item.title || "", body: item.body || "", lineType: item.lineType || "promotional", providerTemplate: item.providerTemplate || "", variableKeys: item.variableKeys || [] }); }}>ویرایش</Button><Button size="sm" outline color={item.isActive === false ? "success" : "danger"} disabled={!!busy} onClick={() => run("template-status", () => updateSchoolSmsTemplate(item.id, { schoolId: Number(schoolId), isActive: item.isActive === false }))}>{item.isActive === false ? "فعال‌سازی" : "غیرفعال‌سازی"}</Button></div>}</td></tr>)}</tbody></Table></div>}
    </CardBody></Card>}
  </Container></div>;
}
