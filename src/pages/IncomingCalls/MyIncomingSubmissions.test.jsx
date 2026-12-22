/* eslint-env jest */
import React from "react"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import MyIncomingSubmissions from "./MyIncomingSubmissions.jsx"
import { getIncomingSupporters, getMyIncomingSubmissions, getMyIncomingSubmission, updateMyIncomingSubmission } from "../../services/incomingCallService.jsx"
let mockAccount = 7
let mockRoles = []
let mockSupporters = false
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ user: { id: mockAccount, roles: mockRoles }, hasPermission: key => key === "incoming-calls.result.update" || (mockSupporters && key === "incoming-calls.supporters.index") }) }))
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)
jest.mock("./IncomingCallsCommon.jsx", () => {
  const types = require("prop-types")
  const SchoolPicker = ({ onChange }) => <button onClick={() => onChange("147")}>تغییر مدرسه</button>
  SchoolPicker.propTypes = { onChange: types.func }
  const RequestState = ({ error }) => <div>{error}</div>
  RequestState.propTypes = { error: types.string }
  return { SchoolPicker, RequestState, formatDateTime: value => value }
})
jest.mock("../../services/incomingCallService.jsx", () => ({ getIncomingSupporters: jest.fn(), getMyIncomingSubmissions: jest.fn(), getMyIncomingSubmission: jest.fn(), updateMyIncomingSubmission: jest.fn(), incomingCallErrorMessage: () => "خطای ثبت" }))
beforeEach(() => {
  mockAccount = 7
  mockRoles = []
  mockSupporters = false
  getIncomingSupporters.mockResolvedValue({ items: [{ id: 12, user_id: 91, name: "رضا" }] })
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ schoolId: 146, canEdit: true, answerSessionId: 9, incomingCallId: 71, studentId: 12, supportFormId: 4, studentName: "علی رضایی", supportFormTitle: "پیگیری آموزشی", submittedAt: "today" }], pagination: { page: 1, limit: 20, total: 1 } })
  getMyIncomingSubmission.mockResolvedValue([{ questionId: 3, question: { id: 3, title: "موضوع", type: 0, required: false, options: [] }, answer: "قدیمی", answerIds: [] }])
  updateMyIncomingSubmission.mockResolvedValue({})
})
test("filters by call and saves changed answers then reloads detail and list", async () => {
  render(<MemoryRouter initialEntries={["/incoming-calls/my-submissions?schoolId=146&callId=71"]}><MyIncomingSubmissions /></MemoryRouter>)
  fireEvent.click(await screen.findByText("مشاهده و ویرایش"))
  fireEvent.change(await screen.findByLabelText("موضوع"), { target: { value: "جدید" } })
  fireEvent.click(screen.getByText("ذخیره تغییرات"))
  await waitFor(() => expect(updateMyIncomingSubmission).toHaveBeenCalledWith(9, "146", [{ questionId: 3, answer: "جدید", answerIds: [] }], expect.any(AbortSignal)))
  await waitFor(() => expect(getMyIncomingSubmission).toHaveBeenCalledTimes(2))
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenCalledTimes(2))
  expect(getMyIncomingSubmissions).toHaveBeenCalledWith(expect.objectContaining({ callId: "71", schoolId: "146" }))
  fireEvent.click(screen.getByText("بستن"))
  fireEvent.click(screen.getByText("تغییر مدرسه"))
  expect(screen.queryByText("مشاهده و ویرایش")).not.toBeInTheDocument()
})
test.each([403, 404])("shows access error without answers (%s)", async (status) => {
  getMyIncomingSubmission.mockRejectedValue({ response: { status } })
  render(<MemoryRouter initialEntries={["/?schoolId=146"]}><MyIncomingSubmissions /></MemoryRouter>)
  fireEvent.click(await screen.findByText("مشاهده و ویرایش"))
  expect(await screen.findByText(/پاسخ‌نامه در دسترس نیست/)).toBeInTheDocument()
  expect(screen.getByText("ذخیره تغییرات")).toBeDisabled()
})

