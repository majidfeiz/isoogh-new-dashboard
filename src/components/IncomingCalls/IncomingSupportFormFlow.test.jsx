import React from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import IncomingSupportFormFlow from "./IncomingSupportFormFlow.jsx"
import { getIncomingStudents, getIncomingSupportForm, getIncomingSupportForms, submitIncomingSupportForm } from "../../services/incomingCallService.jsx"

jest.mock("react-select", () => {
  function MockSelect(props) {
    return <div><input aria-label={props.inputId || "searchable-select"} placeholder={props.placeholder} onChange={(event) => props.onInputChange?.(event.target.value, { action: "input-change" })}/>{(props.options || []).map((option) => <button key={option.value} onClick={() => props.onChange?.(option)}>{props.formatOptionLabel ? props.formatOptionLabel(option) : option.label}</button>)}</div>
  }
  const types = require("prop-types")
  MockSelect.propTypes = {
    inputId: types.string, placeholder: types.string, onInputChange: types.func,
    options: types.array, onChange: types.func, formatOptionLabel: types.func,
  }
  return MockSelect
})
jest.mock("../../services/incomingCallService.jsx", () => ({
  createIncomingStudent: jest.fn(), getIncomingStudents: jest.fn(), getIncomingSupportForm: jest.fn(), getIncomingSupportForms: jest.fn(), incomingCallErrorMessage: (error) => error?.response?.data?.message || "خطا", submitIncomingSupportForm: jest.fn(),
}))

const form = { id: 4, title: "فرم تماس", questions: [{ id: 7, question: "موضوع چیست؟", type: 0, required: true, rtl: true, options: [] }] }
test("انتخاب دوباره پیش‌فرض خلاصه و سپس دانش‌آموز پاسخ‌ها را حفظ می‌کند", async () => {
  getIncomingSupportForms.mockResolvedValue({ items: [{ id: 4, title: "فرم تماس", isDefault: true }] })
  getIncomingStudents.mockResolvedValue({ items: [{ id: 21, name: "دانش‌آموز تست" }] })
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: null }} schoolId={94}/>)
  const answer = await screen.findByLabelText(/موضوع چیست/)
  fireEvent.change(answer, { target: { value: "پاسخ محفوظ" } })
  fireEvent.click(screen.getByText("فرم تماس (پیش‌فرض)"))
  fireEvent.change(screen.getByLabelText("incoming-student-search"), { target: { value: "تست" } })
  fireEvent.click(await screen.findByText("دانش‌آموز تست"))
  expect(screen.getByLabelText(/موضوع چیست/)).toHaveValue("پاسخ محفوظ")
})
test("گزینه رادیویی با کلیک و کیبورد انتخاب می‌شود", async () => {
  const choiceForm = { ...form, questions: [{ id: 7, question: "انتخاب", type: 1, multi_choice: false, options: [{ id: 31, answer: "گزینه اول" }, { id: 32, answer: "گزینه دوم" }] }] }
  getIncomingSupportForm.mockResolvedValue({ schoolId: 94, form: choiceForm })
  getIncomingSupportForms.mockResolvedValue({ items: [summary] })
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94}/>)
  const choices = await screen.findAllByRole("radio")
  fireEvent.click(choices[0])
  expect(choices[0]).toHaveAttribute("aria-checked", "true")
  fireEvent.keyDown(choices[1], { key: " " })
  expect(choices[1]).toHaveAttribute("aria-checked", "true")
  expect(choices[0]).toHaveAttribute("aria-checked", "false")
})
const summary = { id: 4, title: form.title, isDefault: true }
const secondSummary = { id: 8, title: "فرم فروش" }
const second = { ...secondSummary, questions: [{ id: 51, question: "نتیجه؟", type: 1, options: [{ id: 88, answer: "انجام شد" }] }] }
const show = () => render(<IncomingSupportFormFlow call={{ callId: 71, schoolId: 94, studentId: 12 }} schoolId={22} />)
const choose = async label => fireEvent.click(await screen.findByRole("button", { name: label }))
const submitButton = () => screen.getByText("ثبت نهایی فرم و نتیجه تماس")
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
beforeEach(() => {
  jest.resetAllMocks()
  getIncomingSupportForm.mockImplementation(async (schoolId, signal, id) => ({ schoolId, form: id === 8 ? second : form }))
  getIncomingSupportForms.mockResolvedValue({ items: [summary, secondSummary] })
})


