/* eslint-env jest */
import React from "react"
import { render, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { useAuth } from "../../context/AuthContext.jsx"
import { getUsers } from "../../services/userService.jsx"
import { getRoles } from "../../services/roleService.jsx"
import Users from "./Users"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
jest.mock("../../services/userService.jsx", () => ({ getUsers: jest.fn() }))
jest.mock("../../services/roleService.jsx", () => ({ getRoles: jest.fn() }))
jest.mock("../../components/Common/TableContainer", () => () => null)
jest.mock("../../components/Common/Breadcrumb", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)
jest.mock("../../components/Common/SchoolSelect.jsx", () => () => null)
jest.mock("../../components/Common/SwitchUserButton.jsx", () => () => null)
jest.mock("./UserRoleImportModal.jsx", () => () => null)
jest.mock("../../helpers/panelRequest", () => ({}))
jest.mock("../../helpers/apiRoutes.jsx", () => ({}))

test.each(["admin", "manager"])("opens the users list for %s", async role => {
  jest.clearAllMocks()
  useAuth.mockReturnValue({
    user: { id: 1, roles: [{ name: role }] },
    hasPermission: key => key === "users.index" || role === "admin",
  })
  getUsers.mockResolvedValue({ items: [] })
  getRoles.mockResolvedValue({ items: [] })
  render(<MemoryRouter initialEntries={["/users"]}><Users /></MemoryRouter>)
  await waitFor(() => expect(getUsers).toHaveBeenCalledWith(expect.objectContaining({ page: 1, archiveStatus: "active" })))
  expect(getRoles).toHaveBeenCalledTimes(role === "admin" ? 1 : 0)
})