test("renders names from list response and keeps answerSessionId for detail", async () => {
  render(<MemoryRouter initialEntries={["/?schoolId=146"]}><MyIncomingSubmissions /></MemoryRouter>)
  expect(await screen.findByText("علی رضایی")).toBeInTheDocument()
  expect(screen.getByText("پیگیری آموزشی")).toBeInTheDocument()
  expect(screen.getByRole("columnheader", { name: "نام دانش‌آموز" })).toBeInTheDocument()
  expect(screen.getByRole("columnheader", { name: "فرم تماس ورودی" })).toBeInTheDocument()
  expect(getMyIncomingSubmission).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText("مشاهده و ویرایش"))
  await waitFor(() => expect(getMyIncomingSubmission).toHaveBeenCalledWith(9, "146", expect.anything()))
})
test.each([null, "", "   "])("renders placeholders for missing names (%s)", async (value) => {
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ schoolId: 146, canEdit: true, answerSessionId: 9, incomingCallId: 71, studentId: 12, supportFormId: 4, studentName: value, supportFormTitle: value, submittedAt: "today" }], pagination: { page: 1, limit: 20, total: 1 } })
  render(<MemoryRouter initialEntries={["/?schoolId=146"]}><MyIncomingSubmissions /></MemoryRouter>)
  expect(await screen.findByText("فرم شماره ۴")).toBeInTheDocument()
  expect(screen.getAllByText("—")).toHaveLength(3)
})

test("opens the owned session from the report and edits preselected choices", async () => {
  getMyIncomingSubmission.mockResolvedValue([{ questionId: 6, question: { id: 6, title: "نتیجه", type: 1, multiChoice: false, required: true, options: [{ id: 1, label: "اول" }, { id: 2, label: "دوم" }] }, answer: "", answerIds: [1] }])
  render(<MemoryRouter initialEntries={["/?schoolId=146&callId=71&session=9"]}><MyIncomingSubmissions /></MemoryRouter>)
  const choices = await screen.findAllByRole("radio")
  expect(choices[0]).toHaveAttribute("aria-checked", "true")
  fireEvent.click(choices[1])
  fireEvent.click(screen.getByText("ذخیره تغییرات"))
  await waitFor(() => expect(updateMyIncomingSubmission).toHaveBeenCalledWith(9, "146", [{ questionId: 6, answer: "", answerIds: [2] }], expect.any(AbortSignal)))
})

const uuid = "550e8400-e29b-41d4-a716-446655440000"
test.each(["callId=72&session=9", "callId=71&session=" + uuid])("does not fetch an unmatched submission %s", async query => {
  render(<MemoryRouter initialEntries={["/?schoolId=146&" + query]}><MyIncomingSubmissions /></MemoryRouter>)
  await screen.findByText(/در فهرست شما یافت نشد/)
  expect(getMyIncomingSubmission).not.toHaveBeenCalled()
})

test("UUID opens once, saves complete changed values and preserves filters", async () => {
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ schoolId: 146, canEdit: true, answerSessionId: uuid, incomingCallId: 71 }], pagination: { page: 2, limit: 20, total: 21 } })
  const row = (id, title, type, answer, required = true) => ({ questionId: id, question: { id, title, type, required, options: [] }, answer, answerIds: [] })
  getMyIncomingSubmission.mockResolvedValue([
    row(3, "متن ثابت", 0, "قبلی"),
    row(5, "زمان", 4, "2026-12-18T12:00"),
    { questionId: 6, question: { id: 6, title: "انتخاب", type: 2, required: true, multiChoice: true, options: [{ id: 12, label: "اول" }, { id: 14, label: "دوم" }] }, answer: "", answerIds: [12] },
    row(8, "اختیاری", 0, "پاک شود", false),
  ])
  render(<MemoryRouter initialEntries={["/?schoolId=146&callId=71&formId=6&page=2&session=" + uuid]}><MyIncomingSubmissions /></MemoryRouter>)
  const date = await screen.findByLabelText(/زمان/)
  expect(date).toHaveValue("2026-12-18T12:00")
  expect(screen.getByText("ذخیره تغییرات")).toBeDisabled()
  fireEvent.change(date, { target: { value: "2026-12-19T13:15" } })
  const options = screen.getAllByRole("checkbox")
  expect(options[0]).toHaveAttribute("aria-checked", "true")
  fireEvent.keyDown(options[1], { key: " " })
  fireEvent.click(screen.getByText("پاک‌کردن پاسخ"))
  const save = screen.getByText("ذخیره تغییرات")
  fireEvent.click(save)
  fireEvent.click(save)
  await screen.findByText("تغییرات پاسخ‌نامه ذخیره شد")
  expect(updateMyIncomingSubmission).toHaveBeenCalledTimes(1)
  expect(updateMyIncomingSubmission).toHaveBeenCalledWith(uuid, "146", [
    { questionId: 5, answer: "2026-12-19T13:15", answerIds: [] },
    { questionId: 6, answer: "", answerIds: [12, 14] },
    { questionId: 8, answer: "", answerIds: [] },
  ], expect.any(AbortSignal))
  await waitFor(() => expect(getMyIncomingSubmission).toHaveBeenCalledTimes(2))
  fireEvent.click(screen.getByText("بستن"))
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenCalledTimes(2))
  expect(getMyIncomingSubmissions).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, callId: "71", formId: "6" }))
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(getMyIncomingSubmission).toHaveBeenCalledTimes(2)
})

