import { SearchableSchoolSelect } from "../../components/Common/SchoolSelect.jsx";
import React, { useEffect, useMemo, useState } from "react";
import Select from "react-select";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import gregorian from "react-date-object/calendars/gregorian";
import persianFa from "react-date-object/locales/persian_fa";
import gregorianEn from "react-date-object/locales/gregorian_en";
import { Alert, Button, Card, CardBody, Input, Label, Table } from "reactstrap";
import { Navigate } from "react-router-dom";
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getSchools } from "../../services/schoolService.jsx";
import { getIncomingSupportForms, getIncomingSupporters } from "../../services/incomingCallService.jsx";
import { exportIncomingCallPerformance, getIncomingCallPerformance, incomingPerformanceQueryKey } from "../../services/incomingCallPerformanceService.jsx";

const searchOptions = [{ value: "studentName", label: "نام دانش‌آموز" }, { value: "ssn", label: "کد ملی" }, { value: "studentUsername", label: "نام کاربری" }];
export default function IncomingCallPerformance() {
  const { user, hasPermission } = useAuth();
  const [schools, setSchools] = useState([]); const [forms, setForms] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [schoolId, setSchoolId] = useState(""); const [formId, setFormId] = useState("");
  const [supporters, setSupporters] = useState([]);
  const [formsLoading, setFormsLoading] = useState(false);
  useEffect(() => {
    setSupporters([]); setFilters((current) => ({ ...current, supporterId: "" }));
    if (!schoolId) return undefined;
    let active = true;
    getIncomingSupporters(schoolId).then((data) => { if (active) setSupporters(Array.isArray(data) ? data : data.items || []); }).catch(() => { if (active) setSupporters([]); });
    return () => { active = false; };
  }, [schoolId]);
  const [formSearch, setFormSearch] = useState(""); const [schoolSearch, setSchoolSearch] = useState("");
  const [searchType, setSearchType] = useState("studentName"); const [search, setSearch] = useState(""); const [debounced, setDebounced] = useState("");
  const [filters, setFilters] = useState({ supporterId: "", from: "", to: "" }); const [page, setPage] = useState(1);
  const [report, setReport] = useState(null); const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [forbidden, setForbidden] = useState(false);
  const isAdmin = (user?.roles || []).some((role) => ["admin", "super_manager"].includes(typeof role === "string" ? role : role?.name));
  const fail = (caught) => { if (caught?.response?.status === 403) setForbidden(true); else setError(caught?.response?.status === 404 ? "فرم یا مجموعه مورد نظر یافت نشد." : "دریافت گزارش ناموفق بود."); };
  useEffect(() => { const timer = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 350); return () => clearTimeout(timer); }, [search]);
  useEffect(() => { setSchoolId(""); setFormId(""); setReport(null); }, [user?.id]);
  useEffect(() => {
    const controller = new AbortController(); const timer = setTimeout(async () => {
      try { if (isAdmin) { const result = await getSchools({ page: 1, limit: 100, search: schoolSearch, signal: controller.signal }); if (!controller.signal.aborted) setSchools(result.items); }
        else setSchools(user?.managedSchools || user?.manager?.schools || user?.schools || (user?.school ? [user.school] : []));
      } catch (caught) { if (!controller.signal.aborted) fail(caught); }
    }, 350); return () => { clearTimeout(timer); controller.abort(); };
  }, [isAdmin, user, schoolSearch]);
  useEffect(() => {
    setForms([]); if (!schoolId) return undefined;
    const controller = new AbortController(); const timer = setTimeout(() => {
      getIncomingSupportForms({ schoolId, search: formSearch, page: 1, limit: 20, signal: controller.signal }).then((result) => { if (!controller.signal.aborted) setForms((result.items || []).filter((item) => !["outbound", "outgoing"].includes(item.formType ?? item.form_type))); }).catch((caught) => { if (!controller.signal.aborted) fail(caught); });
    }, 350); return () => { clearTimeout(timer); controller.abort(); };
  }, [schoolId, formSearch]);
  const query = useMemo(() => ({ schoolId, formId, page, limit: 15, ...filters, [searchType]: debounced }), [schoolId, formId, page, filters, searchType, debounced]);
  const queryKey = JSON.stringify(incomingPerformanceQueryKey(user?.id, query));
  const downloadExcel = async () => {
    if (exporting || !schoolId || !formId || !hasPermission("incoming-call-performance-reports.export")) return;
    setExporting(true); setError("");
    try {
      const blob = await exportIncomingCallPerformance(query);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      try { link.href = url; link.download = "incoming-call-performance.xlsx"; document.body.appendChild(link); link.click(); }
      finally { link.remove(); URL.revokeObjectURL(url); }
    } catch (caught) {
      const message = caught?.response?.data?.message;
      setError(caught?.response?.status === 403 ? "اجازه دریافت خروجی این گزارش را ندارید." : caught?.response?.status === 404 ? "فرم یا مجموعه مورد نظر یافت نشد." : (Array.isArray(message) ? message.join("، ") : typeof message === "string" ? message : "دریافت خروجی اکسل ناموفق بود."));
    } finally { setExporting(false); }
  };
  useEffect(() => {
    setReport(null); setError(""); if (!schoolId || !formId) { setLoading(false); return undefined; }
    const controller = new AbortController(); setLoading(true);
    getIncomingCallPerformance(query, controller.signal).then((data) => { if (!controller.signal.aborted) setReport(data); }).catch((caught) => { if (!controller.signal.aborted) fail(caught); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [queryKey]);
  if (forbidden || !hasPermission("incoming-call-performance-reports.index")) return <Navigate to="/403" replace/>;
  const options = (items) => items.map((item) => ({ value: String(item.id), label: item.title || item.name || String(item.id) }));
  const questions = [...(report?.questions || [])].sort((a,b) => Number(a.order || 0) - Number(b.order || 0));
  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="گزارش‌ها" breadcrumbItem="گزارش عملکرد تماس‌های ورودی"/><Card><CardBody><div className="d-flex justify-content-end mb-3">{hasPermission("incoming-call-performance-reports.export") && <Button color="success" disabled={exporting || !schoolId || !formId} onClick={downloadExcel}>{exporting ? <><span className="spinner-border spinner-border-sm me-2" role="status"/>در حال دریافت…</> : "خروجی اکسل"}</Button>}</div><div className="row g-3">
    <div className="col-md-4"><Label>مجموعه</Label><SearchableSchoolSelect isRtl isSearchable options={options(schools)} value={options(schools).find((item) => item.value === schoolId) || null} placeholder="جست‌وجو و انتخاب مجموعه" noOptionsMessage={() => "مجموعه‌ای یافت نشد"} onInputChange={(value, action) => { if (action.action === "input-change") setSchoolSearch(value); }} onChange={(option) => { setSchoolId(option.value); setFormSearch(""); setFormId(""); setForms([]); setReport(null); setPage(1); }}/></div>
    <div className="col-md-4"><Label>فرم تماس ورودی</Label><Select isRtl isSearchable isDisabled={!schoolId} options={options(forms)} value={options(forms).find((item) => item.value === formId) || null} placeholder="جست‌وجو و انتخاب فرم ورودی" noOptionsMessage={() => "فرمی یافت نشد"} onInputChange={(value, action) => { if (action.action === "input-change") setFormSearch(value); }} onChange={(option) => { setFormId(option.value); setPage(1); }}/></div>
    <div className="col-md-4"><Label>نوع جست‌وجوی دانش‌آموز</Label><Select isRtl isSearchable options={searchOptions} value={searchOptions.find((item) => item.value === searchType)} onChange={(option) => { setSearchType(option.value); setPage(1); }}/></div>
    <div className="col-md-3"><Label>جست‌وجوی دانش‌آموز</Label><Input value={search} onChange={(event) => setSearch(event.target.value)}/></div>
    <div className="col-md-3"><Label htmlFor="performance-supporter">پشتیبان (نام یا موبایل)</Label><Select inputId="performance-supporter" isRtl isSearchable isClearable isDisabled={!schoolId} options={supporters.map((item) => ({ value: String(item.id), label: `${item.user?.name || item.name || "بدون نام"} — ${item.user?.phone || item.phone || "بدون موبایل"}` }))} value={supporters.filter((item) => String(item.id) === String(filters.supporterId)).map((item) => ({ value: String(item.id), label: `${item.user?.name || item.name || "بدون نام"} — ${item.user?.phone || item.phone || "بدون موبایل"}` }))[0] || null} placeholder="جست‌وجوی نام یا شماره موبایل پشتیبان" noOptionsMessage={() => "پشتیبانی یافت نشد"} onChange={(option) => { setFilters((current) => ({ ...current, supporterId: option?.value || "" })); setPage(1); }}/></div>
    {[["from", "از تاریخ ثبت پاسخ"], ["to", "تا تاریخ ثبت پاسخ"]].map(([key,label]) => <div className="col-md-3" key={key}><Label className="d-block" htmlFor={`incoming-performance-${key}`}>{label}</Label><DatePicker id={`incoming-performance-${key}`} calendar={persian} locale={persianFa} format="YYYY/MM/DD" value={filters[key] ? new DateObject({ date: filters[key], format: "YYYY-MM-DD", calendar: gregorian, locale: gregorianEn }).convert(persian, persianFa) : null} onChange={(value) => { setFilters((current) => ({ ...current, [key]: value ? new DateObject(value).convert(gregorian, gregorianEn).format("YYYY-MM-DD") : "" })); setPage(1); }} style={{ width: "100%" }} containerStyle={{ width: "100%", display: "block" }} inputClass="form-control w-100" placeholder="انتخاب تاریخ شمسی" calendarPosition="bottom-right" portal portalTarget={typeof document !== "undefined" ? document.body : undefined}/></div>)}
  </div></CardBody></Card>{error && <Alert color="danger">{error}</Alert>}{loading ? <div role="status" className="text-center py-5">در حال دریافت گزارش…</div> : report ? <Card><CardBody>{!report.rows?.length ? <div className="text-muted text-center py-4">دانش‌آموزی مطابق فیلترها یافت نشد.</div> : <Table responsive bordered><thead><tr><th>دانش‌آموز</th><th>کد ملی</th><th>نام کاربری</th><th>نام و نام خانوادگی پشتیبان</th><th>شماره پشتیبان</th>{questions.map((question) => <th key={question.id}>{question.title || question.question}</th>)}</tr></thead><tbody>{report.rows.map((row) => <tr key={row.studentId}><td>{row.user?.name ?? "—"}</td><td>{row.user?.ssn ?? "—"}</td><td>{row.user?.username ?? "—"}</td><td>{row.supporterName ?? "—"}</td><td dir="ltr">{row.supporterPhone ?? "—"}</td>{questions.map((question) => <td key={question.id}>{row.answers?.[String(question.id)] ?? "—"}</td>)}</tr>)}</tbody></Table>}<div className="d-flex justify-content-between"><Button disabled={page <= 1} onClick={() => setPage(page-1)}>قبلی</Button><span>تعداد دانش‌آموزان: {report.meta?.total ?? 0}</span><Button disabled={page * 15 >= Number(report.meta?.total || 0)} onClick={() => setPage(page+1)}>بعدی</Button></div></CardBody></Card> : !error && !loading && <Alert color="info">مجموعه و فرم تماس ورودی را انتخاب کنید.</Alert>}</div></div>;
}