test("تماس شناخته‌شده دانش‌آموز را انتخاب و ثبت نهایی را اتمیک ارسال می‌کند", async () => {
  submitIncomingSupportForm.mockResolvedValue({ answerSessionId: 9, incomingCallId: 71, studentId: 12 })
  render(<IncomingSupportFormFlow call={{ callId: 71, src: "021" }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94}/>)
  expect(await screen.findByText(/دانش‌آموز انتخاب‌شده/)).toHaveTextContent("علی")
  fireEvent.change(screen.getByLabelText("نتیجه تماس"), { target: { value: "پیگیری شد" } })
  fireEvent.change(screen.getByLabelText(/موضوع چیست/), { target: { value: "پاسخ" } })
  fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"))
  await waitFor(() => expect(submitIncomingSupportForm).toHaveBeenCalledWith(71, expect.objectContaining({ schoolId: 94, studentId: 12, result: "پیگیری شد", answers: [{ questionId: 7, answer: "پاسخ", answerIds: [] }] })))
})

test("فرم پیش‌فرض ابتدا انتخاب است و پشتیبان می‌تواند فرم دیگری را انتخاب کند", async () => {
  submitIncomingSupportForm.mockResolvedValueOnce({ contactAdded: false })
  const sales = { id: 8, title: "فرم فروش", questions: [{ id: 9, question: "محصول؟", type: 0, required: false, rtl: true, options: [] }] }
  getIncomingSupportForm.mockImplementation(async (schoolId, signal, id) => ({ schoolId, form: id === 8 ? sales : form }))
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94}/>)
  expect(await screen.findByText("فرم تماس (پیش‌فرض)")).toBeInTheDocument()
  fireEvent.click(screen.getByText("فرم فروش"))
  expect(await screen.findByLabelText(/محصول/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText("نتیجه تماس"), { target: { value: "پیگیری" } })
  fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"))
  await screen.findByText(/با موفقیت ثبت شد/)
  expect(submitIncomingSupportForm).toHaveBeenCalledWith(71, expect.objectContaining({ supportFormId: 8 }))
})

test("تماس ناشناس فقط با انتخاب دانش‌آموز ادامه می‌یابد و دکمه ایجاد ندارد", async () => {
  render(<IncomingSupportFormFlow call={{ callId: 71, src: "021" }} profile={{ student: null }} schoolId={94} canCreateStudent/>)
  expect(await screen.findByText("برای ادامه، انتخاب دانش‌آموز الزامی است.")).toBeInTheDocument()
  expect(screen.queryByRole("button", { name: /ایجاد دانش‌آموز|ثبت نام|ثبت‌نام/ })).not.toBeInTheDocument()
  expect(screen.getByText("ثبت نهایی فرم و نتیجه تماس")).toBeDisabled()
})

test("نتیجه جستجو نام و کدملی و شماره دفترچه تلفن را نشان می‌دهد و برای نام خالی از کد fallback می‌کند", async () => {
  getIncomingStudents.mockResolvedValue({ items: [{ id: 21, code: "ST-21", name: null, ssn: "0012345678", username: null, phone: "09120000000", contactPhones: ["02112345678"] }] })
  render(<IncomingSupportFormFlow call={{ callId: 71, src: "021" }} profile={{ student: null }} schoolId={94}/>)
  fireEvent.change(await screen.findByLabelText("incoming-student-search"), { target: { value: "001" } })
  expect(await screen.findByText("ST-21", {}, { timeout: 1500 })).toBeInTheDocument()
  expect(screen.getByText(/کد ملی: 0012345678/)).toBeInTheDocument()
  expect(screen.getByText(/02112345678/)).toBeInTheDocument()
})

test("required answer را مشخص و تعارض ثبت تکراری را refresh می‌کند", async () => {
  const conflict = jest.fn()
  submitIncomingSupportForm.mockRejectedValueOnce({ response: { status: 422, data: { code: "INCOMING_SUPPORT_FORM_REQUIRED_ANSWERS", message: "پاسخ اجباری است", questionIds: [7] } } }).mockRejectedValueOnce({ response: { status: 409, data: { message: "duplicate" } } })
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94} onConflict={conflict}/>)
  await screen.findByText(/دانش‌آموز انتخاب‌شده/); fireEvent.change(screen.getByLabelText("نتیجه تماس"), { target: { value: "پیگیری" } }); fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"))
  expect(await screen.findByText("پاسخ این سؤال الزامی است.")).toBeInTheDocument()
  fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"))
  await waitFor(() => expect(conflict).toHaveBeenCalled())
  expect(screen.getByText("duplicate")).toBeInTheDocument()
  expect(screen.getByLabelText("نتیجه تماس")).toHaveValue("پیگیری")
})

