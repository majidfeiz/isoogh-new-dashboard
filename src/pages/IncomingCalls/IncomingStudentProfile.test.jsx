import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { Link, MemoryRouter, Route, Routes } from "react-router-dom"
import ProtectedRoute from "../../components/Access/ProtectedRoute.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getIncomingStudents, getIncomingCalls, getIncomingStudentProfile, getIncomingStudentTimeline, getIncomingStudentSupporterForms } from "../../services/incomingCallService.jsx"
import IncomingStudents from "./IncomingStudents.jsx"
import IncomingCallList from "./IncomingCallList.jsx"
import IncomingStudentProfile from "./IncomingStudentProfile.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)
jest.mock("../../components/Common/SchoolSelect.jsx", () => {
  const Picker = ({ onChange }) => <button onClick={() => onChange({ target: { value: "14" } })}>انتخاب مدرسه</button>
  Picker.propTypes = { onChange: require("prop-types").func }
  return Picker
})
jest.mock("../../services/supportFormService.jsx", () => ({ getSupportForms: jest.fn() }))
jest.mock("react-multi-date-picker", () => ({ __esModule: true, default: () => null }))
jest.mock("../../services/incomingCallService.jsx", () => ({
  getIncomingStudents: jest.fn(), getIncomingCalls: jest.fn(), getIncomingStudentProfile: jest.fn(),
  getIncomingStudentTimeline: jest.fn(), getIncomingStudentSupporterForms: jest.fn(),
  incomingCallErrorMessage: () => "خطا",
}))

const profilePath = "/incoming-calls/students/27?schoolId=14"
const grant = (...permissions) => useAuth.mockReturnValue({
  setSelectedSchoolId: jest.fn(), user: { id: 8, roles: ["admin"] }, hasPermission: key => permissions.includes(key),
})
const openPage = (path = profilePath) => render(<MemoryRouter initialEntries={[path]}>
  <Link to="/incoming-calls/students/27?schoolId=15">مدرسه بعدی</Link>
  <Routes>
    <Route path="/incoming-calls" element={<IncomingCallList />} />
    <Route path="/incoming-calls/students/:id" element={<ProtectedRoute permission="students.show"><IncomingStudentProfile /></ProtectedRoute>} />
    <Route path="/403" element={<div>مسیر ممنوع</div>} />
  </Routes>
</MemoryRouter>)

beforeEach(() => {
  jest.clearAllMocks()
  grant("students.show", "incoming-calls.timeline.show")
  getIncomingCalls.mockResolvedValue({
    items: [{ id: 5, school: { id: 14 }, student: { id: 27, user_id: 88, name: "دانش‌آموز نمونه" } }],
    pagination: { total: 1, page: 1, limit: 20 },
  })
  getIncomingStudentProfile.mockResolvedValue({
    student: { id: 27, user: { name: "نام پرونده", username: "test-user", phone: "0912", ssn: "001" } },
    incomingCalls: [{ id: 1, started_at: "2026-12-18T08:30:00Z", created_at: "2026-12-18T08:31:00Z",
      ended_at: "2026-12-18T08:32:00Z", duration_seconds: 0, src: "021", dst: "400", result: "پیگیری", note: "یادداشت نمونه", status: "answered" }],
  })
})

test("report opens the profile with students.show alone and never exposes timeline data", async () => {
  grant("students.show")
  openPage("/incoming-calls")
  fireEvent.click(await screen.findByRole("link", { name: "دانش‌آموز نمونه" }))
  await screen.findByText("نام پرونده")
  expect(getIncomingStudentProfile).toHaveBeenCalledWith("27", "14", expect.any(AbortSignal))
  for (const text of ["test-user", "0912", "001"]) expect(screen.getByText(text)).toBeInTheDocument()
  for (const text of ["خط زمانی", "فرم‌های تماس پشتیبان", "021"]) expect(screen.queryByText(text)).toBeNull()
  expect(getIncomingStudentTimeline).not.toHaveBeenCalled()
  expect(getIncomingStudentSupporterForms).not.toHaveBeenCalled()
})

test("without students.show the name is plain text and direct navigation stops before GET", async () => {
  grant("students.index")
  const report = openPage("/incoming-calls")
  await screen.findByText("دانش‌آموز نمونه")
  expect(screen.queryByRole("link", { name: "دانش‌آموز نمونه" })).toBeNull()
  report.unmount()
  openPage()
  await screen.findByText("مسیر ممنوع")
  expect(getIncomingStudentProfile).not.toHaveBeenCalled()
})

