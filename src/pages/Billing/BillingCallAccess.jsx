import BillingAccessTabs from "./BillingAccessTabs.jsx"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Select from "react-select";
import DatePicker from "react-multi-date-picker";
import TimePicker from "react-multi-date-picker/plugins/time_picker";
import persian from "react-date-object/calendars/persian";
import persianFa from "react-date-object/locales/persian_fa";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  FormFeedback,
  FormGroup,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getSchools } from "../../services/schoolService.jsx";
import {
  createBillingCallAccessOverride,
  getBillingCallAccess,
  revokeBillingCallAccessOverride,
} from "../../services/billingService.jsx";
import FormGracePanel from "./FormGracePanel.jsx";
import {
  BILLING_ADMIN_ROLES,
  hasBillingRole,
  invalidateBillingCache,
  billingErrorMessage,
} from "./billingUtils.js";
import {
  billingCallAccessFieldErrors,
  CALL_ACCESS_TYPES,
  callAccessStatus,
  countdownText,
  formatCallAccessDate,
  overrideStatus,
  validateCallAccessOverride,
} from "./billingCallAccessUtils.js";

const emptyForm = { invoiceId: "", type: "payment_extension", startsAt: null, expiresAt: null, reason: "" };
export default function BillingCallAccess() {
  const { user, hasPermission } = useAuth();
  const [chosen, setChosen] = useState(null);
  const [params] = useSearchParams();
  if (!hasBillingRole(user, BILLING_ADMIN_ROLES) || !hasPermission("billing.call-access.index"))
    return <Navigate to="/403" replace />;
  const id = Number(params.get("schoolId"));
  const schoolId = Number.isSafeInteger(id) && id > 0 ? String(id) : "";
  return <AccessPage key={schoolId} chosen={chosen} setChosen={setChosen} schoolId={schoolId} />;
}

