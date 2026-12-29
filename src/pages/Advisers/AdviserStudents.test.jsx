import React from "react"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { apiGet, apiPost } from "../../helpers/httpClient.jsx"
import { getAllParentTagValues, getParentTags } from "../../services/parentTagService.jsx"
import { getBillingInvoice } from "../../services/billingService.jsx"
import AdviserStudents from "./AdviserStudents.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ user: { id: 1 }, hasPermission: mockPermission }) }))
jest.mock("../../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPost: jest.fn() }))
jest.mock("../../services/parentTagService.jsx", () => ({ getAllParentTagValues: jest.fn(), getParentTags: jest.fn() }))
jest.mock("../../services/billingService.jsx", () => ({ getBillingInvoice: jest.fn() }))
jest.mock("../../components/Common/Breadcrumb", () => () => null)
jest.mock("../../components/Common/DeleteModal.jsx", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)
jest.mock("../../components/Common/TableContainer", () => () => null)

const mockPermission = jest.fn()
const endpoint = "http://127.0.0.1:8040/advisers/22/students/by-tag"
beforeEach(() => {
  jest.clearAllMocks()
  mockPermission.mockReturnValue(true)
  apiGet.mockResolvedValue({ data: { data: { items: [] } } })
  apiPost.mockResolvedValue({ data: { data: { added: 1 } } })
  getParentTags.mockResolvedValue({ items: [{ id: 3710, name: "سرتگ نمونه" }] })
  getAllParentTagValues.mockResolvedValue([{ id: 4542, value: "زیرتگ نمونه" }])
})

async function openTags(schoolId) {
  render(<MemoryRouter initialEntries={[{ pathname: "/advisers/22/students", state: { schoolId } }]}>
    <Routes><Route path="/advisers/:adviserId/students" element={<AdviserStudents />} /></Routes>
  </MemoryRouter>)
  fireEvent.click(screen.getByText("افزودن بر اساس تگ"))
  const modal = within(await screen.findByRole("dialog"))
  await waitFor(() => expect(modal.getAllByRole("combobox")[0]).toBeEnabled())
  return modal
}

async function submitTags(schoolId, includeChild) {
  const modal = await openTags(schoolId)
  const parent = modal.getByRole("combobox")
  fireEvent.keyDown(parent, { key: "ArrowDown" })
  fireEvent.click(await screen.findByText("سرتگ نمونه"))
  await waitFor(() => expect(modal.getAllByRole("combobox")).toHaveLength(2))
  const child = modal.getAllByRole("combobox")[1]
  if (includeChild) {
    fireEvent.keyDown(child, { key: "ArrowDown" })
    fireEvent.click(await screen.findByText("زیرتگ نمونه"))
  }
  fireEvent.click(modal.getByRole("button", { name: "افزودن" }))
}

test.each([
  [0, false], [0, true], ["0", false], ["0", true], [146, false], [146, true],
])("school %s sends only selected tag fields (child %s), including after payment", async (schoolId, includeChild) => {
  const body = includeChild ? { tagId: 3710, subTagId: 4542 } : { tagId: 3710 }
  apiPost.mockRejectedValueOnce({ response: { status: 409, data: { code: "ADVISER_CAPACITY_INVOICE_REQUIRED", invoiceId: 83 } } })
  getBillingInvoice.mockResolvedValue({ status: "paid" })
  await submitTags(schoolId, includeChild)
  expect(getParentTags).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolId || "" }))
  expect(apiPost).toHaveBeenCalledTimes(1)
  expect(apiPost.mock.calls[0][0]).toBe(endpoint)
  expect(apiPost.mock.calls[0][1]).toStrictEqual(body)
  fireEvent.click(await screen.findByText("به‌روزرسانی وضعیت"))
  const retry = screen.getByText("تلاش مجدد اتصال")
  await waitFor(() => expect(retry).toBeEnabled())
  fireEvent.click(retry)
  await screen.findByText(/اتصال دانش‌آموز پس از پرداخت با موفقیت/)
  expect(apiPost).toHaveBeenCalledTimes(2)
  expect(apiPost.mock.calls[1][0]).toBe(endpoint)
  expect(apiPost.mock.calls[1][1]).toStrictEqual(body)
  expect(apiGet).toHaveBeenCalledTimes(2)
})

test("missing parent shows the existing warning without a POST", async () => {
  const modal = await openTags(146)
  fireEvent.click(modal.getByRole("button", { name: "افزودن" }))
  expect(modal.getByText("یک سرتگ انتخاب کنید.")).toBeInTheDocument()
  expect(apiPost).not.toHaveBeenCalled()
})

it("removes assignment controls and closes the tag dialog on permission loss", async () => {
  const page = () => <MemoryRouter initialEntries={["/advisers/22/students"]}>
    <Routes><Route path="/advisers/:adviserId/students" element={<AdviserStudents />} /></Routes>
  </MemoryRouter>
  const view = render(page())
  fireEvent.click(screen.getByText("افزودن بر اساس تگ"))
  expect(await screen.findByRole("dialog")).toBeInTheDocument()
  mockPermission.mockImplementation(permission => permission === "advisers.show")
  view.rerender(page())
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(screen.queryByText("افزودن بر اساس تگ")).toBeNull()
  expect(screen.queryByText("حذف همه دانش‌آموزان")).toBeNull()
  expect(apiPost).not.toHaveBeenCalled()
})
