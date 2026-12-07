export const CAPACITY_INVOICE_REQUIRED = "ADVISER_CAPACITY_INVOICE_REQUIRED";

export function capacityInvoiceFromError(error) {
  if (error?.response?.status !== 409) return null;
  const body = error.response.data?.data ?? error.response.data ?? {};
  if ((body.code ?? error.response.data?.code) !== CAPACITY_INVOICE_REQUIRED) return null;
  return {
    invoiceId: body.invoiceId ?? body.invoice_id,
    invoiceStatus: body.invoiceStatus ?? body.invoice_status ?? "unpaid",
  };
}