function AccessPage({ schoolId, chosen, setChosen }) {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const limit = [20, 50, 100].includes(Number(params.get("limit"))) ? Number(params.get("limit")) : 20;
  const canManage = hasPermission("billing.call-access.manage");
  const [result, setResult] = useState({
    items: [],
    pagination: { page: 1, limit: 20, total: 0, lastPage: 1 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [schools, setSchools] = useState([]);
  const [schoolsLoading, setSchoolsLoading] = useState(false);
  const schoolRequest = useRef(null);
  const schoolTimer = useRef(null);
  const request = useRef(null);
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now());
  const updateQuery = (updates) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        Object.entries(updates).forEach(([key, value]) =>
          value ? next.set(key, String(value)) : next.delete(key),
        );
        return next;
      },
      { replace: true },
    );
  const loadSchools = useCallback(
    async (search = "") => {
      schoolRequest.current?.abort();
      const controller = new AbortController();
      schoolRequest.current = controller;
      setSchoolsLoading(true);
      try {
        const data = await getSchools({
          signal: controller.signal,
          page: 1,
          limit: 100,
          search,
          sortBy: "name",
          sortOrder: "ASC",
        });
        if (controller.signal.aborted) return;
        setSchools((current) =>
          [...current, ...data.items].filter(
            (item, index, list) =>
              item?.id != null && list.findIndex((other) => String(other.id) === String(item.id)) === index,
          ),
        );
      } catch (e) {
        if (!controller.signal.aborted && e.response?.status === 403) navigate("/403", { replace: true });
      } finally {
        if (!controller.signal.aborted) setSchoolsLoading(false);
      }
    },
    [navigate],
  );
  useEffect(() => {
    loadSchools();
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      clearInterval(tick);
      schoolRequest.current?.abort();
      clearTimeout(schoolTimer.current);
    };
  }, [loadSchools]);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const data = await getBillingCallAccess({ page, limit, schoolId, signal: controller.signal });
      if (!controller.signal.aborted) setResult(data);
    } catch (caught) {
      if (caught?.code === "ERR_CANCELED" || controller.signal.aborted) return;
      if (caught?.response?.status === 403) {
        navigate("/403", { replace: true });
        return;
      }
      setResult({ items: [], pagination: { total: 0, lastPage: 1 } });
      setError(billingErrorMessage(caught));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [limit, navigate, page, schoolId]);
  useEffect(() => {
    load();
    return () => request.current?.abort();
  }, [load]);
  useEffect(() => {
    const current = Date.now();
    const next = Math.min(
      ...result.items
        .flatMap((item) => [
          item.activeOverride?.expiresAt,
          ...(item.overrideHistory || []).filter((row) => !row.revokedAt).map((row) => row.startsAt),
        ])
        .map(Date.parse)
        .filter((time) => time > current),
    );
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => load(), Math.min(next - current + 500, 2147483647));
    return () => clearTimeout(timer);
  }, [result, load]);
  const openGrant = (item) => {
    setSelected(item);
    setForm({ ...emptyForm, invoiceId: item.invoiceId || "" });
    setFieldErrors({});
  };
  const submit = async () => {
    if (!canManage || saving || !selected) return;
    const checked = validateCallAccessOverride(form);
    if (Object.keys(checked.errors).length) {
      setFieldErrors(checked.errors);
      return;
    }
    setSaving(true);
    setFieldErrors({});
    try {
      await createBillingCallAccessOverride({ schoolId: selected.schoolId, ...checked.payload });
      setSelected(null);
      invalidateBillingCache();
      if (!request.current?.signal.aborted) await load();
    } catch (caught) {
      if (caught?.response?.status === 403) {
        navigate("/403", { replace: true });
        return;
      }
      const fields = billingCallAccessFieldErrors(caught);
      setFieldErrors(Object.keys(fields).length ? fields : { form: billingErrorMessage(caught) });
    } finally {
      setSaving(false);
    }
  };
  const revoke = async (item, activeOverride) => {
    if (!canManage || saving) return;
    if (
      !window.confirm(
        "آیا از لغو این مهلت مطمئن هستید؟ در صورت فعال بودن محدودیت مالی، تماس دوباره مسدود می‌شود.",
      )
    )
      return;
    setSaving(true);
    try {
      await revokeBillingCallAccessOverride(activeOverride.id, item.schoolId);
      invalidateBillingCache();
      if (!request.current?.signal.aborted) await load();
    } catch (caught) {
      if (caught?.response?.status === 403) navigate("/403", { replace: true });
      else setError(billingErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  };
  const schoolOptions = useMemo(
    () =>
      schools.map((school) => ({
        value: String(school.id),
        label: school.name || school.title || `مجموعه ${school.id}`,
      })),
    [schools],
  );
  const school =
    schoolOptions.find((option) => option.value === schoolId) ||
    (chosen?.value === schoolId ? chosen : null) ||
    (schoolId ? { value: schoolId, label: `مجموعه ${schoolId}` } : null);
  const statusCell = (item) => {
    const status = callAccessStatus(item);
    return (
      <>
        <Badge color={status.color}>{status.label}</Badge>
        {item.activeOverride?.expiresAt && (
          <small className="d-block mt-1">
            زمان باقی‌مانده: {countdownText(item.activeOverride.expiresAt, now)}
          </small>
        )}
      </>
    );
  };
  return (
    <div className="page-content" dir="rtl">
      <div className="container-fluid">
        <Breadcrumbs title="مالی و اشتراک" breadcrumbItem="مدیریت محدودیت تماس مالی" />
        <BillingAccessTabs schoolId={schoolId} />
        <Alert color="info">
          اعطای مهلت، فاکتور را پرداخت‌شده نمی‌کند و تاریخ سررسید اصلی را تغییر نمی‌دهد؛ فقط اجازه تماس
          زمان‌دار صادر می‌کند. وضعیت نهایی تماس را سامانه تعیین می‌کند.
        </Alert>
        <Card className="mb-4">
          <CardBody>
            <Row className="g-3 align-items-end">
              <Col lg={6}>
                <Label htmlFor="call-access-school">مجموعه</Label>
                <Select
                  inputId="call-access-school"
                  isRtl
                  isSearchable
                  isClearable
                  isLoading={schoolsLoading}
                  options={schoolOptions}
                  value={school}
                  onInputChange={(value, action) => {
                    if (action.action !== "input-change") return value;
                    clearTimeout(schoolTimer.current);
                    schoolTimer.current = setTimeout(() => loadSchools(value.trim()), 350);
                    return value;
                  }}
                  onChange={(option) => {
                    setChosen(option);
                    updateQuery({ schoolId: option?.value || "", page: 1 });
                  }}
                  placeholder="جست‌وجو و انتخاب مجموعه"
                />
              </Col>
              <Col lg={2}>
                <Label>تعداد در صفحه</Label>
                <Select
                  isRtl
                  isSearchable
                  options={[20, 50, 100].map((value) => ({ value, label: String(value) }))}
                  value={{ value: limit, label: String(limit) }}
                  onChange={(option) => updateQuery({ limit: option.value, page: 1 })}
                />
              </Col>
              <Col lg={4} className="text-muted">
                تعداد: {Number(result.pagination.total).toLocaleString("fa-IR")}
              </Col>
            </Row>
          </CardBody>
        </Card>
        {hasPermission("billing.auto-invoices.manage") && (
          <FormGracePanel
            schoolId={Number(schoolId)}
            schoolName={school?.label}
            canList={hasPermission("billing.invoices.index")}
            canPreview={hasPermission("billing.invoices.create")}
          />
        )}
        {error && (
          <Alert color="danger">
            {error}{" "}
            <Button size="sm" color="link" onClick={load}>
              تلاش مجدد
            </Button>
          </Alert>
        )}
        <Card>
          <CardHeader>
            <strong>مجموعه‌های دارای وضعیت محدودیت تماس مالی</strong>
          </CardHeader>
          <CardBody className="p-0">
            {loading ? (
              <div className="text-center py-5">
                <Spinner />
              </div>
            ) : !result.items.length ? (
              <div className="text-center text-muted py-5">سابقه محدودیت تماس پیدا نشد.</div>
            ) : (
              <div className="table-responsive">
                <Table hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>مجموعه</th>
                      <th>علت محدودیت</th>
                      <th>فاکتور</th>
                      <th>زمان اعمال</th>
                      <th>وضعیت مؤثر تماس</th>
                      <th>مهلت فعال</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.map((item) => (
                      <tr key={item.schoolId}>
                        <td>{item.schoolName || `مجموعه ${item.schoolId}`}</td>
                        <td>{item.restrictionReason || "—"}</td>
                        <td>{item.invoiceId || "—"}</td>
                        <td>{formatCallAccessDate(item.restrictedAt)}</td>
                        <td>{statusCell(item)}</td>
                        <td>
                          {item.activeOverride ? (
                            <>
                              <div>
                                {CALL_ACCESS_TYPES.find((type) => type.value === item.activeOverride.type)
                                  ?.label || item.activeOverride.type}
                              </div>
                              <small>
                                {formatCallAccessDate(item.activeOverride.startsAt)} تا{" "}
                                {formatCallAccessDate(item.activeOverride.expiresAt)}
                              </small>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            {canManage && (
                              <Button
                                size="sm"
                                color="primary"
                                disabled={saving}
                                onClick={() => openGrant(item)}
                              >
                                اعطای مهلت
                              </Button>
                            )}
                            {canManage && item.activeOverride && (
                              <Button
                                size="sm"
                                color="danger"
                                outline
                                disabled={saving}
                                onClick={() => revoke(item, item.activeOverride)}
                              >
                                لغو مهلت
                              </Button>
                            )}
                            <Button size="sm" color="secondary" outline onClick={() => setHistory(item)}>
                              سوابق
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
            <div className="border-top p-3 d-flex justify-content-between">
              <Button disabled={page <= 1 || loading} onClick={() => updateQuery({ page: page - 1 })}>
                قبلی
              </Button>
              <span>
                صفحه {page.toLocaleString("fa-IR")} از{" "}
                {Number(result.pagination.lastPage || 1).toLocaleString("fa-IR")}
              </span>
              <Button
                disabled={page >= result.pagination.lastPage || loading}
                onClick={() => updateQuery({ page: page + 1 })}
              >
                بعدی
              </Button>
            </div>
          </CardBody>
        </Card>
        <Modal isOpen={canManage && Boolean(selected)} toggle={() => !saving && setSelected(null)} centered>
          <ModalHeader toggle={() => !saving && setSelected(null)}>
            اعطای مهلت تماس — {selected?.schoolName}
          </ModalHeader>
          <ModalBody>
            {fieldErrors.form && <Alert color="danger">{fieldErrors.form}</Alert>}
            <FormGroup>
              <Label>شناسه فاکتور (اختیاری)</Label>
              <Input
                type="number"
                min="1"
                value={form.invoiceId}
                invalid={Boolean(fieldErrors.invoiceId)}
                onChange={(event) => setForm((current) => ({ ...current, invoiceId: event.target.value }))}
              />
              <FormFeedback>{fieldErrors.invoiceId}</FormFeedback>
            </FormGroup>
            <FormGroup>
              <Label>نوع دسترسی</Label>
              <Select
                isRtl
                isSearchable
                options={CALL_ACCESS_TYPES}
                value={CALL_ACCESS_TYPES.find((item) => item.value === form.type)}
                onChange={(option) => setForm((current) => ({ ...current, type: option.value }))}
              />
            </FormGroup>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>شروع (اختیاری)</Label>
                  <DatePicker
                    calendar={persian}
                    locale={persianFa}
                    format="YYYY/MM/DD HH:mm"
                    plugins={[<TimePicker key="start-time" position="bottom" hideSeconds />]}
                    value={form.startsAt}
                    onChange={(value) => setForm((current) => ({ ...current, startsAt: value }))}
                    inputClass={`form-control ${fieldErrors.startsAt ? "is-invalid" : ""}`}
                    portal
                    portalTarget={typeof document !== "undefined" ? document.body : undefined}
                    fixRelativePosition
                    zIndex={11000}
                  />
                  {fieldErrors.startsAt && <div className="text-danger small">{fieldErrors.startsAt}</div>}
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>
                    پایان مهلت <span className="text-danger">*</span>
                  </Label>
                  <DatePicker
                    calendar={persian}
                    locale={persianFa}
                    format="YYYY/MM/DD HH:mm"
                    plugins={[<TimePicker key="end-time" position="bottom" hideSeconds />]}
                    value={form.expiresAt}
                    onChange={(value) => setForm((current) => ({ ...current, expiresAt: value }))}
                    inputClass={`form-control ${fieldErrors.expiresAt ? "is-invalid" : ""}`}
                    portal
                    portalTarget={typeof document !== "undefined" ? document.body : undefined}
                    fixRelativePosition
                    zIndex={11000}
                  />
                  {fieldErrors.expiresAt && <div className="text-danger small">{fieldErrors.expiresAt}</div>}
                </FormGroup>
              </Col>
            </Row>
            <FormGroup>
              <Label>
                دلیل <span className="text-danger">*</span>
              </Label>
              <Input
                type="textarea"
                rows={3}
                value={form.reason}
                invalid={Boolean(fieldErrors.reason)}
                onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))}
              />
              <FormFeedback>{fieldErrors.reason}</FormFeedback>
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Button disabled={saving} onClick={() => setSelected(null)}>
              انصراف
            </Button>
            <Button color="primary" disabled={saving} onClick={submit}>
              {saving ? "در حال ثبت…" : "اعطای مهلت"}
            </Button>
          </ModalFooter>
        </Modal>
        <Modal isOpen={Boolean(history)} toggle={() => setHistory(null)} size="lg" scrollable>
          <ModalHeader toggle={() => setHistory(null)}>سوابق مهلت‌های {history?.schoolName}</ModalHeader>
          <ModalBody>
            {!history?.overrideHistory?.length ? (
              <div className="text-muted text-center py-4">سابقه‌ای ثبت نشده است.</div>
            ) : (
              <Table responsive>
                <thead>
                  <tr>
                    <th>نوع</th>
                    <th>شروع</th>
                    <th>پایان</th>
                    <th>دلیل</th>
                    <th>وضعیت</th>
                  </tr>
                </thead>
                <tbody>
                  {history.overrideHistory.map((item, index) => {
                    const status = overrideStatus(item, now);
                    return (
                      <tr key={item.id || index}>
                        <td>
                          {CALL_ACCESS_TYPES.find((type) => type.value === item.type)?.label || item.type}
                        </td>
                        <td>{formatCallAccessDate(item.startsAt)}</td>
                        <td>{formatCallAccessDate(item.expiresAt)}</td>
                        <td>{item.reason || "—"}</td>
                        <td>
                          <Badge color={status.color}>{status.label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </ModalBody>
        </Modal>
      </div>
    </div>
  );
}
