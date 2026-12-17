import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import MyIncomingSubmissions from "./MyIncomingSubmissions.jsx"
import { getMyIncomingSubmissions, getMyIncomingSubmission, updateMyIncomingSubmission } from "../../services/incomingCallService.jsx"
let mockAccount = 7
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ user: { id: mockAccount } }) }))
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
jest.mock("../../services/incomingCallService.jsx", () => ({ getMyIncomingSubmissions: jest.fn(), getMyIncomingSubmission: jest.fn(), updateMyIncomingSubmission: jest.fn(), incomingCallErrorMessage: () => "خطای ثبت" }))
beforeEach(() => {
  mockAccount = 7
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ answerSessionId: 9, incomingCallId: 71, studentId: 12, supportFormId: 4, studentName: "علی رضایی", supportFormTitle: "پیگیری آموزشی", submittedAt: "today" }], pagination: { page: 1, limit: 20, total: 1 } })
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
  expect(screen.getByRole("columnheader", { name: "فرم تماس" })).toBeInTheDocument()
  expect(getMyIncomingSubmission).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText("مشاهده و ویرایش"))
  await waitFor(() => expect(getMyIncomingSubmission).toHaveBeenCalledWith(9, "146", expect.anything()))
})
test.each([null, "", "   "])("renders placeholders for missing names (%s)", async (value) => {
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ answerSessionId: 9, incomingCallId: 71, studentId: 12, supportFormId: 4, studentName: value, supportFormTitle: value, submittedAt: "today" }], pagination: { page: 1, limit: 20, total: 1 } })
  render(<MemoryRouter initialEntries={["/?schoolId=146"]}><MyIncomingSubmissions /></MemoryRouter>)
  expect(await screen.findAllByText("—")).toHaveLength(2)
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
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ answerSessionId: uuid, incomingCallId: 71 }], pagination: { page: 2, limit: 20, total: 21 } })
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