test.each([400, undefined, 403, 404])("retains retryable edits and clears denied content %s", async status => {
  updateMyIncomingSubmission.mockRejectedValueOnce(status ? { response: { status } } : Error("offline"))
  render(<MemoryRouter initialEntries={["/?schoolId=146&callId=71&session=9"]}><MyIncomingSubmissions /></MemoryRouter>)
  fireEvent.change(await screen.findByLabelText("موضوع"), { target: { value: "جدید" } })
  fireEvent.click(screen.getByText("ذخیره تغییرات"))
  const denied = [403, 404].includes(status)
  await screen.findByText(denied ? /پاسخ‌نامه در دسترس نیست/ : "خطای ثبت")
  if (denied) {
    expect(screen.queryByLabelText("موضوع")).toBeNull()
    expect(screen.getByText("ذخیره تغییرات")).toBeDisabled()
  } else {
    expect(screen.getByLabelText("موضوع")).toHaveValue("جدید")
    expect(screen.getByText("ذخیره تغییرات")).toBeEnabled()
  }
})

test("account change cancels a pending save and removes the old session", async () => {
  updateMyIncomingSubmission.mockReturnValueOnce(new Promise(() => {}))
  const view = () => <MemoryRouter initialEntries={["/?schoolId=146&callId=71&session=9"]}><MyIncomingSubmissions /></MemoryRouter>
  const { rerender } = render(view())
  fireEvent.change(await screen.findByLabelText("موضوع"), { target: { value: "جدید" } })
  fireEvent.click(screen.getByText("ذخیره تغییرات"))
  const signal = updateMyIncomingSubmission.mock.calls[0][3]
  mockAccount = 8
  rerender(view())
  await waitFor(() => expect(signal.aborted).toBe(true))
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(screen.getByLabelText("شناسه تماس")).toHaveValue("")
  expect(getMyIncomingSubmissions).toHaveBeenCalledTimes(1)
})

const reportRow = { schoolId: 146, schoolName: "مجموعه نمونه", supporterName: "رضا احمدی", answerSessionId: uuid, incomingCallId: "71", canEdit: true }
const renderReport = (query = "") => render(<MemoryRouter initialEntries={["/incoming-calls/my-submissions?" + query]}><MyIncomingSubmissions /></MemoryRouter>)

test.each(["admin", "manager", "supporter"])("%s has no edit handlers outside editable supporter scope", async role => {
  mockRoles = [{ name: role }]
  mockSupporters = role === "admin"
  const row = { ...reportRow, canEdit: role === "supporter" ? undefined : true }
  getMyIncomingSubmissions.mockResolvedValue({ items: [row], pagination: { total: 1 } })
  getMyIncomingSubmission.mockResolvedValue([
    { questionId: 3, question: { id: 3, title: "موضوع", type: 0, options: [] }, answer: "متن ثبت‌شده", answerIds: [] },
    ...[1, 2].map(type => ({ questionId: type, question: { id: type, type, title: "گزینه", multiChoice: type === 2, options: [{ id: 11, label: "پاسخ اول" }, { id: 12, label: "پاسخ دوم" }] }, answer: "", answerIds: [11] })),
  ])
  renderReport(role === "admin" ? "" : "schoolId=146")
  await screen.findByText("رضا احمدی")
  expect(screen.getByText("مجموعه نمونه")).toBeInTheDocument()
  expect(getIncomingSupporters).not.toHaveBeenCalled()
  expect(getMyIncomingSubmission).not.toHaveBeenCalled()
  if (role === "admin") expect(getMyIncomingSubmissions.mock.calls[0][0]).not.toHaveProperty("schoolId")
  if (role === "supporter") expect(screen.queryByLabelText("نام پشتیبان")).toBeNull()
  fireEvent.click(screen.getByText("مشاهده"))
  expect(await screen.findByLabelText("موضوع")).toHaveAttribute("readonly")
  expect(getMyIncomingSubmission).toHaveBeenCalledWith(uuid, "146", expect.any(AbortSignal))
  for (const kind of ["radio", "checkbox"]) {
    const [first, second] = screen.getAllByRole(kind)
    fireEvent.click(second)
    fireEvent.keyDown(second, { key: " " })
    fireEvent.keyDown(second, { key: "Enter" })
    expect(first).toHaveAttribute("aria-checked", "true")
    expect(second).toHaveAttribute("aria-checked", "false")
  }
  expect(screen.queryByText("پاک‌کردن پاسخ")).toBeNull()
  expect(screen.queryByText("ذخیره تغییرات")).toBeNull()
  expect(updateMyIncomingSubmission).not.toHaveBeenCalled()
})

