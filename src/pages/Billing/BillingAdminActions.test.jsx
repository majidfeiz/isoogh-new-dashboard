/* eslint-env jest */
import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import BillingAdminActions from "./BillingAdminActions.jsx"
import { deleteBillingInvoice, grantFormGrace, listFormGrace, revokeFormGrace } from "../../services/billingService.jsx"

jest.mock("../../services/billingService.jsx", () => ({
  deleteBillingInvoice: jest.fn(), grantFormGrace: jest.fn(), listFormGrace: jest.fn(), revokeFormGrace: jest.fn(),
}))

const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
test("requires a trimmed deletion reason and refreshes the list", async () => {
  const refresh = jest.fn()
  render(<BillingAdminActions action={{ id: 8, schoolId: "5" }} close={jest.fn()} refresh={refresh} />)
  const submit = screen.getByText("تأیید حذف")
  change(/دلیل/, "    ")
  expect(submit.disabled).toBe(true)
  change(/دلیل/, "  ثبت تکراری  ")
  fireEvent.click(submit)
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
  expect(deleteBillingInvoice).toHaveBeenCalledWith(8, 5, "ثبت تکراری")
})

test("scopes revocation and grant to the selected school and Tehran time", async () => {
  listFormGrace.mockResolvedValue([{ id: 6, reason: "تعطیلی" }])
  render(<BillingAdminActions action={{ schoolId: 5, schoolName: "علامه حلی" }} close={jest.fn()} refresh={jest.fn()} />)
  fireEvent.click(await screen.findByText("لغو مهلت"))
  await waitFor(() => expect(revokeFormGrace).toHaveBeenCalledWith(6,5))
  await waitFor(() => expect(listFormGrace).toHaveBeenCalledTimes(2))
  change(/سال شمسی/, "1406")
  change(/ماه شمسی/, "2")
  expect(screen.getByText("مهلت تنظیم فرم مجموعه علامه حلی")).toBeInTheDocument()
  change(/پایان مهلت.*شمسی/, "1406/02/11 10:00")
  change(/دلیل/, "تعطیلی")
  fireEvent.click(screen.getByText("ثبت مهلت"))
  await waitFor(() => expect(listFormGrace).toHaveBeenCalledTimes(3))
  expect(grantFormGrace).toHaveBeenCalledWith({ schoolId: 5, jalaliYear: 1406, jalaliMonth: 2, expiresAt: "2027-05-01T10:00:00+03:30", reason:"تعطیلی" })
})

test("keeps the deletion dialog and reason on payment conflict", async () => {
  const close = jest.fn()
  deleteBillingInvoice.mockRejectedValueOnce({ response: { status: 409, data: { message: "تراکنش در جریان است" } } })
  render(<BillingAdminActions action={{ id: 89, number: "INV89", schoolId: 146 }} close={close} refresh={jest.fn()} />)
  change(/دلیل/, "صدور تکراری")
  fireEvent.click(screen.getByText("تأیید حذف"))
  expect(await screen.findByText("تراکنش در جریان است")).toBeInTheDocument()
  expect(screen.getByLabelText(/دلیل/)).toHaveValue("صدور تکراری")
  expect(close).not.toHaveBeenCalled()
})
