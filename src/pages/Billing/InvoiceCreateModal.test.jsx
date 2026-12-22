import userEvent from "@testing-library/user-event"
import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import InvoiceCreateModal, { billingPreviewKey } from "./InvoiceCreateModal.jsx"
import { createBillingInvoice, getBillingInvoicePreview } from "../../services/billingService.jsx"

jest.mock("../../components/Common/SchoolSelect.jsx", () => () => null)
jest.mock("../../services/billingService.jsx", () => ({ createBillingInvoice: jest.fn(), getBillingInvoicePreview: jest.fn() }))

const preview = {
  schoolId: 94, schoolName: "علامه حلی", durationMonths: 1, includedStudents: 200,
  period: { jalaliLabel: "۱۴۰۵/۰۸", periodStart: "2026-10-23", periodEnd: "2026-11-21", months: [{ jalaliLabel: "آبان ۱۴۰۵", periodStart: "2026-10-23", periodEnd: "2026-11-21", startUnix: 100, endExclusiveUnix: 200 }] },
  advisers: [{ adviserId: 12, adviserName: "مریم احمدی", currentCapacity: 210, suggestedTargetCapacity: 240, peakStudentCount: 230, months: [{ jalaliLabel: "آبان ۱۴۰۵", distinctStudentCount: 230, contributingFormCount: 2, forms: [{ formId: 1, formTitle: "فرم اول", formStartAt: 110, formEndAt: 190, studentCount: 150 }, { formId: 2, formTitle: "فرم دوم", formStartAt: 90, formEndAt: 210, studentCount: 140 }] }] }],
}
const props = { open: true, toggle: jest.fn(), schools: [{ id: 94, name: "علامه حلی" }], fixedSchoolId: "94" }
const selectAban1405 = () => {
  fireEvent.change(screen.getByLabelText("سال صورتحساب"), { target: { value: "1405" } })
  fireEvent.change(screen.getByLabelText("ماه شروع صورتحساب"), { target: { value: "8" } })
}

beforeEach(() => { jest.clearAllMocks(); getBillingInvoicePreview.mockResolvedValue(preview) })

test("renders backend Jalali period, peak usage and monthly form evidence", async () => {
  render(<InvoiceCreateModal {...props} />)
  expect(getBillingInvoicePreview).not.toHaveBeenCalled()
  selectAban1405()
  expect(await screen.findByText("مریم احمدی")).toBeInTheDocument()
  expect(screen.getAllByText("آبان ۱۴۰۵").length).toBeGreaterThan(0)
  expect(getBillingInvoicePreview).toHaveBeenCalledWith(expect.objectContaining({ schoolId: "94", jalaliYear: "1405", jalaliMonth: "8", durationMonths: 1 }))
  expect(screen.getByText(/۱۴۰۵\/۰۸\/۰۱ تا ۱۴۰۵\/۰۸\/۳۰/)).toBeInTheDocument()
  expect(screen.queryByText(/۰۳:۳۰/)).not.toBeInTheDocument()
  expect(screen.getByText(/بیشترین مصرف ماهانه: ۲۳۰/)).toBeInTheDocument()
  fireEvent.click(screen.getByText("مبنای محاسبه"))
  expect(screen.getByText("فرم اول")).toBeInTheDocument()
  expect(screen.getByText(/دانش‌آموز تکراری بین فرم‌ها فقط یک‌بار/)).toBeInTheDocument()
  expect(screen.getByText(/حداکثر تا پایان روز پنجم/)).toBeInTheDocument()
  expect(screen.getByText("فعال در بخشی از ماه")).toBeInTheDocument()
})

test("renders only each month forms returned by the backend for a three-month breakdown", async () => {
  getBillingInvoicePreview.mockResolvedValue({ ...preview, durationMonths: 3, period: { ...preview.period, months: [{ jalaliLabel: "دی" }, { jalaliLabel: "بهمن" }, { jalaliLabel: "اسفند" }] }, advisers: [{ ...preview.advisers[0], months: [
    { jalaliLabel: "دی", distinctStudentCount: 0, contributingFormCount: 0, forms: [] },
    { jalaliLabel: "بهمن", distinctStudentCount: 20, contributingFormCount: 1, forms: [{ formId: 6, formTitle: "فرم روز ششم", studentCount: 20 }] },
    { jalaliLabel: "اسفند", distinctStudentCount: 30, contributingFormCount: 1, forms: [{ formId: 7, formTitle: "فرم بدون پایان", studentCount: 30 }] },
  ] }] })
  render(<InvoiceCreateModal {...props} />)
  selectAban1405()
  fireEvent.change(screen.getByLabelText("مدت اشتراک"), { target: { value: "3" } })
  await screen.findByText("مریم احمدی")
  fireEvent.click(screen.getByText("مبنای محاسبه"))
  expect(screen.getByText("فرم روز ششم")).toBeInTheDocument()
  expect(screen.getByText("فرم بدون پایان")).toBeInTheDocument()
  expect(screen.getByText("در این ماه فرم مؤثری ثبت نشده است.")).toBeInTheDocument()
  expect(screen.queryByText("فرم پایان روز پنجم")).not.toBeInTheDocument()
})