test("manager must select a school before loading", async () => {
  mockRoles = ["manager"]
  mockSupporters = true
  renderReport()
  expect(screen.getByText("مجموعه را انتخاب کنید.")).toBeInTheDocument()
  expect(getMyIncomingSubmissions).not.toHaveBeenCalled()
  expect(getIncomingSupporters).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText("تغییر مدرسه"))
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenCalledWith(expect.objectContaining({ schoolId: "147" })))
})

test("selects supporter id, resets pagination, clears school-specific fields and aborts old request", async () => {
  mockRoles = ["manager"]
  mockSupporters = true
  renderReport("schoolId=146&formId=6&callId=71&page=3&limit=10")
  await screen.findByRole("option", { name: "رضا" })
  expect(getIncomingSupporters).toHaveBeenCalledWith("146", expect.any(AbortSignal))
  fireEvent.change(screen.getByLabelText("پشتیبان"), { target: { value: "12" } })
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenLastCalledWith(expect.objectContaining({
    page: 1, limit: 10, schoolId: "146", callId: "71", formId: "6", supporterId: 12,
  })))
  const old = getMyIncomingSubmissions.mock.calls.at(-1)[0]
  fireEvent.click(screen.getByText("تغییر مدرسه"))
  expect(old.signal.aborted).toBe(true)
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenLastCalledWith(expect.objectContaining({ schoolId: "147", callId: "", formId: "" })))
  expect(getMyIncomingSubmissions.mock.calls.at(-1)[0]).not.toHaveProperty("supporterId")
})

test.each(["admin", "manager"])("%s debounces supporterName without fetching individual schools", async role => {
  mockRoles = [role]
  renderReport(role === "admin" ? "page=4" : "schoolId=146&page=4")
  const input = screen.getByLabelText("نام پشتیبان")
  fireEvent.change(input, { target: { value: "ر" } })
  fireEvent.change(input, { target: { value: "رضا" } })
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenCalledWith(expect.objectContaining({ supporterName: "رضا", page: 1 })))
  expect(getMyIncomingSubmissions).toHaveBeenCalledTimes(1)
  expect(getIncomingSupporters).not.toHaveBeenCalled()
})

test.each([146, 147])("admin direct link matches row school %s as well as call and session", async schoolId => {
  mockRoles = ["admin"]
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ ...reportRow, schoolId, canEdit: false }], pagination: { total: 1 } })
  renderReport("schoolId=146&callId=71&session=" + uuid)
  if (schoolId === 146) {
    await screen.findByText("مشاهده پاسخ‌نامه")
    expect(getMyIncomingSubmission).toHaveBeenCalledWith(uuid, "146", expect.any(AbortSignal))
  } else {
    await screen.findByText(/در فهرست شما یافت نشد/)
    expect(getMyIncomingSubmission).not.toHaveBeenCalled()
  }
})

test("shows Jalali dates from old links and applies and clears the range on page one", async () => {
  render(<MemoryRouter initialEntries={["/incoming-calls/my-submissions?schoolId=146&from=1405/01/01&to=2026-03-22&page=3"]}><MyIncomingSubmissions /></MemoryRouter>)
  const start = screen.getByLabelText("از تاریخ")
  const end = screen.getByLabelText("تا تاریخ")
  await waitFor(() => expect(start).toHaveValue("۱۴۰۵/۰۱/۰۱"))
  expect(end).toHaveValue("۱۴۰۵/۰۱/۰۲")
  fireEvent.change(start, { target: { value: "1405/01/02" } })
  fireEvent.change(end, { target: { value: "1405/01/05" } })
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenLastCalledWith(expect.objectContaining({
    page: 1, schoolId: "146", from: "2026-03-22", to: "2026-03-25",
  })))
  fireEvent.change(end, { target: { value: "" } })
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenLastCalledWith(expect.objectContaining({ from: "2026-03-22", to: "" })))
})

