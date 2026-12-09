import { capacityInvoiceFromError } from "./capacityInvoice.js";

test("فاکتور ظرفیت را فقط از conflict معتبر استخراج می‌کند", () => {
  expect(capacityInvoiceFromError({ response: { status: 409, data: { code: "ADVISER_CAPACITY_INVOICE_REQUIRED", invoiceId: 41, invoiceStatus: "pending" } } })).toEqual({ invoiceId: 41, invoiceStatus: "pending" });
  expect(capacityInvoiceFromError({ response: { status: 403, data: { code: "ADVISER_CAPACITY_INVOICE_REQUIRED" } } })).toBeNull();
});
