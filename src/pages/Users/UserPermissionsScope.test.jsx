import React from "react"
import { render, screen } from "@testing-library/react"
import { MemoryRouter, Routes, Route } from "react-router-dom"
import { useAuth } from "../../context/AuthContext.jsx"
import { getUser } from "../../services/userService.jsx"
import { getRoles } from "../../services/roleService.jsx"
import { getPermissions } from "../../services/permissionService.jsx"
import UserPermissions from "./UserPermissions"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
jest.mock("../../services/userService.jsx", () => ({ getUser: jest.fn() }))
jest.mock("../../services/roleService.jsx", () => ({ getRoles: jest.fn() }))
jest.mock("../../services/permissionService.jsx", () => ({ getPermissions: jest.fn() }))
jest.mock("../../components/Common/TableContainer", () => () => null)
jest.mock("../../components/Common/Breadcrumb", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)

function openPage(role, permissions) {
  useAuth.mockReturnValue({ user: { id: 8, roles: [role] }, hasPermission: key => permissions.includes(key) })
  render(<MemoryRouter initialEntries={["/users/1/permissions"]}><Routes>
    <Route path="/users/:id/permissions" element={<UserPermissions />} />
    <Route path="/403" element={<div>غیرمجاز</div>} />
  </Routes></MemoryRouter>)
}

beforeEach(() => {
  jest.clearAllMocks()
  getUser.mockResolvedValue({ id: 1, name: "Student", roles: [], permissions: [] })
  getRoles.mockResolvedValue({ items: [] })
  getPermissions.mockResolvedValue({ items: [] })
})

test.each([["manager", ["users.show", "authorization.manage"]], ["admin", ["users.show"]], ["admin", ["authorization.manage"]]])("denies incomplete access before requests: %s %j", (role, permissions) => {
  openPage(role, permissions)
  expect(screen.getByText("غیرمجاز")).toBeInTheDocument()
  expect(getUser).not.toHaveBeenCalled()
  expect(getRoles).not.toHaveBeenCalled()
  expect(getPermissions).not.toHaveBeenCalled()
})

test("failed role lookup blocks saving", async () => {
  getRoles.mockRejectedValueOnce(new Error())
  openPage("admin", ["users.show", "authorization.manage"])
  expect(await screen.findByText(/نقش‌ها دریافت نشدند/)).toBeInTheDocument()
  expect(screen.getByText("ذخیره تغییرات")).toBeDisabled()
})

test("admin can save after loading all inputs", async () => {
  openPage("admin", ["users.show", "authorization.manage"])
  await screen.findByText(/Student/)
  expect(screen.getByText("ذخیره تغییرات")).toBeEnabled()
})
