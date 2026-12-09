import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CapacityInvoiceAlert from "./CapacityInvoiceAlert.jsx";

test("وضعیت فاکتور refresh می‌شود و retry فقط پس از paid و تأیید کاربر فعال است", () => {
  const refresh = jest.fn(); const retry = jest.fn();
  const view = render(<MemoryRouter><CapacityInvoiceAlert invoice={{ invoiceId: 31, invoiceStatus: "pending" }} schoolId={94} onRefresh={refresh} onRetry={retry}/></MemoryRouter>);
  expect(screen.getByText("در انتظار پرداخت")).toBeInTheDocument();
  fireEvent.click(screen.getByText("به‌روزرسانی وضعیت")); expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.getByText("تلاش مجدد اتصال")).toBeDisabled();
  view.rerender(<MemoryRouter><CapacityInvoiceAlert invoice={{ invoiceId: 31, invoiceStatus: "paid" }} schoolId={94} onRefresh={refresh} onRetry={retry}/></MemoryRouter>);
  fireEvent.click(screen.getByText("تلاش مجدد اتصال")); expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("link", { name: "جزئیات فاکتور" })).toHaveAttribute("href", "/billing/invoices/31?schoolId=94");
});