test("shows each selected row's form in the read-only dialog across schools", async () => {
  mockRoles = [{ name: "admin" }]
  const items = [
    { ...reportRow, canEdit: false, supportFormTitle: "  فرم اول  ", supportFormId: "7" },
    { ...reportRow, canEdit: false, schoolId: 147, answerSessionId: "session-2", supportFormTitle: "فرم دوم", supportFormId: 12 },
  ]
  getMyIncomingSubmissions.mockResolvedValue({ items, pagination: { total: 2 } })
  renderReport()
  const buttons = await screen.findAllByText("مشاهده")
  expect(getMyIncomingSubmission).not.toHaveBeenCalled()
  expect(getMyIncomingSubmissions).toHaveBeenCalledTimes(1)
  for (const [index, title, id] of [[0, "فرم اول", "۷"], [1, "فرم دوم", "۱۲"]]) {
    const row = within(buttons[index].closest("tr"))
    expect(row.getByText(title).textContent).toBe(title)
    expect(row.getByText("شناسه فرم " + id)).toBeInTheDocument()
    fireEvent.click(buttons[index])
    const dialog = within(await screen.findByRole("dialog"))
    await dialog.findByLabelText("موضوع")
    expect(dialog.getByText("فرم تماس ورودی")).toBeInTheDocument()
    expect(dialog.getByText(title)).toBeInTheDocument()
    expect(dialog.getByText("شناسه فرم " + id)).toBeInTheDocument()
    expect(dialog.queryByText("ذخیره تغییرات")).toBeNull()
    expect(getMyIncomingSubmission).toHaveBeenCalledTimes(index + 1)
    fireEvent.click(dialog.getByText("بستن"))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  }
})

test("renders long and HTML titles as text and rejects invalid form identifiers", async () => {
  const long = "عنوان".repeat(90)
  const html = "<b>آزمون</b>"
  const values = [[long, "71"], [html, null], [null, "7"], [" ", 8], [null, null], ["", 0], ["", -2], ["", "abc"]]
  const items = values.map(([supportFormTitle, supportFormId], index) => ({
    ...reportRow, answerSessionId: String(index + 1), supportFormTitle, supportFormId,
  }))
  getMyIncomingSubmissions.mockResolvedValue({ items, pagination: { total: items.length } })
  renderReport("schoolId=146")
  const rows = (await screen.findAllByRole("row")).slice(1)
  expect(screen.getByText(long).parentElement).toHaveStyle({ overflowWrap: "anywhere" })
  expect(screen.getByText(html).querySelector("b")).toBeNull()
  expect(rows.map(row => row.cells[3].textContent)).toEqual([
    long + "شناسه فرم ۷۱", html, "فرم شماره ۷", "فرم شماره ۸", "—", "—", "—", "—",
  ])
  expect(getMyIncomingSubmission).not.toHaveBeenCalled()
})

test("formId filtering replaces the previous form title in the list and editable dialog", async () => {
  renderReport("schoolId=146&page=3")
  await screen.findByText("پیگیری آموزشی")
  getMyIncomingSubmissions.mockResolvedValue({
    items: [{ ...reportRow, supportFormTitle: "فرم جایگزین", supportFormId: "19" }], pagination: { total: 1 },
  })
  fireEvent.change(screen.getByLabelText("شناسه فرم"), { target: { value: "19" } })
  await screen.findByText("فرم جایگزین")
  expect(screen.queryByText("پیگیری آموزشی")).toBeNull()
  expect(getMyIncomingSubmissions).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, formId: "19" }))
  fireEvent.click(screen.getByText("مشاهده و ویرایش"))
  const dialog = within(await screen.findByRole("dialog"))
  await dialog.findByLabelText("موضوع")
  expect(dialog.getByText("فرم جایگزین")).toBeInTheDocument()
  expect(dialog.getByText("شناسه فرم ۱۹")).toBeInTheDocument()
})