test.each([true, false])("ثبت یک‌باره و بازخوانی برای contactAdded=%s", async (contactAdded) => {
  const refresh = jest.fn()
  window.addEventListener("incoming-calls:submitted", refresh, { once: true })
  let finish
  submitIncomingSupportForm.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  getIncomingStudents.mockResolvedValue({ items: [{ id: 21, userId: 91, name: "سارا" }] })
  const { rerender } = render(<IncomingSupportFormFlow call={{ callId: 71, schoolId: 94, studentId: 0 }} schoolId={22} />)
  fireEvent.change(await screen.findByLabelText("نتیجه تماس"), { target: { value: "پیگیری" } })
  const button = screen.getByText("ثبت نهایی فرم و نتیجه تماس")
  expect(button).toBeDisabled()
  fireEvent.change(screen.getByLabelText("incoming-student-search"), { target: { value: "سارا" } })
  fireEvent.click(await screen.findByText("سارا"))
  expect(getIncomingStudents).toHaveBeenCalledWith({ schoolId: 94, page: 1, limit: 20, search: "سارا" })
  fireEvent.click(button)
  expect(button).toBeDisabled()
  fireEvent.click(button)
  expect(submitIncomingSupportForm).toHaveBeenCalledTimes(1)
  expect(submitIncomingSupportForm).toHaveBeenCalledWith(71, expect.objectContaining({ studentId: 21, schoolId: 94 }))
  expect(submitIncomingSupportForm.mock.calls[0][1]).toHaveProperty("supportFormId", 4)
  finish({ contactAdded })
  await screen.findByText(/فرم .*ثبت شد/)
  expect(!!screen.queryByText(/اضافه شد/)).toBe(contactAdded)
  expect(refresh).toHaveBeenCalledTimes(1)
  rerender(<IncomingSupportFormFlow call={{ callId: 72, schoolId: 94 }} />)
  expect(await screen.findByLabelText("incoming-student-search")).toBeInTheDocument()
})

test("شناسه مثبت بدون پروفایل قفل است و خطای دسترسی پاسخ را پاک نمی‌کند", async () => {
  submitIncomingSupportForm.mockRejectedValueOnce({ response: { status: 403, data: { message: "دسترسی ندارید" } } })
  render(<IncomingSupportFormFlow call={{ callId: 71, schoolId: 94, caller: { studentId: 12, name: "علی" } }} />)
  await screen.findByText("علی")
  expect(screen.queryByText("تغییر")).toBeNull()
  expect(screen.queryByLabelText("incoming-student-search")).toBeNull()
  fireEvent.change(screen.getByLabelText("نتیجه تماس"), { target: { value: "پیگیری" } })
  fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"))
  await screen.findByText("دسترسی ندارید")
  expect(screen.getByLabelText("نتیجه تماس")).toHaveValue("پیگیری")
})

test("بدون پیش‌فرض فقط انتخاب صریح جزئیات را دریافت می‌کند", async () => {
  getIncomingSupportForm.mockResolvedValueOnce({ schoolId: 94, form: null })
  getIncomingSupportForms.mockResolvedValue({ items: [secondSummary] })
  show()
  await screen.findByText("فرم تماس را انتخاب کنید.")
  expect(getIncomingSupportForm).toHaveBeenCalledTimes(1)
  expect(submitButton()).toBeDisabled()
  await choose(second.title)
  expect(await screen.findByRole("radio")).toHaveTextContent("انجام شد")
  expect(getIncomingSupportForm).toHaveBeenLastCalledWith(94, expect.any(AbortSignal), 8)
})

test("نبود فرم فعال", async () => {
  getIncomingSupportForm.mockResolvedValueOnce({ schoolId: 94, form: null })
  getIncomingSupportForms.mockResolvedValue({ items: [] })
  show()
  await screen.findByText(/فعالی تعریف نشده/)
  expect(submitButton()).toBeDisabled()
})

test("تغییر و برگشت به پیش‌فرض دانش‌آموز و نتیجه را حفظ و پاسخ‌ها را تفکیک می‌کند", async () => {
  getIncomingStudents.mockResolvedValue({ items: [{ id: 21, name: "سارا" }] })
  render(<IncomingSupportFormFlow call={{ callId: 71, schoolId: 94, studentId: 0 }} />)
  await screen.findByLabelText(/موضوع چیست/)
  change("incoming-student-search", "سارا")
  fireEvent.click(await screen.findByText("سارا"))
  change("نتیجه تماس", "پیگیری")
  change("توضیح اختیاری", "یادداشت")
  change(/موضوع چیست/, "قدیمی")
  await choose(second.title)
  fireEvent.click(await screen.findByRole("radio"))
  await choose("فرم تماس (پیش‌فرض)")
  expect(await screen.findByLabelText(/موضوع چیست/)).toHaveValue("")
  expect(getIncomingSupportForm).toHaveBeenLastCalledWith(94, expect.any(AbortSignal), 4)
  expect(screen.getByLabelText("توضیح اختیاری")).toHaveValue("یادداشت")
  change(/موضوع چیست/, "جدید")
  fireEvent.click(submitButton())
  await screen.findByText(/موفقیت ثبت شد/)
  expect(submitIncomingSupportForm).toHaveBeenCalledWith(71, {
    schoolId: 94, studentId: 21, supportFormId: 4, result: "پیگیری", note: "یادداشت",
    answers: [{ questionId: 7, answer: "جدید", answerIds: [] }],
  })
})

