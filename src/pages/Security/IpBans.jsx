import PropTypes from "prop-types"
import { countryText } from "./CountryPolicyFields.jsx"
import React, { useCallback, useEffect, useRef, useState } from "react"
import {
  Alert, Badge, Button, Card, CardBody, Col, Container, Form, FormGroup, Input, Label,
  Modal, ModalBody, ModalFooter, ModalHeader, Offcanvas, OffcanvasBody, OffcanvasHeader,
  Nav, NavItem, NavLink, Row, Spinner, Table,
} from "reactstrap"
import { toast } from "react-toastify"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import Paginations from "../../components/Common/Paginations.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getIpBan, getIpBans, unblockIpBan } from "../../services/ipBanService.jsx"
import { formatIpBanDate, IP_BAN_REASON, IP_BAN_STATUS, ipBanErrorMessage, remainingDuration, toIsoOrUndefined } from "./ipBanUtils.js"
import IpBanSettings from "./IpBanSettings.jsx"
import IpWhitelist from "./IpWhitelist.jsx"

const INITIAL_FILTERS = {
  search: "", status: "active", reason: "", minStrikeCount: "", from: "", to: "",
  sortBy: "blockedUntil", sortOrder: "DESC", page: 1, limit: 20,
}

const filterParams = (filters) => ({
  search: filters.search.trim() || undefined,
  status: filters.status || "active",
  reason: filters.reason || undefined,
  minStrikeCount: filters.minStrikeCount === "" ? undefined : Number(filters.minStrikeCount),
  from: toIsoOrUndefined(filters.from),
  to: toIsoOrUndefined(filters.to),
  sortBy: filters.sortBy,
  sortOrder: filters.sortOrder,
  page: Number(filters.page) || 1,
  limit: Math.min(100, Math.max(1, Number(filters.limit) || 20)),
})

const Countdown = ({ value, active }) => {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active || !value || new Date(value).getTime() <= Date.now()) return undefined
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active, value])
  return <span>{active && value ? remainingDuration(value, now) : "—"}</span>
}

const SkeletonRows = () => <tbody className="placeholder-glow" aria-label="در حال بارگذاری">
  {Array.from({ length: 6 }).map((_, row) => <tr key={row}>{Array.from({ length: 12 }).map((__, col) => <td key={col}><span className="placeholder col-10" /></td>)}</tr>)}
</tbody>

