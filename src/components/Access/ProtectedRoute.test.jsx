import React from "react"
import { render, screen } from "@testing-library/react"
import { MemoryRouter, Routes, Route } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import ProtectedRoute from "./ProtectedRoute"

jest.mock("../../context/AuthContext", () => ({ useAuth: jest.fn() }))

test.each([
  [" Admin ", ["authorization.manage"], "authorization.manage", null, true],
  ["manager", ["roles.index"], "authorization.manage", null, false],
  ["manager", ["advisers.show"], "advisers.show", ["admin", "manager"], true],
  ["support", ["advisers.show"], "advisers.show", ["admin", "manager"], false],
  ["support", ["incoming-calls.availability.update"], "incoming-calls.availability.update", null, true],
  ["adviser", ["adviser-portal.call-logs.index"], "adviser-portal.call-logs.index", null, true],
  ["adviser", ["adviser-portal.schools.index"], "adviser-portal.call-logs.index", null, false],
])("%s direct navigation to %s", (role, permissions, permission, roles, allowed) => {
  useAuth.mockReturnValue({ user: { roles: [{ name: role }] }, hasPermission: key => permissions.includes(key) })
  render(<MemoryRouter><Routes>
    <Route path="/" element={<ProtectedRoute roles={roles} permission={permission}>allowed</ProtectedRoute>} />
    <Route path="/403" element={<div>denied</div>} />
  </Routes></MemoryRouter>)
  expect(screen.getByText(allowed ? "allowed" : "denied")).toBeInTheDocument()
})
