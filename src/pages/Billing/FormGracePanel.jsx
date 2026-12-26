import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Button, Card, CardBody, CardHeader, Col, Input, Label, Row, Table } from "reactstrap";
import DatePicker from "react-multi-date-picker";
import TimePicker from "react-multi-date-picker/plugins/time_picker";
import persian from "react-date-object/calendars/persian";
import persianFa from "react-date-object/locales/persian_fa";
import { toJalaali } from "jalaali-js";
import {
  getBillingInvoices,
  getBillingInvoicePreview,
  listFormGrace,
  grantFormGrace,
  revokeFormGrace,
} from "../../services/billingService.jsx";
import { billingErrorMessage, invalidateBillingContractViews, STATUS_LABELS } from "./billingUtils.js";
import { formatCallAccessDate } from "./billingCallAccessUtils.js";
import { toTehranOffsetIso } from "../CallReminders/callReminderUtils.js";

const months = "فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند".split(" ");
const periodLabel = ({ jy, jm }) => `${months[jm - 1]} ${jy}`;
function periodOf(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const { year, month, day } = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  return toJalaali(year, month, day);
}

function useResource(enabled, fetchData, revision = 0) {
  const navigate = useNavigate();
  const [state, setState] = useState({});
  useEffect(() => {
    setState({});
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetchData(signal)
      .then((data) => {
        if (!signal.aborted) setState({ data });
      })
      .catch((error) => {
        if (signal.aborted) return;
        if (error.response?.status === 403) navigate("/403", { replace: true });
        else setState({ error: billingErrorMessage(error) });
      });
    return () => controller.abort();
  }, [enabled, fetchData, navigate, revision]);
  return state;
}