test("omits blank overrides and preserves explicit zero independently", async () => {
  createBillingInvoice.mockResolvedValue({ id: 10 })
  render(<InvoiceCreateModal {...props} allowOverrides />)
  selectAban1405()
  await screen.findByText("مریم احمدی")
  fireEvent.click(screen.getByLabelText("انتخاب مریم احمدی"))
  fireEvent.change(screen.getByLabelText("نام و نام خانوادگی"), { target: { value: "کاربر تست" } })
  fireEvent.change(screen.getByLabelText("کد ملی"), { target: { value: "0012345678" } })
  fireEvent.change(screen.getByLabelText("مالیات ثابت (ریال، اختیاری)"), { target: { value: "0" } })
  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  await waitFor(() => expect(createBillingInvoice).toHaveBeenCalled())
  const payload = createBillingInvoice.mock.calls[0][0]
  expect(payload.taxAmount).toBe(0)
  expect(payload).not.toHaveProperty("vatAmount")
})

test("hides fixed override controls without admin authorization and rejects decimal override", async () => {
  const { rerender } = render(<InvoiceCreateModal {...props} />)
  expect(screen.queryByLabelText("مالیات ثابت (ریال، اختیاری)")).not.toBeInTheDocument()
  rerender(<InvoiceCreateModal {...props} allowOverrides />)
  selectAban1405()
  await screen.findByText("مریم احمدی")
  fireEvent.change(screen.getByLabelText("مالیات ثابت (ریال، اختیاری)"), { target: { value: "1.5" } })
  expect(screen.getByLabelText("مالیات ثابت (ریال، اختیاری)")).toBeInvalid()
})

test("uses a query key scoped by school, selected Jalali period, duration and adviser", () => {
  expect(billingPreviewKey({ schoolId: "94", jalaliYear: "1405", jalaliMonth: "8", durationMonths: 3, adviserId: "12" })).toEqual(["billing", "invoice-preview", 94, 1405, 8, 3, 12])
})

test("cancels the previous preview request when duration changes", async () => {
  render(<InvoiceCreateModal {...props} />)
  selectAban1405()
  await screen.findByText("مریم احمدی")
  const firstSignal = getBillingInvoicePreview.mock.calls[0][0].signal
  fireEvent.change(screen.getByLabelText("مدت اشتراک"), { target: { value: "3" } })
  await waitFor(() => expect(getBillingInvoicePreview).toHaveBeenLastCalledWith(expect.objectContaining({ schoolId: "94", jalaliYear: "1405", jalaliMonth: "8", durationMonths: 3 })))
  expect(firstSignal.aborted).toBe(true)
})

test("shows preview errors with retry and keeps submit disabled", async () => {
  getBillingInvoicePreview.mockRejectedValueOnce({ response: { status: 403 } }).mockResolvedValueOnce(preview)
  render(<InvoiceCreateModal {...props} />)
  selectAban1405()
  expect(await screen.findByText("خارج از دامنه دسترسی")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "صدور فاکتور" })).toBeDisabled()
  fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }))
  expect(await screen.findByText("مریم احمدی")).toBeInTheDocument()
})

test("rejects a target below the backend peak and handles a month without forms", async () => {
  getBillingInvoicePreview.mockResolvedValue({ ...preview, advisers: [{ ...preview.advisers[0], months: [{ jalaliLabel: "آبان ۱۴۰۵", distinctStudentCount: 0, contributingFormCount: 0, forms: [] }] }] })
  render(<InvoiceCreateModal {...props} />)
  selectAban1405()
  await screen.findByText("مریم احمدی")
  fireEvent.click(screen.getByLabelText("انتخاب مریم احمدی"))
  fireEvent.change(screen.getByLabelText("ظرفیت دوره"), { target: { value: "229" } })
  fireEvent.change(screen.getByLabelText("نام و نام خانوادگی"), { target: { value: "کاربر تست" } })
  fireEvent.change(screen.getByLabelText("کد ملی"), { target: { value: "0012345678" } })
  expect(screen.getByLabelText("ظرفیت دوره")).toBeInvalid()
  expect(screen.getByRole("button", { name: "صدور فاکتور" })).toBeDisabled()
  fireEvent.click(screen.getByText("مبنای محاسبه"))
  expect(screen.getByText("در این ماه فرم مؤثری ثبت نشده است.")).toBeInTheDocument()
})

