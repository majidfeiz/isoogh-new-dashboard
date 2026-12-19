import React from "react"
import { MemoryRouter } from "react-router-dom"
import { render, screen } from "@testing-library/react"
import BillingInvoices from "./BillingInvoices.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getBillingInvoices } from "../../services/billingService.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
jest.mock("../../services/schoolService.jsx", () => ({ getSchools: async () => ({ items: [{ id: 146, name: "مدرسه" }] }) }))
jest.mock("../../services/billingService.jsx", () => ({ getBillingInvoices: jest.fn() }))
jest.mock("../../services/schoolSmsService.jsx", () => ({}))
jest.mock("../../components/Common/SchoolSelect.jsx", () => () => null)
jest.mock("../../components/Common/Breadcrumb", () => () => null)
jest.mock("./CustomInvoiceModal.jsx", () => () => null)
jest.mock("./InvoiceCreateModal.jsx", () => () => null)

test.each([["manager", true, 0], ["admin", false, 0], ["admin", true, 2], ["super_manager", true, 2]])("limits management for %s with permission %s", async (role, allowed, count) => {
  useAuth.mockReturnValue({ user: { roles: [role] }, hasPermission: (key) => allowed && key === "billing.auto-invoices.manage" })
  getBillingInvoices.mockResolvedValue({
    items: ["unpaid", "expired", "paid", "unpaid"].map((status, id) => ({
      status, id: id + 1, schoolId: 146, invoiceNumber: "INV" + id,
      ...(id === 3 && { deleted_at: "2027-05-01T22:00:00Z", deletion_reason: "تکراری", deleted_by_user_id: 17 }),
    })), pagination: { total: 4, lastPage: 1 },
  })
  render(<MemoryRouter><BillingInvoices /></MemoryRouter>)
  expect(await screen.findByText(/تکراری.*17/)).toBeInTheDocument()
  expect(screen.queryAllByText("حذف فاکتور")).toHaveLength(count)
  expect(screen.queryAllByText("مهلت تنظیم فرم مجموعه")).toHaveLength(count ? 1 : 0)
  expect(screen.getAllByText("انتخاب")).toHaveLength(1)
})
