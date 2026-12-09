import React from "react";
import { Alert, Badge, Button, Spinner } from "reactstrap";
import { Link } from "react-router-dom";
import { STATUS_LABELS } from "../Billing/billingUtils.js";

export default function CapacityInvoiceAlert({ invoice, schoolId, refreshing, retrying, onRefresh, onRetry }) {
  if (!invoice) return null;
  const paid = invoice.invoiceStatus === "paid";
  const colors = { paid: "success", failed: "danger", expired: "danger", pending: "info", unpaid: "warning" };
  return <Alert color={paid ? "success" : "warning"} aria-live="polite">
    <h5>اتصال به‌دلیل نیاز به افزایش ظرفیت انجام نشد</h5>
    <p>فاکتور برای مدیر اصلی مجموعه صادر شده است. پس از پرداخت، اتصال را دوباره انجام دهید.</p>
    <div className="d-flex flex-wrap gap-2 align-items-center">
      <span>شماره فاکتور: <strong>{invoice.invoiceId}</strong></span>
      <Badge color={colors[invoice.invoiceStatus] || "secondary"}>{STATUS_LABELS[invoice.invoiceStatus] || invoice.invoiceStatus}</Badge>
      <Button tag={Link} to={`/billing/invoices/${invoice.invoiceId}?schoolId=${schoolId}`} size="sm" outline>جزئیات فاکتور</Button>
      <Button size="sm" onClick={onRefresh} disabled={refreshing}>{refreshing && <Spinner size="sm" className="ms-1"/>}به‌روزرسانی وضعیت</Button>
      <Button size="sm" color="success" onClick={onRetry} disabled={!paid || retrying}>{retrying && <Spinner size="sm" className="ms-1"/>}تلاش مجدد اتصال</Button>
    </div>
  </Alert>;
}
