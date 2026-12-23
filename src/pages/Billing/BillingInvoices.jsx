import Select from "react-select"
import BillingAdminActions from "./BillingAdminActions.jsx"
import SchoolSelect from "../../components/Common/SchoolSelect.jsx"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Alert, Badge, Button, Card, CardBody, CardHeader, Col, Input, Label, Row, Table } from "reactstrap"
import { Link, useNavigate } from "react-router-dom"
import Breadcrumbs from "../../components/Common/Breadcrumb"
import { useAuth } from "../../context/AuthContext.jsx"
import { getSchools } from "../../services/schoolService.jsx"
import { executeBillingReminders, executeBillingRestrictions, getBillingInvoices } from "../../services/billingService.jsx"
import InvoiceCreateModal from "./InvoiceCreateModal.jsx"
import CustomInvoiceModal from "./CustomInvoiceModal.jsx"
import { BILLING_ADMIN_ROLES, billingErrorMessage, formatJalali, getUserSchoolId, hasBillingRole, invalidateBillingCache, invalidateBillingContractViews, INVOICE_TYPE_LABELS, moneyDisplay, STATUS_LABELS, subscribeBillingCache } from "./billingUtils.js"
import { executeInvoiceSmsReminders, getSystemSmsTemplates } from "../../services/schoolSmsService.jsx"
import { invoiceReminderPayload } from "../SchoolSms/smsAdminUtils.js"

const visibilityOptions = [
  { value: "active", label: "فاکتورهای جاری" },
  { value: "deleted", label: "حذف‌شده‌ها" },
  { value: "all", label: "همه فاکتورها" },
]

