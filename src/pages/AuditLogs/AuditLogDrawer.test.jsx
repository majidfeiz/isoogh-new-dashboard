/* eslint-env jest */
import React from "react"
import { render, screen } from "@testing-library/react"
import AuditLogDrawer from "./AuditLogDrawer"
test("shows tracking id without legacy payloads or error text", async () => {
  const item = { id: 1, request_id: "trace-1", status: "failed", path: "/files?token=private", changes: { answer: "private" }, metadata: { message: "private" }, request_data: { password: "private" } }
  render(<AuditLogDrawer item={item} onClose={jest.fn()} />)
  expect(await screen.findByText(/trace-1/)).toBeInTheDocument()
  expect(document.body.textContent).not.toContain("private")
})
