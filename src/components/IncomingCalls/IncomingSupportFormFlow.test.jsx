import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import IncomingSupportFormFlow from "./IncomingSupportFormFlow.jsx";
import { getIncomingStudents, getIncomingSupportForm, getIncomingSupportForms, submitIncomingSupportForm } from "../../services/incomingCallService.jsx";

jest.mock("react-select", () => (props) => <div><input aria-label={props.inputId || "searchable-select"} placeholder={props.placeholder} onChange={(event) => props.onInputChange?.(event.target.value, { action: "input-change" })}/>{(props.options || []).map((option) => <button key={option.value} onClick={() => props.onChange?.(option)}>{props.formatOptionLabel ? props.formatOptionLabel(option) : option.label}</button>)}</div>);
jest.mock("../../services/incomingCallService.jsx", () => ({
  createIncomingStudent: jest.fn(), getIncomingStudents: jest.fn(), getIncomingSupportForm: jest.fn(), getIncomingSupportForms: jest.fn(), incomingCallErrorMessage: (error) => error?.response?.data?.message || "خطا", submitIncomingSupportForm: jest.fn(),
}));

const form = { id: 4, title: "فرم تماس", questions: [{ id: 7, question: "موضوع چیست؟", type: 0, required: true, rtl: true, options: [] }] };
test("انتخاب دوباره پیش‌فرض خلاصه و سپس دانش‌آموز پاسخ‌ها را حفظ می‌کند", async () => {
  getIncomingSupportForms.mockResolvedValue({ items: [{ id: 4, title: "فرم تماس", isDefault: true }] });
  getIncomingStudents.mockResolvedValue({ items: [{ id: 21, name: "دانش‌آموز تست" }] });
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: null }} schoolId={94}/>);
  const answer = await screen.findByLabelText(/موضوع چیست/);
  fireEvent.change(answer, { target: { value: "پاسخ محفوظ" } });
  fireEvent.click(screen.getByText("فرم تماس (پیش‌فرض)"));
  fireEvent.change(screen.getByLabelText("incoming-student-search"), { target: { value: "تست" } });
  fireEvent.click(await screen.findByText("دانش‌آموز تست"));
  expect(screen.getByLabelText(/موضوع چیست/)).toHaveValue("پاسخ محفوظ");
});
test("گزینه رادیویی با کلیک و کیبورد انتخاب می‌شود", async () => {
  const choiceForm = { ...form, questions: [{ id: 7, question: "انتخاب", type: 1, multi_choice: false, options: [{ id: 31, answer: "گزینه اول" }, { id: 32, answer: "گزینه دوم" }] }] };
  getIncomingSupportForm.mockResolvedValue({ form: choiceForm });
  getIncomingSupportForms.mockResolvedValue({ items: [choiceForm] });
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94}/>);
  const choices = await screen.findAllByRole("radio");
  fireEvent.click(choices[0]);
  expect(choices[0]).toHaveAttribute("aria-checked", "true");
  fireEvent.keyDown(choices[1], { key: " " });
  expect(choices[1]).toHaveAttribute("aria-checked", "true");
  expect(choices[0]).toHaveAttribute("aria-checked", "false");
});
beforeEach(() => { jest.clearAllMocks(); getIncomingSupportForm.mockResolvedValue({ form }); getIncomingSupportForms.mockResolvedValue({ items: [{ ...form, isDefault: true }], pagination: { page: 1, limit: 20, total: 1, lastPage: 1 } }); });