export default function BillingInvoices() {
  document.title = "مالی و اشتراک | داشبورد آیسوق"
  const { user, hasPermission } = useAuth()
  const navigate = useNavigate()
  const fixedSchoolId = getUserSchoolId(user) || ""
  const schoolScoped = Boolean(fixedSchoolId)
  const canManage = hasBillingRole(user, BILLING_ADMIN_ROLES) && hasPermission("billing.auto-invoices.manage")
  const [selectedSchoolName, setSelectedSchoolName] = useState("")
  const [adminAction, setAdminAction] = useState(null)
  const allowInvoiceOverrides = hasBillingRole(user, BILLING_ADMIN_ROLES) && hasPermission("billing.invoices.override")
  const [filters, setFilters] = useState({ schoolId: fixedSchoolId, status: "", search: "", page: 1, limit: 10 })
  const [result, setResult] = useState({ items: [], kpis: {}, pagination: { page: 1, lastPage: 1, total: 0 } })
  const [schools, setSchools] = useState([])
  const [schoolsLoading, setSchoolsLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [executing, setExecuting] = useState("")
  const [notice, setNotice] = useState("")
  const [selectedInvoices, setSelectedInvoices] = useState([])
  const [smsTemplates, setSmsTemplates] = useState([])
  const [smsTemplateId, setSmsTemplateId] = useState("")

  useEffect(() => {
    let active = true
    setSchoolsLoading(true)
    getSchools({ limit: 100 }).then((response) => {
      if (!active) return
      const allowedSchools = response.items || []
      setSchools(allowedSchools)
      setFilters((current) => ({
        ...current,
        schoolId: current.schoolId || fixedSchoolId || (allowedSchools.length === 1 ? String(allowedSchools[0].id) : ""),
      }))
    }).catch(() => { if (active) setSchools([]) }).finally(() => { if (active) setSchoolsLoading(false) })
    return () => { active = false }
  }, [fixedSchoolId])
  const latestLoad = useRef(0)
  const load = useCallback(async () => {
    const request = ++latestLoad.current
    if (schoolsLoading) return
    const selectedSchoolId = filters.schoolId || fixedSchoolId
    if (schoolScoped && !selectedSchoolId) {
      setError(schools.length ? "برای مشاهده فاکتورها یک مجموعه را انتخاب کنید." : "هیچ مجموعه مجازی برای این حساب یافت نشد.")
      setLoading(false)
      return
    }
    setLoading(true); setError("")
    try {
      const data = await getBillingInvoices({ ...filters, visibility: canManage ? filters.visibility || "active" : undefined, schoolId: selectedSchoolId })
      if (request === latestLoad.current) setResult(data)
    } catch (e) {
      if (request === latestLoad.current) {
        setResult({ items: [], pagination: {} })
        setError(billingErrorMessage(e))
      }
    } finally { if (request === latestLoad.current) setLoading(false) }
  }, [filters, canManage, schoolScoped, fixedSchoolId, schools, schoolsLoading])
  useEffect(() => { load(); return subscribeBillingCache(load) }, [load])
  useEffect(() => { setSelectedInvoices([]) }, [filters.schoolId, filters.status, filters.search, filters.visibility])
  const school = schools.find(item => String(item.id) === String(filters.schoolId))
  const schoolName = selectedSchoolName || school?.name || school?.title ||
    (String(filters.schoolId) === String(fixedSchoolId) && (user?.school?.name || user?.schoolName)) || ""
  const reminderSchoolId = selectedInvoices[0]?.schoolId
  useEffect(() => { setSmsTemplates([]); setSmsTemplateId(""); if (reminderSchoolId) getSystemSmsTemplates(reminderSchoolId, "unpaid_invoice").then(setSmsTemplates).catch(() => {}) }, [reminderSchoolId])

  const kpis = useMemo(() => ["unpaid", "paid", "expired"].map((status) => ({ status, ...(result.kpis?.[status] || {}) })), [result.kpis])
  const execute = async (kind) => {
    if (executing || !window.confirm(`آیا از اجرای فرآیند ${kind === "reminders" ? "یادآوری" : "محدودسازی"} مطمئن هستید؟`)) return
    setExecuting(kind)
    try { kind === "reminders" ? await executeBillingReminders() : await executeBillingRestrictions(); invalidateBillingCache() }
    finally { setExecuting("") }
  }
  const invoiceCreated = async (invoice) => {
    const number = invoice?.invoiceNumber || invoice?.invoice_number || invoice?.number || invoice?.id
    setNotice(number ? `فاکتور جدید با شماره ${number} با موفقیت صادر شد.` : "فاکتور جدید با موفقیت صادر شد.")
    await load()
  }
  const toggleReminderInvoice = (invoice) => setSelectedInvoices((current) => current.some((item) => item.id === invoice.id) ? current.filter((item) => item.id !== invoice.id) : [...current, invoice])
  const queueSmsReminders = async () => { const template = smsTemplates.find((item) => String(item.id) === String(smsTemplateId)); if (!template || !selectedInvoices.length) return; const schoolName = selectedInvoices[0].schoolName || selectedInvoices[0].school?.name || reminderSchoolId; if (!window.confirm(`مجموعه: ${schoolName}\nتعداد فاکتور: ${selectedInvoices.length}\nقالب: ${template.title}\nارسال انجام شود؟`)) return; await executeInvoiceSmsReminders(invoiceReminderPayload(reminderSchoolId, selectedInvoices.map((item) => item.id), smsTemplateId)); navigate(`/school-sms/jobs?schoolId=${reminderSchoolId}`) }

  return <div className="page-content" dir="rtl"><div className="container-fluid">
    <Breadcrumbs title="مالی و اشتراک" breadcrumbItem="فاکتورها" />
    {notice && <Alert color="success" toggle={() => setNotice("")}>{notice}</Alert>}
    <Row>{kpis.map((kpi) => <Col md={4} key={kpi.status}><Card><CardBody><div className="text-muted">{STATUS_LABELS[kpi.status]}</div><h4>{kpi.count == null ? "—" : Number(kpi.count).toLocaleString("fa-IR")} فاکتور</h4><small>{kpi.amount == null && kpi.totalAmount == null ? "مبلغ نامشخص" : moneyDisplay(kpi.amount ?? kpi.totalAmount)}</small></CardBody></Card></Col>)}</Row>
    <Card><CardHeader className="d-flex flex-wrap gap-2 justify-content-between"><strong>فهرست فاکتورها</strong><div className="d-flex gap-2">
      {selectedInvoices.length > 0 && <><Input type="select" style={{ minWidth: 220 }} value={smsTemplateId} onChange={(e) => setSmsTemplateId(e.target.value)}><option value="">قالب یادآوری پیامکی</option>{smsTemplates.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</Input><Button size="sm" color="warning" disabled={!smsTemplateId} onClick={queueSmsReminders}>ارسال یادآوری پیامکی ({selectedInvoices.length})</Button></>}
      {hasPermission("billing.execute") && <><Button size="sm" outline onClick={() => execute("reminders")} disabled={!!executing}>اجرای یادآوری‌ها</Button><Button size="sm" outline color="warning" onClick={() => execute("restrictions")} disabled={!!executing}>اجرای محدودیت‌ها</Button></>}
      {hasPermission("billing.invoices.create") && <><Button size="sm" color="primary" onClick={() => setCreateOpen(true)}>صدور اشتراک</Button><Button size="sm" color="info" onClick={() => setCustomOpen(true)}>فاکتور سفارشی</Button></>}
      {hasPermission("billing.pricing.show") && <Button size="sm" tag={Link} to="/billing/pricing">تنظیم قیمت</Button>}
    </div></CardHeader><CardBody>
      <Row className="g-2 mb-3">
        <Col md={4}><Label for="schoolFilter">مجموعه</Label><SchoolSelect id="schoolFilter"  value={filters.schoolId} disabled={schoolsLoading || (schoolScoped && schools.length === 1)} onChange={(e) => {
          setSelectedSchoolName(e.target.selectedOptions?.[0]?.label || "")
          setFilters({ ...filters, schoolId: e.target.value, page: 1 })
        }}><option value="">{schoolScoped ? "انتخاب مجموعه" : "همه مجموعه‌ها"}</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name || s.title}</option>)}</SchoolSelect></Col>
        <Col md={3}><Label for="statusFilter">وضعیت</Label><Input id="statusFilter" type="select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}><option value="">همه</option>{Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Input></Col>
        <Col md={5}><Label for="invoiceSearch">شماره فاکتور</Label><Input id="invoiceSearch" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })} placeholder="جستجو…" /></Col>
      </Row>
      {canManage && <div className="d-flex flex-wrap gap-2 my-3">
        <Select isRtl isSearchable aria-label="نمایش فاکتورها" options={visibilityOptions}
          value={visibilityOptions.find((option) => option.value === (filters.visibility || "active"))}
          onChange={({ value }) => setFilters({ ...filters, visibility: value, page: 1 })} />
        <Button color="primary" outline disabled={!filters.schoolId} onClick={() => setAdminAction({ schoolId: filters.schoolId, schoolName })}>مهلت تنظیم فرم مجموعه</Button>
        {adminAction && <BillingAdminActions action={adminAction} close={() => setAdminAction(null)} refresh={() => { setSelectedInvoices([]); invalidateBillingContractViews(adminAction.schoolId) }} />}
      </div>}
      {error && <Alert color="danger">{error}<Button color="link" onClick={load}>تلاش دوباره</Button></Alert>}
      <div className="table-responsive"><Table hover className="align-middle"><thead><tr><th>شماره</th><th>نوع</th><th>مجموعه</th><th>وضعیت</th><th>تاریخ صدور</th><th>جمع قبل از تخفیف</th><th>تخفیف</th><th>مالیات</th><th>ارزش افزوده</th><th>مبلغ قابل پرداخت</th><th><span className="visually-hidden">عملیات</span></th></tr></thead><tbody>
        {loading ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan="11"><span className="placeholder col-12" /></td></tr>) : result.items.length ? result.items.map((invoice) => <tr key={invoice.id}><td>{!invoice.deleted_at && invoice.status === "unpaid" && <Button size="sm" outline disabled={selectedInvoices.length > 0 && String(reminderSchoolId) !== String(invoice.schoolId)} onClick={() => toggleReminderInvoice(invoice)}>{selectedInvoices.some((item) => item.id === invoice.id) ? "انتخاب‌شده" : "انتخاب"}</Button>} {invoice.number || invoice.invoiceNumber || invoice.id}</td><td><Badge color="info">{INVOICE_TYPE_LABELS[invoice.type] || "فاکتور"}</Badge></td><td>{invoice.school?.name || invoice.schoolName || "—"}</td><td>{invoice.deleted_at && <><Badge color="secondary">حذف‌شده</Badge><div className="text-break">{invoice.deletion_reason} · {formatJalali(invoice.deleted_at)} · شناسه حذف‌کننده {invoice.deleted_by_user_id}</div></>} <Badge color={invoice.status === "paid" ? "success" : invoice.status === "expired" ? "danger" : "warning"}>{STATUS_LABELS[invoice.status] || invoice.status}</Badge></td><td>{invoice.issuedAt ? formatJalali(invoice.issuedAt) : "—"}</td><td>{moneyDisplay(invoice.subtotalAmount)}</td><td>{moneyDisplay(invoice.discountAmount)}</td><td>{moneyDisplay(invoice.taxAmount)}</td><td>{moneyDisplay(invoice.vatAmount)}</td><td>{moneyDisplay(invoice.totalAmount)}</td><td>{hasPermission("billing.invoices.show") && <Button tag={Link} size="sm" to={`/billing/invoices/${invoice.id}?schoolId=${invoice.schoolId}`}>جزئیات</Button>}{canManage && Number(invoice.schoolId) > 0 && !invoice.deleted_at && ["unpaid", "expired"].includes(invoice.status) && <Button className="me-2" size="sm" color="danger" outline onClick={() => setAdminAction(invoice)}>حذف فاکتور</Button>}</td></tr>) : <tr><td colSpan="11" className="text-center py-5 text-muted">فاکتوری یافت نشد.</td></tr>}
      </tbody></Table></div>
      <div className="d-flex justify-content-between align-items-center"><small>{Number(result.pagination.total || 0).toLocaleString("fa-IR")} مورد</small><div><Button size="sm" className="ms-2" disabled={filters.page <= 1 || loading} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>قبلی</Button><span>{filters.page.toLocaleString("fa-IR")} از {Number(result.pagination.lastPage || 1).toLocaleString("fa-IR")}</span><Button size="sm" className="me-2" disabled={filters.page >= result.pagination.lastPage || loading} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>بعدی</Button></div></div>
    </CardBody></Card>
    <InvoiceCreateModal open={createOpen} toggle={() => setCreateOpen(false)} schools={schools} fixedSchoolId={fixedSchoolId} allowOverrides={allowInvoiceOverrides} onCreated={invoiceCreated} />
    <CustomInvoiceModal open={customOpen} toggle={() => setCustomOpen(false)} schools={schools} fixedSchoolId={fixedSchoolId} allowOverrides={allowInvoiceOverrides} onCreated={invoiceCreated} />
  </div></div>
}