test("submits the explicitly selected Aban 1405 without replacing it automatically", async () => {
  createBillingInvoice.mockResolvedValue({ id: 10 })
  render(<InvoiceCreateModal {...props} />)
  selectAban1405()
  await screen.findByText("مریم احمدی")
  fireEvent.click(screen.getByLabelText("انتخاب مریم احمدی"))
  fireEvent.change(screen.getByLabelText("نام و نام خانوادگی"), { target: { value: "کاربر تست" } })
  fireEvent.change(screen.getByLabelText("کد ملی"), { target: { value: "0012345678" } })
  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  await waitFor(() => expect(createBillingInvoice).toHaveBeenCalledWith(expect.objectContaining({ schoolId: 94, jalaliYear: 1405, jalaliMonth: 8, durationMonths: 1 })))
})

test("keeps an adviser selectable and allows another invoice when the period was billed before", async () => {
  const onCreated = jest.fn().mockResolvedValue(undefined)
  const toggle = jest.fn()
  getBillingInvoicePreview.mockResolvedValue({
    ...preview,
    advisers: [{ ...preview.advisers[0], hasInvoiceForPeriod: true, duplicatePeriod: true, previouslyBilled: true }],
    billedAdviserIds: [12],
  })
  createBillingInvoice
    .mockResolvedValueOnce({ id: 101, invoiceNumber: "INV-101" })
    .mockResolvedValueOnce({ id: 102, invoiceNumber: "INV-102" })
  render(<InvoiceCreateModal {...props} toggle={toggle} onCreated={onCreated} />)
  selectAban1405()
  await screen.findByText("مریم احمدی")
  const adviserCheckbox = screen.getByLabelText("انتخاب مریم احمدی")
  expect(adviserCheckbox).not.toBeDisabled()
  expect(adviserCheckbox).toHaveAttribute("aria-checked", "false")
  expect(screen.queryByText(/برای مشاور انتخاب‌شده در این دوره قبلاً فاکتور صادر شده است/)).not.toBeInTheDocument()
  fireEvent.click(adviserCheckbox)
  expect(adviserCheckbox).toHaveAttribute("aria-checked", "true")
  fireEvent.change(screen.getByLabelText("نام و نام خانوادگی"), { target: { value: "کاربر تست" } })
  fireEvent.change(screen.getByLabelText("کد ملی"), { target: { value: "0012345678" } })

  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  await waitFor(() => expect(createBillingInvoice).toHaveBeenCalledTimes(1))
  await waitFor(() => expect(toggle).toHaveBeenCalledTimes(1))
  await waitFor(() => expect(screen.getByRole("button", { name: "صدور فاکتور" })).toBeEnabled())
  expect(onCreated).toHaveBeenLastCalledWith(expect.objectContaining({ id: 101, invoiceNumber: "INV-101" }))

  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  await waitFor(() => expect(createBillingInvoice).toHaveBeenCalledTimes(2))
  expect(onCreated).toHaveBeenLastCalledWith(expect.objectContaining({ id: 102, invoiceNumber: "INV-102" }))
})

test("renders a three-month backend period that crosses the Jalali year boundary", async () => {
  getBillingInvoicePreview.mockResolvedValue({ ...preview, durationMonths: 3, period: { ...preview.period, jalaliLabel: "بهمن ۱۴۰۵ تا فروردین ۱۴۰۶", months: [{ jalaliLabel: "بهمن ۱۴۰۵" }, { jalaliLabel: "اسفند ۱۴۰۵" }, { jalaliLabel: "فروردین ۱۴۰۶" }] } })
  render(<InvoiceCreateModal {...props} />)
  fireEvent.change(screen.getByLabelText("سال صورتحساب"), { target: { value: "1405" } })
  fireEvent.change(screen.getByLabelText("ماه شروع صورتحساب"), { target: { value: "11" } })
  fireEvent.change(screen.getByLabelText("مدت اشتراک"), { target: { value: "3" } })
  expect(await screen.findByText("بهمن ۱۴۰۵ تا فروردین ۱۴۰۶")).toBeInTheDocument()
  expect(screen.getByText("بهمن ۱۴۰۵، اسفند ۱۴۰۵، فروردین ۱۴۰۶")).toBeInTheDocument()
})

