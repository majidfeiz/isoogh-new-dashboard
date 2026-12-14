import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MyIncomingSubmissions from "./MyIncomingSubmissions.jsx";
import { getMyIncomingSubmissions, getMyIncomingSubmission, updateMyIncomingSubmission } from "../../services/incomingCallService.jsx";
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ user: { id: 7 } }) }));
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null);
jest.mock("../../components/Common/Paginations.jsx", () => () => null);
jest.mock("./IncomingCallsCommon.jsx", () => ({ SchoolPicker: ({ onChange }) => <button onClick={() => onChange("147")}>تغییر مدرسه</button>, RequestState: ({ error }) => <div>{error}</div>, formatDateTime: (value) => value }));
jest.mock("../../services/incomingCallService.jsx", () => ({ getMyIncomingSubmissions: jest.fn(), getMyIncomingSubmission: jest.fn(), updateMyIncomingSubmission: jest.fn(), incomingCallErrorMessage: () => "خطای ثبت" }));
beforeEach(() => {
  getMyIncomingSubmissions.mockResolvedValue({ items: [{ answerSessionId: 9, incomingCallId: 71, studentId: 12, supportFormId: 4, submittedAt: "today" }], pagination: { page: 1, limit: 20, total: 1 } });
  getMyIncomingSubmission.mockResolvedValue([{ questionId: 3, question: { id: 3, title: "موضوع", type: 0, required: false, options: [] }, answer: "قدیمی", answerIds: [] }]);
  updateMyIncomingSubmission.mockResolvedValue({});
});
test("filters by call and saves changed answers then reloads detail and list", async () => {
  render(<MemoryRouter initialEntries={["/incoming-calls/my-submissions?schoolId=146&callId=71"]}><MyIncomingSubmissions /></MemoryRouter>);
  fireEvent.click(await screen.findByText("مشاهده و ویرایش"));
  fireEvent.change(await screen.findByLabelText("موضوع"), { target: { value: "جدید" } });
  fireEvent.click(screen.getByText("ذخیره تغییرات"));
  await waitFor(() => expect(updateMyIncomingSubmission).toHaveBeenCalledWith(9, "146", [{ questionId: 3, answer: "جدید", answerIds: [] }]));
  await waitFor(() => expect(getMyIncomingSubmission).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(getMyIncomingSubmissions).toHaveBeenCalledTimes(2));
  expect(getMyIncomingSubmissions).toHaveBeenCalledWith(expect.objectContaining({ callId: "71", schoolId: "146" }));
  fireEvent.click(screen.getByText("بستن"));
  fireEvent.click(screen.getByText("تغییر مدرسه"));
  expect(screen.queryByText("مشاهده و ویرایش")).not.toBeInTheDocument();
});
test.each([403, 404])("shows access error without answers (%s)", async (status) => {
  getMyIncomingSubmission.mockRejectedValue({ response: { status } });
  render(<MemoryRouter initialEntries={["/?schoolId=146"]}><MyIncomingSubmissions /></MemoryRouter>);
  fireEvent.click(await screen.findByText("مشاهده و ویرایش"));
  expect(await screen.findByText(/پاسخ‌نامه در دسترس نیست/)).toBeInTheDocument();
  expect(screen.getByText("ذخیره تغییرات")).toBeDisabled();
});
