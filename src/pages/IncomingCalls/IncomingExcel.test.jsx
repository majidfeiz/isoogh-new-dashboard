import React from "react"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter, Routes, Route } from "react-router-dom"
import { useAuth } from "../../context/AuthContext.jsx"
import { apiGet, apiPatch, apiPost } from "../../helpers/httpClient.jsx"
import IncomingExcelButton from "../../components/IncomingCalls/IncomingExcelButton.jsx"
import IncomingStudentProfile from "./IncomingStudentProfile.jsx"
import IncomingStudents from "./IncomingStudents.jsx"
import IncomingSupporters from "./IncomingSupporters.jsx"
import MyIncomingSubmissions from "./MyIncomingSubmissions.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
jest.mock("../../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPatch: jest.fn(), apiPost: jest.fn() }))
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)
jest.mock("../../components/Common/SchoolSelect.jsx", () => {
  const Picker = ({ onChange }) => <button onClick={() => onChange({ target: { value: "146" } })}>انتخاب مدرسه</button>
  Picker.propTypes = { onChange: require("prop-types").func }
  return Picker
})

const sessionId = "550e8400-e29b-41d4-a716-446655440000"
const button = () => screen.getByRole("button", { name: "خروجی اکسل" })
const downloads = () => apiGet.mock.calls.filter(([url]) => url.endsWith("/export/xlsx"))
const response = { data: new Blob(["headers"], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) }
const grant = (roles, allowed = () => true) => useAuth.mockReturnValue({
  user: { id: 8, roles, schoolId: 99 }, hasPermission: allowed, setSelectedSchoolId: jest.fn(),
})
const download = jest.fn()
const originalCreate = URL.createObjectURL
const originalRevoke = URL.revokeObjectURL
beforeEach(() => {
  jest.clearAllMocks()
  grant(["admin"])
  URL.createObjectURL = jest.fn(() => "blob:test")
  URL.revokeObjectURL = jest.fn()
  jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(download)
  apiGet.mockImplementation(async url => {
    if (url.endsWith("/export/xlsx")) return response
    if (url.endsWith("/profile")) return { data: { data: { student: { id: 27, user: { id: 90 } }, incomingCalls: [] } } }
    if (url.endsWith(sessionId)) return { data: { data: [{ question: { id: 1, title: "متن", type: 0 }, answer: "پیشین" }] } }
    const items = url.endsWith("/support-form-submissions")
      ? [{ schoolId: 146, incomingCallId: 71, answerSessionId: sessionId, canEdit: true }] : []
    return { data: { data: { items, meta: { page: 1, limit: 15, total: items.length } } } }
  })
})
afterEach(() => {
  jest.restoreAllMocks()
  URL.createObjectURL = originalCreate
  URL.revokeObjectURL = originalRevoke
})

test.each([
  ["submissions", "incoming-calls.result.update"], ["submission", "incoming-calls.result.update"],
  ["students", "students.index"], ["supporters", "incoming-calls.supporters.index"],
  ["timeline", "incoming-calls.timeline.show"], ["forms", "incoming-calls.timeline.show"],
])("%s requires both permissions", (report, permission) => {
  const view = <IncomingExcelButton report={report} filters={{ schoolId: 146 }} />
  grant(["supporter"], key => key === permission)
  const { rerender } = render(view)
  expect(screen.queryByText("خروجی اکسل")).toBeNull()
  grant(["supporter"], key => key === "incoming-calls.export")
  rerender(React.cloneElement(view))
  expect(screen.queryByText("خروجی اکسل")).toBeNull()
})

test("admin list uses applied filters, read-only modal uses the school from the row", async () => {
  render(<MemoryRouter initialEntries={["/?page=2&supporterName=رضا&formId=6"]}><MyIncomingSubmissions /></MemoryRouter>)
  const open = await screen.findByText("مشاهده")
  fireEvent.click(button())
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1))
  expect(downloads()[0][1].params).toStrictEqual({ supporterName: "رضا", formId: 6 })
  fireEvent.click(open)
  expect(await screen.findByLabelText("متن")).toHaveAttribute("readonly")
  fireEvent.click(within(screen.getByRole("dialog")).getByText("خروجی اکسل"))
  await waitFor(() => expect(download).toHaveBeenCalledTimes(2))
  expect(downloads()[1][0]).toContain(`/${sessionId}/export/xlsx`)
  expect(downloads()[1][1].params).toStrictEqual({ schoolId: 146 })
  expect(apiPatch).not.toHaveBeenCalled()
})

