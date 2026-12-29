import React from "react"
import { render, screen } from "@testing-library/react"
import UserForm from "./UserForm"
import { getUser } from "../../services/userService.jsx"

jest.mock("../../services/userService.jsx", () => ({ getUser: jest.fn() }))
jest.mock("../../services/schoolService.jsx", () => ({}))
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ user: { id: 8, roles: [{ name: "manager" }] }, hasAllPermissions: () => true }) }))
jest.mock("react-router-dom", () => ({ useParams: () => ({ id: "7" }), useNavigate: () => jest.fn() }))
jest.mock("../../components/Common/SchoolSelect.jsx", () => () => null)
jest.mock("../../components/Common/Breadcrumb", () => () => null)

test("shared account cannot be submitted by a partially scoped manager", async () => {
  getUser.mockResolvedValueOnce({ name: "Student", hasFullSchoolAccess: false })
  render(<UserForm />)
  expect(await screen.findByText(/مشترک است/)).toBeInTheDocument()
  expect(screen.queryByRole("button", { name: "ذخیره تغییرات" })).toBeNull()
})

test("failed account lookup leaves no blank edit form", async () => {
  getUser.mockRejectedValueOnce({ response: { status: 404, data: { message: "یافت نشد" } } })
  render(<UserForm />)
  expect(await screen.findByRole("button", { name: "بازگشت" })).toBeInTheDocument()
  expect(screen.queryByRole("textbox")).toBeNull()
})

test("manager can edit a fully scoped account", async () => {
  getUser.mockResolvedValueOnce({ name: "Student", accountType: "student", hasFullSchoolAccess: true })
  render(<UserForm />)
  expect(await screen.findByDisplayValue("Student")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "ذخیره تغییرات" })).toBeEnabled()
})