function InvoicePeriods({ schoolId, onSelect, disabled }) {
  const [page, setPage] = useState(1);
  const { data, error } = useResource(
    true,
    useCallback((signal) => getBillingInvoices({ schoolId, page, limit: 20, signal }), [schoolId, page]),
  );
  if (error)
    return <Alert color="warning">دریافت فاکتورها ناموفق بود. ماه را دستی انتخاب کنید. {error}</Alert>;
  if (!data) return <p>در حال دریافت فاکتورها…</p>;
  return (
    <>
      <Table responsive hover className="align-middle">
        <thead>
          <tr>
            <th>شماره فاکتور</th>
            <th>وضعیت</th>
            <th>سررسید</th>
            <th>دوره قرارداد</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((invoice) => {
            const period = periodOf(invoice.auto_period_start ?? invoice.autoPeriodStart);
            return (
              <tr key={invoice.id}>
                <td>{invoice.invoiceNumber || invoice.id}</td>
                <td>{STATUS_LABELS[invoice.status] || invoice.status}</td>
                <td>{formatCallAccessDate(invoice.dueAt)}</td>
                <td>
                  {period ? (
                    <Button
                      type="button"
                      size="sm"
                      color="primary"
                      outline
                      disabled={disabled}
                      onClick={() => onSelect(period)}
                    >
                      انتخاب {periodLabel(period)}
                    </Button>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {!data.items.length && <p>فاکتوری یافت نشد.</p>}
      {data.pagination.lastPage > 1 && (
        <div className="d-flex gap-2 align-items-center mb-3">
          <Button size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
            فاکتورهای قبلی
          </Button>
          {page} از {data.pagination.lastPage}
          <Button size="sm" disabled={page >= data.pagination.lastPage} onClick={() => setPage(page + 1)}>
            فاکتورهای بعدی
          </Button>
        </div>
      )}
    </>
  );
}

function GraceEditor({ schoolId, schoolName, canList, canPreview }) {
  const navigate = useNavigate();
  const [revision, refresh] = useState(0);
  const [{ jy, jm }, setPeriod] = useState(() => periodOf(new Date()));
  const [end, setEnd] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const validYear = Number.isInteger(jy) && jy >= 1300 && jy <= 1600;
  const grace = useResource(
    true,
    useCallback((signal) => listFormGrace(schoolId, signal), [schoolId]),
    revision,
  );
  const preview = useResource(
    canPreview && validYear,
    useCallback(
      (signal) =>
        getBillingInvoicePreview({ schoolId, jalaliYear: jy, jalaliMonth: jm, durationMonths: 1, signal }),
      [schoolId, jy, jm],
    ),
    revision,
  );
  async function change(row) {
    if (busy) return;
    const expiresAt = toTehranOffsetIso(end, true);
    const period = row ? periodOf(row.period_start) : { jy, jm };
    if (!row) {
      if (!validYear) return setError("سال شمسی باید بین ۱۳۰۰ و ۱۶۰۰ باشد.");
      if (!(Date.parse(expiresAt) > Date.now())) return setError("پایان مهلت باید در آینده باشد.");
      if (reason.trim().length < 3 || reason.trim().length > 500)
        return setError("دلیل باید بین ۳ تا ۵۰۰ کاراکتر باشد.");
    }
    if (
      !window.confirm(
        `${row ? "لغو" : "اعطای"} مهلت فرم برای ${schoolName} (شناسه ${schoolId})، ${periodLabel(period)} تا ${formatCallAccessDate(row ? row.expires_at : expiresAt)} را تأیید می‌کنید؟`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      if (row) await revokeFormGrace(row.id, schoolId);
      else {
        await grantFormGrace({ schoolId, jalaliYear: jy, jalaliMonth: jm, expiresAt, reason: reason.trim() });
        setEnd(null);
        setReason("");
      }
      setPeriod(period);
      invalidateBillingContractViews(schoolId);
      refresh((n) => n + 1);
    } catch (e) {
      if (e.response?.status === 403) navigate("/403", { replace: true });
      else setError(billingErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        مهلت فرم، وضعیت پرداخت، سررسید و دسترسی تماس را تغییر نمی‌دهد. برای رفع محدودیت تماس از جدول پایین
        استفاده کنید.
      </p>
      {canList && <InvoicePeriods schoolId={schoolId} onSelect={setPeriod} disabled={busy} />}
      <Row className="g-3 align-items-end mb-3">
        <Col md={2}>
          <Label for="grace-year">سال شمسی</Label>
          <Input
            disabled={busy}
            id="grace-year"
            type="number"
            value={jy || ""}
            onChange={(e) => setPeriod({ jy: Number(e.target.value), jm })}
          />
        </Col>
        <Col md={2}>
          <Label for="grace-month">ماه قرارداد</Label>
          <Input
            disabled={busy}
            id="grace-month"
            type="select"
            value={jm}
            onChange={(e) => setPeriod({ jy, jm: Number(e.target.value) })}
          >
            {months.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </Input>
        </Col>
        <Col md={3}>
          <Label className="d-block">پایان مهلت (تهران)</Label>
          <DatePicker
            disabled={busy}
            calendar={persian}
            locale={persianFa}
            format="YYYY/MM/DD HH:mm:ss"
            plugins={[<TimePicker key="time" position="bottom" />]}
            value={end}
            onChange={(v) => setEnd(v)}
            inputClass="form-control"
            containerStyle={{ width: "100%" }}
            portal
          />
        </Col>
        <Col md={3}>
          <Label for="grace-reason">دلیل مهلت فرم</Label>
          <Input
            disabled={busy}
            id="grace-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Col>
        <Col md={2}>
          <Button color="primary" disabled={busy} onClick={() => change()}>
            اعطای مهلت فرم
          </Button>
        </Col>
      </Row>
      {error && <Alert color="danger">{error}</Alert>}
      <Alert color="info">
        {!canPreview
          ? "مجوز مشاهده پیش‌نمایش ظرفیت را ندارید."
          : !validYear
            ? "سال معتبر وارد کنید."
            : preview.error ||
              (preview.data ? (
                <>
                  ظرفیت قابل استفاده {periodLabel({ jy, jm })} {preview.data.effectiveAdviserCount ?? "—"}{" "}
                  مشاور · مصرف‌شده {preview.data.usedContractSeats ?? "—"} · آزاد{" "}
                  {preview.data.remainingContractSeats ?? "—"}
                </>
              ) : (
                "در حال دریافت ظرفیت…"
              ))}
        <small className="d-block">
          قرارداد خودکار پرداخت‌نشده تا پایان روز سررسید به وقت تهران ظرفیت دارد.
        </small>
      </Alert>
      <strong>مهلت‌های فعال فرم</strong>
      {grace.error ? (
        <Alert color="warning">{grace.error}</Alert>
      ) : !grace.data ? (
        <p>در حال دریافت مهلت‌ها…</p>
      ) : !grace.data.length ? (
        <p>مهلت فعالی وجود ندارد.</p>
      ) : (
        grace.data.map((row) => (
          <div key={row.id} className="d-flex gap-3 flex-wrap align-items-center border-top py-2">
            <span>
              {periodLabel(periodOf(row.period_start))} تا {formatCallAccessDate(row.expires_at)}
            </span>
            <span>{row.reason}</span>
            <Button size="sm" outline color="danger" disabled={busy} onClick={() => change(row)}>
              لغو مهلت فرم
            </Button>
          </div>
        ))
      )}
    </>
  );
}

export default function FormGracePanel(props) {
  return (
    <Card className="mb-4">
      <CardHeader>
        <strong>ظرفیت و مهلت فرم تماس</strong>
      </CardHeader>
      <CardBody>
        {props.schoolId ? (
          <GraceEditor key={props.schoolId} {...props} />
        ) : (
          "برای بررسی ظرفیت و ثبت مهلت فرم، مجموعه را انتخاب کنید."
        )}
      </CardBody>
    </Card>
  );
}