test("تماس شناخته‌شده دانش‌آموز را انتخاب و ثبت نهایی را اتمیک ارسال می‌کند", async () => {
  submitIncomingSupportForm.mockResolvedValue({ answerSessionId: 9, incomingCallId: 71, studentId: 12 });
  render(<IncomingSupportFormFlow call={{ callId: 71, src: "021" }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94}/>);
  expect(await screen.findByText(/دانش‌آموز انتخاب‌شده/)).toHaveTextContent("علی");
  fireEvent.change(screen.getByLabelText("نتیجه تماس"), { target: { value: "پیگیری شد" } });
  fireEvent.change(screen.getByLabelText(/موضوع چیست/), { target: { value: "پاسخ" } });
  fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"));
  await waitFor(() => expect(submitIncomingSupportForm).toHaveBeenCalledWith(71, expect.objectContaining({ schoolId: 94, studentId: 12, supportFormId: 4, result: "پیگیری شد", answers: [{ questionId: 7, answer: "پاسخ", answerIds: [] }] })));
});

test("فرم پیش‌فرض ابتدا انتخاب است و پشتیبان می‌تواند فرم دیگری را انتخاب کند", async () => {
  const second = { id: 8, title: "فرم فروش", questions: [{ id: 9, question: "محصول؟", type: 0, required: false, rtl: true, options: [] }] };
  getIncomingSupportForms.mockResolvedValue({ items: [{ ...form, isDefault: true }, second] });
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94}/>);
  expect(await screen.findByText("فرم تماس (پیش‌فرض)")).toBeInTheDocument();
  fireEvent.click(screen.getByText("فرم فروش"));
  expect(await screen.findByLabelText(/محصول/)).toBeInTheDocument();
});

test("تماس ناشناس فقط با انتخاب دانش‌آموز ادامه می‌یابد و دکمه ایجاد ندارد", async () => {
  render(<IncomingSupportFormFlow call={{ callId: 71, src: "021" }} profile={{ student: null }} schoolId={94} canCreateStudent/>);
  expect(await screen.findByText("برای ادامه، انتخاب دانش‌آموز الزامی است.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /ایجاد دانش‌آموز|ثبت نام|ثبت‌نام/ })).not.toBeInTheDocument();
  expect(screen.getByText("ثبت نهایی فرم و نتیجه تماس")).toBeDisabled();
});

test("نتیجه جستجو نام و کدملی و شماره دفترچه تلفن را نشان می‌دهد و برای نام خالی از کد fallback می‌کند", async () => {
  getIncomingStudents.mockResolvedValue({ items: [{ id: 21, code: "ST-21", name: null, ssn: "0012345678", username: null, phone: "09120000000", contactPhones: ["02112345678"] }] });
  render(<IncomingSupportFormFlow call={{ callId: 71, src: "021" }} profile={{ student: null }} schoolId={94}/>);
  fireEvent.change(await screen.findByLabelText("incoming-student-search"), { target: { value: "001" } });
  expect(await screen.findByText("ST-21", {}, { timeout: 1500 })).toBeInTheDocument();
  expect(screen.getByText(/کد ملی: 0012345678/)).toBeInTheDocument();
  expect(screen.getByText(/02112345678/)).toBeInTheDocument();
});

test("required answer را مشخص و تعارض ثبت تکراری را refresh می‌کند", async () => {
  const conflict = jest.fn();
  submitIncomingSupportForm.mockRejectedValueOnce({ response: { status: 422, data: { code: "INCOMING_SUPPORT_FORM_REQUIRED_ANSWERS", message: "پاسخ اجباری است", questionIds: [7] } } }).mockRejectedValueOnce({ response: { status: 409, data: { message: "duplicate" } } });
  render(<IncomingSupportFormFlow call={{ callId: 71 }} profile={{ student: { id: 12, name: "علی" } }} schoolId={94} onConflict={conflict}/>);
  await screen.findByText(/دانش‌آموز انتخاب‌شده/); fireEvent.change(screen.getByLabelText("نتیجه تماس"), { target: { value: "پیگیری" } }); fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"));
  expect(await screen.findByText("پاسخ این سؤال الزامی است.")).toBeInTheDocument();
  fireEvent.click(screen.getByText("ثبت نهایی فرم و نتیجه تماس"));
  await waitFor(() => expect(conflict).toHaveBeenCalled());
});