test.each([true, false])("پاسخ یا خطای دیررس انتخاب قبلی نادیده گرفته می‌شود %s", async reject => {
  show()
  await screen.findByLabelText(/موضوع چیست/)
  change("نتیجه تماس", "پیگیری")
  let finish
  getIncomingSupportForm.mockImplementationOnce(() => new Promise((resolve, fail) => {
    finish = () => reject ? fail({ response: { status: 404 } }) : resolve({ schoolId: 94, form: second })
  }))
  await choose(second.title)
  const signal = getIncomingSupportForm.mock.calls[1][1]
  expect(submitButton()).toBeDisabled()
  fireEvent.click(submitButton())
  expect(submitIncomingSupportForm).not.toHaveBeenCalled()
  expect(screen.queryByLabelText(/موضوع چیست/)).toBeNull()
  await choose("فرم تماس (پیش‌فرض)")
  expect(signal.aborted).toBe(true)
  await screen.findByLabelText(/موضوع چیست/)
  await act(async () => finish())
  expect(screen.queryByRole("radio")).toBeNull()
  expect(submitButton()).toBeEnabled()
  expect(getIncomingSupportForms).toHaveBeenCalledTimes(1)
})

test.each([403, 404, 500, "empty", "wrongSchool", "wrongForm"])("انتخاب ناموفق و تلاش مجدد %s", async reason => {
  show()
  await screen.findByLabelText(/موضوع چیست/)
  change("نتیجه تماس", "پیگیری")
  if (typeof reason === "number") getIncomingSupportForm.mockRejectedValueOnce({ response: { status: reason } })
  else getIncomingSupportForm.mockResolvedValueOnce({
    schoolId: reason === "wrongSchool" ? 99 : 94,
    form: reason === "wrongForm" ? form : reason === "empty" ? { ...second, questions: [] } : second,
  })
  await choose(second.title)
  await screen.findByText("تلاش مجدد")
  if (reason === 403) expect(screen.getByText(/به این فرم دسترسی ندارید/)).toBeInTheDocument()
  expect(getIncomingSupportForms).toHaveBeenCalledTimes(reason === 404 ? 2 : 1)
  expect(screen.queryByLabelText(/موضوع چیست/)).toBeNull()
  expect(submitButton()).toBeDisabled()
  await choose("تلاش مجدد")
  fireEvent.click(await screen.findByRole("radio"))
  expect(screen.queryByText("تلاش مجدد")).toBeNull()
  fireEvent.click(submitButton())
  await screen.findByText(/موفقیت ثبت شد/)
  expect(submitIncomingSupportForm).toHaveBeenCalledWith(71, expect.objectContaining({
    supportFormId: 8, answers: [expect.objectContaining({ questionId: 51, answerIds: [88] })],
  }))
})

test("با تغییر تماس و مجموعه جزئیات قبلی لغو می‌شود", async () => {
  const view = show()
  await screen.findByLabelText(/موضوع چیست/)
  getIncomingSupportForm.mockImplementationOnce(() => new Promise(() => {}))
  await choose(second.title)
  const signal = getIncomingSupportForm.mock.calls[1][1]
  view.rerender(<IncomingSupportFormFlow call={{ callId: 72, schoolId: 55, studentId: 99 }} />)
  expect(signal.aborted).toBe(true)
  await screen.findByLabelText(/موضوع چیست/)
  expect(getIncomingSupportForm).toHaveBeenLastCalledWith(55, expect.any(AbortSignal))
})

test("جست‌وجو پاسخ‌های فرم منتخب را عوض نمی‌کند", async () => {
  show()
  await screen.findByLabelText(/موضوع چیست/)
  change(/موضوع چیست/, "محفوظ")
  getIncomingSupportForms.mockResolvedValueOnce({ items: [secondSummary] })
  change("incoming-support-form-select", "فروش")
  await waitFor(() => expect(getIncomingSupportForms).toHaveBeenCalledTimes(2))
  expect(screen.getByLabelText(/موضوع چیست/)).toHaveValue("محفوظ")
  expect(getIncomingSupportForm).toHaveBeenCalledTimes(1)
})
