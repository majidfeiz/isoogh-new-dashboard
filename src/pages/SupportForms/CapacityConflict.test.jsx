/* eslint-env jest */
import React from "react"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { conflictMessage } from "./CapacityConflict"

jest.mock("../../context/AuthContext", () => ({ useAuth: jest.fn() }))

test.each([true, false])("invoice link follows billing.invoices.show %s", allowed => {
  useAuth.mockReturnValue({ hasPermission: key => allowed && key === "billing.invoices.show" })
  const data = {
    code: "ADVISER_CAPACITY_INVOICE_REQUIRED", message: "نیاز به افزایش ظرفیت", caseId: 27,
    invoiceId: 123, invoiceStatus: "unpaid",
  }
  render(<MemoryRouter>{conflictMessage({response:{status:409,data}}, 150)}</MemoryRouter>)
  expect(screen.getByText(/نیاز به افزایش ظرفیت.*کد پیگیری 27/)).toBeInTheDocument()
  if (allowed) expect(screen.getByRole("link")).toHaveAttribute("href", "/billing/invoices/123?schoolId=150")
  else expect(screen.queryByRole("link")).toBeNull()
})