test("timeline uses profile until refreshed and survives forbidden forms", async () => {
  getIncomingStudentSupporterForms.mockRejectedValueOnce({ response: { status: 403 } })
  getIncomingStudentTimeline.mockResolvedValueOnce({ items: [{ id: 2, src: "تازه" }] })
  openPage()
  await screen.findByText("021")
  for (const time of [/۱۲:۰۰/, /۱۲:۰۱/, /۱۲:۰۲/, /00:00:00/]) expect(screen.getByText(time)).toBeInTheDocument()
  expect(getIncomingStudentTimeline).not.toHaveBeenCalled()
  expect(getIncomingStudentSupporterForms).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText("فرم‌های تماس پشتیبان"))
  await screen.findByText(/اجازه مشاهده این بخش/)
  expect(screen.getByText("نام پرونده")).toBeInTheDocument()
  fireEvent.click(screen.getByText("خط زمانی"))
  expect(screen.getByText("021")).toBeInTheDocument()
  fireEvent.click(screen.getByText("بازخوانی"))
  await screen.findByText("تازه")
  expect(getIncomingStudentTimeline).toHaveBeenCalledWith("27", "14", expect.any(AbortSignal))
})

test("shows submittedByName, string question and option ids on demand", async () => {
  getIncomingStudentSupporterForms.mockResolvedValueOnce({ items: [{
    answerSessionId: "uuid", submittedAt: "2026-12-18T08:30:00Z", submittedByName: "ثبت‌کننده نمونه",
    callerPhone: "021111", incomingCallId: 7, answers: [{ question: "عنوان سؤال", answer: "پاسخ نمونه", answerIds: [17] }],
  }] })
  openPage()
  fireEvent.click(await screen.findByText("فرم‌های تماس پشتیبان"))
  await screen.findByText(/ثبت‌کننده نمونه/)
  for (const text of ["عنوان سؤال", "پاسخ نمونه", "شناسه گزینه: 17", "021111", "uuid"]) expect(screen.getByText(text)).toBeInTheDocument()
  expect(getIncomingStudentSupporterForms).toHaveBeenCalledWith("27", "14", expect.any(AbortSignal))
})

test("changing school aborts pending requests and removes old data", async () => {
  getIncomingStudentSupporterForms.mockReturnValueOnce(new Promise(() => {}))
  openPage()
  fireEvent.click(await screen.findByText("فرم‌های تماس پشتیبان"))
  const signal = getIncomingStudentSupporterForms.mock.calls[0][2]
  getIncomingStudentProfile.mockResolvedValueOnce({ student: { id: 27 } })
  fireEvent.click(screen.getByText("مدرسه بعدی"))
  await waitFor(() => expect(signal.aborted).toBe(true))
  expect(getIncomingStudentProfile).toHaveBeenLastCalledWith("27", "15", expect.any(AbortSignal))
  expect(screen.queryByText("نام پرونده")).toBeNull()
  await screen.findByText("رویدادی ثبت نشده است.")
})

test.each(["27", "0?schoolId=14", "27?schoolId=-2"])("rejects invalid scope %s", suffix => {
  openPage("/incoming-calls/students/" + suffix)
  expect(screen.getByText(/نامعتبر/)).toBeInTheDocument()
  expect(getIncomingStudentProfile).not.toHaveBeenCalled()
})

test.each([[403, /اجازه مشاهده پرونده/], [404, /در این مجموعه یافت نشد/]])("profile error %s stays local", async (status, message) => {
  getIncomingStudentProfile.mockRejectedValueOnce({ response: { status } })
  openPage()
  await screen.findByText(message)
  expect(screen.queryByText("مسیر ممنوع")).toBeNull()
  fireEvent.click(screen.getByText("تلاش مجدد"))
  await screen.findByText("نام پرونده")
})

test.each([true, false])("student list links valid student ids only with show permission (%s)", async allowed => {
  grant("students.index", allowed ? "students.show" : "incoming-calls.index")
  getIncomingStudents.mockResolvedValueOnce({
    items: [{ id: 27, user_id: 88, name: "نمونه" }, { id: 0, user_id: 90, name: "نامعتبر" }],
    pagination: { page: 1, total: 2, limit: 15 },
  })
  render(<MemoryRouter><IncomingStudents /></MemoryRouter>)
  fireEvent.click(screen.getByText("انتخاب مدرسه"))
  await screen.findByText("نمونه")
  const link = screen.queryByRole("link", { name: "نمونه" })
  if (allowed) expect(link).toHaveAttribute("href", profilePath)
  else expect(link).toBeNull()
  expect(screen.queryByRole("link", { name: "نامعتبر" })).toBeNull()
})