const prepareValidInvoice = async () => {
  selectAban1405()
  await screen.findByText("مریم احمدی")
  fireEvent.click(screen.getByLabelText("انتخاب مریم احمدی"))
  fireEvent.change(screen.getByLabelText("نام و نام خانوادگی"), { target: { value: "کاربر تست" } })
  fireEvent.change(screen.getByLabelText("کد ملی"), { target: { value: "0012345678" } })
}

test("includes the base amount by default and explains it before submit", async () => {
  createBillingInvoice.mockResolvedValue({ id: 10 })
  render(<InvoiceCreateModal {...props} />)
  await prepareValidInvoice()
  expect(screen.getByRole("switch", { name: /محاسبه مبلغ ظرفیت پایه هر مشاور/ })).toBeChecked()
  expect(screen.getByText("مبلغ پایه محاسبه می‌شود.")).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  await waitFor(() => expect(createBillingInvoice).toHaveBeenCalledWith(expect.objectContaining({ includeBaseAmount: true })))
})

test("can exclude the base amount and submits only the backend pricing choice", async () => {
  createBillingInvoice.mockResolvedValue({ id: 11 })
  render(<InvoiceCreateModal {...props} />)
  await prepareValidInvoice()
  const baseSwitch = screen.getByRole("switch", { name: /محاسبه مبلغ ظرفیت پایه هر مشاور/ })
  fireEvent.click(baseSwitch)
  expect(baseSwitch).toHaveAttribute("aria-checked", "false")
  expect(screen.getByText(/مبلغ پایه محاسبه نمی‌شود؛ فقط پله‌های مازاد/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  await waitFor(() => expect(createBillingInvoice).toHaveBeenCalledWith(expect.objectContaining({ includeBaseAmount: false })))
})

test("shows the backend error when excluding base produces no billable excess", async () => {
  createBillingInvoice.mockRejectedValue({ response: { status: 400, data: { message: "هیچ ظرفیت مازادی برای صدور فاکتور بدون مبلغ پایه وجود ندارد" } } })
  render(<InvoiceCreateModal {...props} />)
  await prepareValidInvoice()
  fireEvent.click(screen.getByRole("switch", { name: /محاسبه مبلغ ظرفیت پایه هر مشاور/ }))
  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  expect(await screen.findByText("هیچ ظرفیت مازادی برای صدور فاکتور بدون مبلغ پایه وجود ندارد")).toBeInTheDocument()
  expect(props.toggle).not.toHaveBeenCalled()
})

test.each([[200, true, 50], [200, false, 50], [225, false, 25]])("paid %i with base %s shows %i extra and keeps target", async (currentCapacity, includeBaseAmount, extra) => {
  getBillingInvoicePreview.mockResolvedValue({ ...preview, advisers: [{ ...preview.advisers[0], currentCapacity }] })
  createBillingInvoice.mockResolvedValue({ id: 12 })
  render(<InvoiceCreateModal {...props} />)
  await prepareValidInvoice()
  fireEvent.change(screen.getByLabelText("ظرفیت دوره"), { target: { value: "250" } })
  if (!includeBaseAmount) fireEvent.click(screen.getByRole("switch"))
  expect(screen.getByText(new RegExp("شامل " + extra + " نفر مازاد"))).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  await waitFor(() => expect(createBillingInvoice).toHaveBeenCalledWith(expect.objectContaining({
    includeBaseAmount, advisers: [expect.objectContaining({ targetStudentCapacity: 250 })],
  })))
})

test("uses day-five exclusion and day-six distinct usage returned by the server across month changes", async () => {
  const adviser = preview.advisers[0]
  const month = adviser.months[0]
  getBillingInvoicePreview.mockResolvedValueOnce({ ...preview, advisers: [{ ...adviser, peakStudentCount: 0, months: [{ ...month, distinctStudentCount: 0, contributingFormCount: 0, forms: [] }] }] })
    .mockResolvedValueOnce({ ...preview, contractedAdviserCount: 50, paidAdviserCount: 0, effectiveAdviserCount: 50, usedContractSeats: 1, remainingContractSeats: 49, hasFormGrace: true,
      advisers: [{ ...adviser, peakStudentCount: 199, usesContractSeat: true, months: [{ ...month, jalaliLabel: "آذر ۱۴۰۵", distinctStudentCount: 199, forms: month.forms.map((form, i) => ({ ...form, formStartAt: Date.parse("2026-11-10T00:00:00+03:30") / 1000, formEndAt: Date.parse("2026-11-27T18:00:00+03:30") / 1000, studentCount: i ? 90 : 110 })) }] }] })
  render(<InvoiceCreateModal {...props} />)
  selectAban1405()
  expect(await screen.findByText(/بیشترین مصرف ماهانه: ۰/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText("ماه شروع صورتحساب"), { target: { value: "9" } })
  expect(await screen.findByText(/بیشترین مصرف ماهانه: ۱۹۹/)).toBeInTheDocument()
  expect(screen.getAllByText(/۱۴۰۵\/۰۹\/۰۶/)).toHaveLength(2)
  expect(screen.getByText(/مشاور قراردادی 50/)).toBeInTheDocument()
  expect(screen.getByText("مهلت فعال")).toBeInTheDocument()
  expect(getBillingInvoicePreview).toHaveBeenLastCalledWith(expect.objectContaining({ jalaliMonth: "9" }))
})

test("switches customer type by label and arrow keys without submitting or clearing a repeated selection", async () => {
  const user = userEvent.setup()
  render(<InvoiceCreateModal {...props} />)
  const individual = screen.getByRole("radio", { name: "حقیقی" })
  const legal = screen.getByRole("radio", { name: "حقوقی" })
  expect(individual).toBeChecked()
  await user.click(legal)
  expect(legal).toBeChecked()
  expect(screen.queryByLabelText("کد ملی")).toBeNull()
  await user.type(screen.getByLabelText("نام شرکت"), "نمونه")
  await user.click(legal)
  expect(screen.getByLabelText("نام شرکت")).toHaveValue("نمونه")
  await user.keyboard("{ArrowRight}")
  expect(individual).toHaveFocus()
  expect(individual).toBeChecked()
  await user.click(legal)
  await user.click(individual)
  expect(screen.getByLabelText("کد ملی")).toBeEnabled()
  expect(createBillingInvoice).not.toHaveBeenCalled()
})

test("selects multiple advisers by name and keyboard, keeps capacity edits and submits the legal customer", async () => {
  const user = userEvent.setup()
  getBillingInvoicePreview.mockResolvedValueOnce({ ...preview, advisers: [
    preview.advisers[0], { ...preview.advisers[0], adviserId: 13, adviserName: "مشاور دوم" },
  ] })
  createBillingInvoice.mockResolvedValue({ id: 21 })
  render(<InvoiceCreateModal {...props} allowOverrides />)
  selectAban1405()
  await user.click(await screen.findByText("مریم احمدی"))
  const first = screen.getByRole("checkbox", { name: "انتخاب مریم احمدی" })
  expect(first).toBeChecked()
  await user.keyboard(" ")
  expect(first).not.toBeChecked()
  await user.keyboard("{Enter}")
  await user.click(screen.getByText("مشاور دوم"))
  expect(screen.getByRole("checkbox", { name: "انتخاب مشاور دوم" })).toBeChecked()
  const capacity = screen.getAllByLabelText("ظرفیت دوره")[0]
  await user.clear(capacity)
  await user.type(capacity, "250")
  expect(first).toBeChecked()
  await user.click(screen.getByRole("switch", { name: /قیمت‌گذاری دستی/ }))
  expect(screen.getAllByLabelText("مبلغ دستی کل دوره (تومان)")).toHaveLength(2)
  await user.click(screen.getByText("حقوقی"))
  await user.type(screen.getByLabelText("نام شرکت"), "نمونه")
  await user.type(screen.getByLabelText("شناسه ملی"), "12345678901")
  expect(createBillingInvoice).not.toHaveBeenCalled()
  await user.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  expect(createBillingInvoice).toHaveBeenCalledWith(expect.objectContaining({
    customerType: "legal", customerSnapshot: expect.objectContaining({ companyName: "نمونه", nationalCode: "12345678901" }),
    advisers: [{ adviserId: 12, targetStudentCapacity: 250 }, { adviserId: 13, targetStudentCapacity: 240 }],
  }))
})

test("locks the base amount switch while creating the invoice", async () => {
  let finish
  createBillingInvoice.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  render(<InvoiceCreateModal {...props} />)
  await prepareValidInvoice()
  const baseSwitch = screen.getByRole("switch", { name: /محاسبه مبلغ ظرفیت پایه هر مشاور/ })
  fireEvent.click(screen.getByRole("button", { name: "صدور فاکتور" }))
  expect(baseSwitch).toBeDisabled()
  fireEvent.click(baseSwitch)
  expect(baseSwitch).toBeChecked()
  finish({ id: 21 })
  await waitFor(() => expect(baseSwitch).toBeEnabled())
})