test("supporter sees the saved version notice and never saves edits on export", async () => {
  grant(["supporter"])
  render(<MemoryRouter initialEntries={["/?schoolId=146"]}><MyIncomingSubmissions /></MemoryRouter>)
  fireEvent.click(await screen.findByText("مشاهده و ویرایش"))
  fireEvent.change(await screen.findByLabelText("متن"), { target: { value: "جدید" } })
  expect(screen.getByText(/آخرین نسخه ذخیره‌شده/)).toBeInTheDocument()
  fireEvent.click(within(screen.getByRole("dialog")).getByText("خروجی اکسل"))
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1))
  expect(apiPatch).not.toHaveBeenCalled()
  expect(apiPost).not.toHaveBeenCalled()
  expect(screen.getByLabelText("متن")).toHaveValue("جدید")
})

test("student export uses applied search and ignores a pending draft", async () => {
  render(<MemoryRouter><IncomingStudents /></MemoryRouter>)
  expect(button()).toBeDisabled()
  fireEvent.click(screen.getByText("انتخاب مدرسه"))
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "0912" } })
  fireEvent.click(screen.getByRole("button", { name: "جستجو" }))
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "draft" } })
  fireEvent.click(button())
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1))
  expect(downloads()[0][1].params).toStrictEqual({ schoolId: 146, search: "0912" })
})

test("supporter export suppresses repeat clicks, reads JSON Blob errors and releases loading", async () => {
  render(<MemoryRouter><IncomingSupporters /></MemoryRouter>)
  fireEvent.click(screen.getByText("انتخاب مدرسه"))
  await screen.findByText("پشتیبانی برای این مجموعه ثبت نشده است.")
  let reject
  apiGet.mockImplementationOnce(() => new Promise((resolve, fail) => { reject = fail }))
  const exportButton = button()
  fireEvent.click(exportButton)
  expect(screen.getByText("در حال دریافت فایل…")).toBeDisabled()
  fireEvent.click(exportButton)
  expect(downloads()).toHaveLength(1)
  reject({ response: { status: 403, data: new Blob(['{"message":"محدوده مجموعه"}'], { type: "application/json" }) } })
  expect(await screen.findByText(/محدوده مجموعه/)).toBeInTheDocument()
  expect(download).not.toHaveBeenCalled()
  expect(button()).toBeEnabled()
})

test("switching profile tabs cancels stale downloads and uses the student route id", async () => {
  render(<MemoryRouter initialEntries={["/students/27?schoolId=146"]}><Routes>
    <Route path="/students/:id" element={<IncomingStudentProfile />} />
  </Routes></MemoryRouter>)
  await screen.findByText("خط زمانی")
  let finish
  apiGet.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  fireEvent.click(button())
  fireEvent.click(screen.getByText("فرم‌های تماس پشتیبان"))
  expect(downloads()[0][0]).toContain("/students/27/timeline/export/xlsx")
  expect(downloads()[0][1].signal.aborted).toBe(true)
  await act(async () => finish(response))
  expect(download).not.toHaveBeenCalled()
  fireEvent.click(button())
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1))
  expect(downloads()[1][0]).toContain("/students/27/supporter-forms/export/xlsx")
})

test.each([{ schoolId: 147, search: "اول" }, { schoolId: 146, search: "دوم" }])("changing scope ignores late responses %#", async filters => {
  const view = render(<IncomingExcelButton report="students" filters={{ schoolId: 146, search: "اول" }} />)
  let finish
  apiGet.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  fireEvent.click(button())
  view.rerender(<IncomingExcelButton report="students" filters={filters} />)
  expect(downloads()[0][1].signal.aborted).toBe(true)
  expect(button()).toBeEnabled()
  await act(async () => finish(response))
  expect(download).not.toHaveBeenCalled()
})

test.each(["manager", "supporter"])("%s cannot request an aggregate download", role => {
  grant([role])
  render(<IncomingExcelButton report="submissions" filters={{ allSchools: true }} />)
  expect(button()).toBeDisabled()
  fireEvent.click(button())
  expect(apiGet).not.toHaveBeenCalled()
})
