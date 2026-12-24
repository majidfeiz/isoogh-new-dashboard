import React from "react"
import { render, screen, fireEvent } from "@testing-library/react"
import { MemoryRouter, Routes, Route } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import ExternalAccess from "./ExternalAccess"

jest.mock("../../context/AuthContext", () => ({ useAuth: jest.fn() }))

function view(permission, grants, school = 12) {
  useAuth.mockReturnValue({
    user: { id: 8 }, selectedSchoolId: school, permissions: grants,
    hasPermission: key => grants.includes(key),
  })
  return <MemoryRouter><Routes>
    <Route path="/" element={<ExternalAccess permission={permission}><input aria-label="client" /></ExternalAccess>} />
    <Route path="/403" element={<div>denied</div>} />
  </Routes></MemoryRouter>
}

test.each(["index", "logs", "show"])("update alone does not grant %s", action => {
  render(view("external-api." + action, ["external-api.update"]))
  expect(screen.getByText("denied")).toBeTruthy()
  expect(screen.queryByLabelText("client")).toBeNull()
})

test("clears local form state when school or grants change", () => {
  const permission = "external-api.show"
  const { rerender } = render(view(permission, [permission]))
  const type = () => fireEvent.change(screen.getByLabelText("client"), { target: { value: "draft" } })
  type()
  rerender(view(permission, [permission], 13))
  expect(screen.getByLabelText("client").value).toBe("")
  type()
  rerender(view(permission, [permission, "external-api.update"], 13))
  expect(screen.getByLabelText("client").value).toBe("")
})
