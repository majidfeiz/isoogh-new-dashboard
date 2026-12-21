import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import IncomingSupportFormSettings from "./IncomingSupportFormSettings.jsx"
import * as api from "../../services/incomingCallService.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ selectedSchoolId: 94, setSelectedSchoolId: jest.fn() }) }))
jest.mock("../../components/Common/SchoolSelect.jsx", () => {
  function Picker({ onChange }) {
    return <button onClick={() => onChange({ target: { value: "12" } })}>مجموعه دوم</button>
  }
  Picker.propTypes = { onChange: require("prop-types").func }
  return Picker
})
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null)
jest.mock("../../services/incomingCallService.jsx", () => ({
  getIncomingSupportForms: jest.fn(), getIncomingFormDetails: jest.fn(), setDefaultIncomingSupportForm: jest.fn(),
  updateIncomingForm: jest.fn(), saveIncomingSupportForm: jest.fn(), archiveIncomingForm: jest.fn(),
  deleteIncomingForm: jest.fn(), incomingCallErrorMessage: e => e.message,
}))
const item = { id: 7, schoolId: 94, title: "پیگیری", hasIncomingCalls: false, canEdit: true, canDelete: true, isDefault: false }
const list = (row = item) => ({ items: [row], pagination: { total: 1 } })
const show = () => render(<MemoryRouter><IncomingSupportFormSettings /></MemoryRouter>)
const click = async text => fireEvent.click(await screen.findByText(text))
beforeEach(() => {
  jest.clearAllMocks()
  api.getIncomingSupportForms.mockResolvedValue(list())
})

test("searches on the server and resets school scope", async () => {
  show()
  await screen.findByText(item.title)
  fireEvent.change(screen.getByLabelText("جست‌وجوی فرم"), { target: { value: "پیگیر" } })
  await waitFor(() => expect(api.getIncomingSupportForms).toHaveBeenLastCalledWith(expect.objectContaining({ search: "پیگیر", page: 1, schoolId: 94 })))
  const signal = api.getIncomingSupportForms.mock.calls[1][0].signal
  await click("مجموعه دوم")
  expect(signal.aborted).toBe(true)
  await waitFor(() => expect(api.getIncomingSupportForms).toHaveBeenLastCalledWith(expect.objectContaining({ search: "", schoolId: 12 })))
  expect(screen.queryByText(item.title)).toBeNull()
})

test("used forms allow archive even if delete permission is inconsistent", async () => {
  api.getIncomingSupportForms.mockResolvedValue(list({ ...item, hasIncomingCalls: true, canArchive: true }))
  show()
  await screen.findByText(item.title)
  expect(screen.queryByText("حذف")).toBeNull()
  expect(screen.queryByText("ویرایش")).toBeNull()
  await click("آرشیو فرم")
  await click("تأیید")
  expect(api.archiveIncomingForm).toHaveBeenCalledWith(7, 94)
  expect(api.deleteIncomingForm).not.toHaveBeenCalled()
  await waitFor(() => expect(api.getIncomingSupportForms).toHaveBeenCalledTimes(2))
})

test("legacy rows cannot be deleted and default changes require confirmation", async () => {
  api.getIncomingSupportForms.mockResolvedValue(list({ ...item, hasIncomingCalls: undefined }))
  show()
  await click("انتخاب به‌عنوان پیش‌فرض")
  expect(screen.queryByText("حذف")).toBeNull()
  expect(api.setDefaultIncomingSupportForm).not.toHaveBeenCalled()
  await click("تأیید")
  expect(api.setDefaultIncomingSupportForm).toHaveBeenCalledWith(94, 7)
})

test("protects the default until another form is selected", async () => {
  api.getIncomingSupportForms.mockResolvedValue(list({ ...item, isDefault: true }))
  show()
  await screen.findByText("پیش‌فرض")
  expect(screen.queryByText("حذف")).toBeNull()
  expect(screen.queryByText("انتخاب به‌عنوان پیش‌فرض")).toBeNull()
})

test("refreshes on concurrent use and blocks another delete", async () => {
  api.deleteIncomingForm.mockRejectedValueOnce({ response: { status: 409 }, message: "فرم استفاده شده است" })
  show()
  await click("حذف")
  expect(api.deleteIncomingForm).not.toHaveBeenCalled()
  await click("تأیید")
  await screen.findByText("فرم استفاده شده است")
  expect(screen.getByText("تأیید")).toBeDisabled()
  expect(api.deleteIncomingForm).toHaveBeenCalledWith(7, 94)
  await waitFor(() => expect(api.getIncomingSupportForms).toHaveBeenCalledTimes(2))
})

test("edits the selected form and preserves question and option ids", async () => {
  api.getIncomingFormDetails.mockResolvedValue({ ...item, questions: [{ id: 3, question: "نتیجه", type: 1, options: [{ id: 4, answer: "خوب" }] }] })
  show()
  await click("ویرایش")
  fireEvent.change(await screen.findByLabelText("عنوان فرم"), { target: { value: "گزارش" } })
  await click("ذخیره تغییرات")
  expect(api.updateIncomingForm).toHaveBeenCalledWith(7, { schoolId: 94, title: "گزارش", questions: [expect.objectContaining({ id: 3, options: [{ id: 4, answer: "خوب" }] })] })
  expect(api.saveIncomingSupportForm).not.toHaveBeenCalled()
})

test("creates a fresh form only after validation", async () => {
  show()
  await click("ساخت فرم جدید")
  await click("ساخت و انتخاب به‌عنوان پیش‌فرض")
  expect(api.saveIncomingSupportForm).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText("عنوان فرم"), { target: { value: "جدید" } })
  fireEvent.change(screen.getByLabelText("متن سؤال"), { target: { value: "علت تماس" } })
  await click("ساخت و انتخاب به‌عنوان پیش‌فرض")
  expect(api.saveIncomingSupportForm).toHaveBeenCalledWith(expect.objectContaining({ title: "جدید", schoolId: 94 }))
})