const DetailDrawer = ({ ip, item, onClose }) => {
  const [detail, setDetail] = useState(item)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    if (!ip) return undefined
    let active = true
    setDetail(item); setError(""); setLoading(true)
    getIpBan(ip).then((data) => { if (active) setDetail(data) }).catch((requestError) => { if (active) setError(ipBanErrorMessage(requestError, "دریافت جزئیات IP ناموفق بود.")) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [ip, item])
  const rows = detail ? [
    ["IP", detail.ipAddress], ["کشور", countryText(detail)], ["وضعیت", IP_BAN_STATUS[detail.status]?.label || detail.status],
    ["خطاهای دوره جاری", detail.failureCount], ["دفعات مسدودی", detail.strikeCount],
    ["علت آخرین خطا", IP_BAN_REASON[detail.lastReason] || detail.lastReason],
    ["آخرین تلاش ناموفق", formatIpBanDate(detail.lastFailureAt)], ["آخرین زمان مسدودی", formatIpBanDate(detail.lastBlockedAt)],
    ["پایان مسدودی", formatIpBanDate(detail.blockedUntil)], ["ایجاد", formatIpBanDate(detail.createdAt)], ["آخرین بروزرسانی", formatIpBanDate(detail.updatedAt)],
  ] : []
  return <Offcanvas isOpen={Boolean(ip)} direction="end" toggle={onClose} scrollable>
    <OffcanvasHeader toggle={onClose}>جزئیات IP مسدودشده</OffcanvasHeader>
    <OffcanvasBody>{loading ? <div className="text-center py-5"><Spinner /></div> : error ? <Alert color="danger">{error}</Alert> : <dl className="row">{rows.map(([label, value]) => <React.Fragment key={label}><dt className="col-5">{label}</dt><dd className="col-7 text-break" dir={label === "IP" ? "ltr" : undefined}>{value ?? "—"}</dd></React.Fragment>)}</dl>}</OffcanvasBody>
  </Offcanvas>
}

export default function IpBans() {
  document.title = "IPهای مسدودشده | آیسوق"
  const { hasPermission } = useAuth()
  const canUnblock = hasPermission("auth.ip-bans.unblock")
  const canManageSettings = hasPermission("auth.ip-bans.settings")
  const canViewWhitelist = hasPermission("auth.ip-bans.whitelist.index")
  const canManageWhitelist = hasPermission("auth.ip-bans.whitelist.manage")
  const [activeTab, setActiveTab] = useState("bans")
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [applied, setApplied] = useState(INITIAL_FILTERS)
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, lastPage: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState(null)
  const [unblockTarget, setUnblockTarget] = useState(null)
  const [reason, setReason] = useState("")
  const [resetStrikes, setResetStrikes] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)

  const load = useCallback(async () => {
    setLoading(true); setError("")
    try {
      const result = await getIpBans(filterParams(applied))
      setItems(result.items); setMeta(result.meta)
    } catch (requestError) {
      setItems([]); setError(ipBanErrorMessage(requestError, "دریافت فهرست IPهای مسدودشده ناموفق بود."))
    } finally { setLoading(false) }
  }, [applied])
  useEffect(() => { load() }, [load])

  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }))
  const applyFilters = (event) => { event.preventDefault(); setApplied({ ...filters, page: 1 }) }
  const resetFilters = () => { setFilters(INITIAL_FILTERS); setApplied(INITIAL_FILTERS) }
  const setPage = (page) => setApplied((current) => ({ ...current, page }))
  const openUnblock = (event, item) => { event.stopPropagation(); setUnblockTarget(item); setReason(""); setResetStrikes(false) }
  const closeUnblock = () => { if (!submitting) setUnblockTarget(null) }
  const reasonValid = reason.trim().length >= 3 && reason.trim().length <= 500
  const submitUnblock = async () => {
    if (!reasonValid || submitLock.current || !unblockTarget) return
    submitLock.current = true; setSubmitting(true)
    try {
      await unblockIpBan(unblockTarget.ipAddress, { reason: reason.trim(), resetStrikes })
      toast.success(`مسدودی IP ${unblockTarget.ipAddress} رفع شد.`)
      setUnblockTarget(null); await load()
    } catch (requestError) { toast.error(ipBanErrorMessage(requestError, "رفع مسدودی IP انجام نشد.")) }
    finally { submitLock.current = false; setSubmitting(false) }
  }

  return <div className="page-content"><Container fluid>
    <Breadcrumbs title="امنیت" breadcrumbItem="IPهای مسدودشده" />
    <p className="text-muted small">کشور تقریبی IP بر اساس داده‌های <a href="https://www.maxmind.com/" rel="noreferrer" target="_blank">GeoLite2 از MaxMind</a></p>
    <Nav tabs className="mb-4"><NavItem><NavLink href="#" active={activeTab === "bans"} onClick={(event) => { event.preventDefault(); setActiveTab("bans") }}>IPهای مسدودشده</NavLink></NavItem>{canManageSettings && <NavItem><NavLink href="#" active={activeTab === "settings"} onClick={(event) => { event.preventDefault(); setActiveTab("settings") }}>تنظیمات امنیت ورود</NavLink></NavItem>}{canViewWhitelist && <NavItem><NavLink href="#" active={activeTab === "whitelist"} onClick={(event) => { event.preventDefault(); setActiveTab("whitelist") }}>لیست سفید IP</NavLink></NavItem>}</Nav>
    {activeTab === "settings" && canManageSettings && <IpBanSettings />}
    {activeTab === "whitelist" && canViewWhitelist && <IpWhitelist canManage={canManageWhitelist} onBanRefresh={load} />}
    {activeTab === "bans" && <>
    <Card><CardBody><Form onSubmit={applyFilters}><Row className="g-3">
      <Col lg="3" md="6"><FormGroup><Label for="ip-search">جست‌وجوی IP</Label><Input id="ip-search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="IPv4 یا IPv6" dir="ltr" /></FormGroup></Col>
      <Col lg="2" md="6"><FormGroup><Label for="ip-status">وضعیت</Label><Input id="ip-status" type="select" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}><option value="active">فعال</option><option value="expired">منقضی</option><option value="unblocked">رفع‌شده</option><option value="all">همه</option></Input></FormGroup></Col>
      <Col lg="3" md="6"><FormGroup><Label for="ip-reason">علت آخرین خطا</Label><Input id="ip-reason" type="select" value={filters.reason} onChange={(e) => setFilter("reason", e.target.value)}><option value="">همه علت‌ها</option>{Object.entries(IP_BAN_REASON).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Input></FormGroup></Col>
      <Col lg="2" md="6"><FormGroup><Label for="ip-strikes">حداقل strike</Label><Input id="ip-strikes" type="number" min="0" step="1" value={filters.minStrikeCount} onChange={(e) => setFilter("minStrikeCount", e.target.value)} /></FormGroup></Col>
      <Col lg="3" md="6"><FormGroup><Label for="ip-from">آخرین تلاش از</Label><Input id="ip-from" type="datetime-local" value={filters.from} onChange={(e) => setFilter("from", e.target.value)} /></FormGroup></Col>
      <Col lg="3" md="6"><FormGroup><Label for="ip-to">آخرین تلاش تا</Label><Input id="ip-to" type="datetime-local" value={filters.to} onChange={(e) => setFilter("to", e.target.value)} /></FormGroup></Col>
      <Col lg="2" md="4"><FormGroup><Label for="ip-sort">مرتب‌سازی</Label><Input id="ip-sort" type="select" value={filters.sortBy} onChange={(e) => setFilter("sortBy", e.target.value)}><option value="blockedUntil">پایان مسدودی</option><option value="lastFailureAt">آخرین خطا</option><option value="lastBlockedAt">آخرین مسدودی</option><option value="strikeCount">تعداد strike</option><option value="ipAddress">IP</option></Input></FormGroup></Col>
      <Col lg="2" md="4"><FormGroup><Label for="ip-order">ترتیب</Label><Input id="ip-order" type="select" value={filters.sortOrder} onChange={(e) => setFilter("sortOrder", e.target.value)}><option value="DESC">نزولی</option><option value="ASC">صعودی</option></Input></FormGroup></Col>
      <Col lg="2" md="4"><FormGroup><Label for="ip-limit">تعداد در صفحه</Label><Input id="ip-limit" type="select" value={filters.limit} onChange={(e) => setFilter("limit", Number(e.target.value))}>{[10, 20, 50, 100].map((value) => <option key={value} value={value}>{value}</option>)}</Input></FormGroup></Col>
      <Col xs="12" className="d-flex gap-2"><Button color="primary" type="submit">اعمال فیلترها</Button><Button color="light" type="button" onClick={resetFilters}>پاک‌کردن</Button></Col>
    </Row></Form></CardBody></Card>
    <Card><CardBody>
      {error && <Alert color="danger" className="d-flex justify-content-between align-items-center"><span>{error}</span><Button color="danger" outline size="sm" onClick={load}>تلاش مجدد</Button></Alert>}
      {!error && !loading && items.length === 0 && <div className="text-center text-muted py-5"><i className="bx bx-shield-x fs-1 d-block mb-2" />IP مسدودشده‌ای مطابق فیلترها یافت نشد.</div>}
      {(loading || items.length > 0) && <div className="table-responsive"><Table hover className="align-middle table-nowrap"><thead><tr><th>IP</th><th>کشور</th><th>وضعیت</th><th>خطاهای جاری</th><th>دفعات مسدودی</th><th>علت آخرین خطا</th><th>آخرین تلاش ناموفق</th><th>آخرین مسدودی</th><th>پایان ban</th><th>زمان باقی‌مانده</th><th>بروزرسانی</th><th>عملیات</th></tr></thead>{loading ? <SkeletonRows /> : <tbody>{items.map((item) => { const status = IP_BAN_STATUS[item.status] || { label: item.status || "—", color: "secondary" }; return <tr key={item.ipAddress} role="button" onClick={() => setSelected(item)}><td dir="ltr" className="fw-semibold">{item.ipAddress}</td><td>{countryText(item)}</td><td><Badge color={status.color}>{status.label}</Badge></td><td>{item.failureCount ?? 0}</td><td>{item.strikeCount ?? 0}</td><td>{IP_BAN_REASON[item.lastReason] || item.lastReason || "—"}</td><td>{formatIpBanDate(item.lastFailureAt)}</td><td>{formatIpBanDate(item.lastBlockedAt)}</td><td>{formatIpBanDate(item.blockedUntil)}</td><td><Countdown value={item.blockedUntil} active={item.status === "active"} /></td><td>{formatIpBanDate(item.updatedAt)}</td><td>{canUnblock && item.status === "active" ? <Button size="sm" color="danger" outline onClick={(event) => openUnblock(event, item)}>رفع مسدودی</Button> : "—"}</td></tr> })}</tbody>}</Table></div>}
      {!loading && !error && meta.total > 0 && <Paginations perPageData={meta.limit} data={items} totalRecords={meta.total} totalPages={meta.lastPage} currentPage={meta.page} setCurrentPage={setPage} isShowingPageLength />}
    </CardBody></Card>
    <DetailDrawer ip={selected?.ipAddress} item={selected} onClose={() => setSelected(null)} />
    <Modal isOpen={Boolean(unblockTarget)} toggle={closeUnblock} centered><ModalHeader toggle={closeUnblock}>رفع مسدودی IP</ModalHeader><ModalBody>
      <Alert color="warning">رفع مسدودی برای IP <strong dir="ltr">{unblockTarget?.ipAddress}</strong> انجام می‌شود.</Alert>
      <FormGroup><Label for="unblock-reason">دلیل رفع مسدودی</Label><Input id="unblock-reason" type="textarea" rows="4" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} invalid={reason.length > 0 && !reasonValid} /><div className="d-flex justify-content-between"><small className={reason.length > 0 && !reasonValid ? "text-danger" : "text-muted"}>حداقل ۳ و حداکثر ۵۰۰ کاراکتر</small><small>{reason.length}/۵۰۰</small></div></FormGroup>
      <FormGroup check><Input id="reset-strikes" type="checkbox" checked={resetStrikes} onChange={(e) => setResetStrikes(e.target.checked)} /><Label for="reset-strikes" check>پاک کردن سابقه strike</Label></FormGroup>
      {resetStrikes && <Alert color="danger" className="mt-3 mb-0">با انتخاب این گزینه، سابقه دفعات مسدودی این IP نیز صفر می‌شود.</Alert>}
    </ModalBody><ModalFooter><Button color="light" onClick={closeUnblock} disabled={submitting}>انصراف</Button><Button color="danger" onClick={submitUnblock} disabled={!reasonValid || submitting}>{submitting ? <><Spinner size="sm" className="me-1" />در حال ارسال...</> : "رفع مسدودی"}</Button></ModalFooter></Modal>
    </>}
  </Container></div>
}

export { filterParams }

Countdown.propTypes = {value:PropTypes.string,active:PropTypes.bool}
DetailDrawer.propTypes = {ip:PropTypes.string,item:PropTypes.object,onClose:PropTypes.func}
