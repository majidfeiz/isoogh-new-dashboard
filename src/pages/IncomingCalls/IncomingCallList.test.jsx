/* eslint-env jest */
import React from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import IncomingCallList from "./IncomingCallList.jsx"
import { getIncomingCalls, exportIncomingCalls, saveIncomingCallsExport } from "../../services/incomingCallService.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getSupportForms } from "../../services/supportFormService.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn(() => ({ hasPermission: () => false })) }))
jest.mock("../../services/incomingCallService.jsx", () => ({
  getIncomingCalls: jest.fn(),
  getIncomingSupportForms: jest.fn().mockResolvedValue({ items: [] }),
  exportIncomingCalls: jest.fn(),
  saveIncomingCallsExport: jest.fn(),
  incomingCallErrorMessage: jest.fn(() => "خطا"),
}))
jest.mock("../../services/supportFormService.jsx", () => ({ getSupportForms: jest.fn() }))
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)
jest.mock("../../services/schoolService.jsx", () => ({ getSchools: jest.fn() }))
jest.mock("./IncomingCallsCommon.jsx", () => {
  const SchoolPicker = ({ onChange }) => <button onClick={() => onChange("146")}>مجموعه</button>
  SchoolPicker.propTypes = { onChange: require("prop-types").func.isRequired }
  return {
    SchoolPicker,
    RequestState: () => null,
    formatDuration: jest.requireActual("./IncomingCallsCommon.jsx").formatDuration,
    formatDateTime: jest.requireActual("./IncomingCallsCommon.jsx").formatDateTime,
  }
})
jest.mock("react-multi-date-picker", () => ({
  __esModule: true,
  default: () => null,
  DateObject: class DateObject {},
}))

beforeEach(() => { useAuth.mockReturnValue({ hasPermission: () => false }) })

test("renders incoming CDR values and audio file URL", async () => {
  getSupportForms.mockResolvedValue({ items: [] })
  getIncomingCalls.mockResolvedValue({
    items: [{
      id: 7,
      callerNumber: "wrong",
      src: "09120000000",
      school: { name: "مجموعه نمونه" },
      isUnknownCaller: true,
      destination: "100",
      status: "routing",
      cdr: { type: "incoming", disposition: "ANSWERED" },
      durationSeconds: 42,
      startedAt: "2026-12-18T08:30:00Z",
      endedAt: "2026-12-18T09:30:00Z",
      student: null,
      adviser: null,
      supporter: null,
      supportForm: { title: "فرم مشاور" },
      incomingSupportForm: null,
      audioFiles: [{ id: 11, name: "incoming.mp3", url: "https://files.example/incoming.mp3" }],
    }],
    pagination: { page: 1, limit: 20, total: 1, lastPage: 1 },
  })
  render(<MemoryRouter initialEntries={["/incoming-calls?schoolId=94&page=3&adviserName=Ali"]}><IncomingCallList /></MemoryRouter>)
  expect(await screen.findByText("پاسخ داده‌شده")).toBeInTheDocument()
  expect(screen.getByText("مجموعه نمونه")).toBeInTheDocument()
  expect(screen.queryByText("فرم مشاور")).toBeNull()
  expect(screen.getByText("ثبت نشده")).toBeInTheDocument()
  expect(screen.getByText("شناسایی نشده")).toBeInTheDocument()
  expect(screen.getByText("09120000000")).toBeInTheDocument()
  expect(screen.getByText("00:00:42")).toBeInTheDocument()
  expect(screen.getByText(/۱۲:۰۰/)).toBeInTheDocument()
  expect(screen.getByText(/۱۳:۰۰/)).toBeInTheDocument()
  fireEvent.keyDown(screen.getByLabelText("نتیجه تماس"), { key: "ArrowDown", code: "ArrowDown" })
  fireEvent.click(screen.getByText("اشغال"))
  await waitFor(() => expect(getIncomingCalls).toHaveBeenLastCalledWith(expect.objectContaining({ schoolId: "94", page: 1, disposition: "BUSY", adviserName: "Ali" })))
  const audio = await screen.findByLabelText("incoming.mp3")
  expect(audio).toHaveAttribute("src", "https://files.example/incoming.mp3")
  expect(screen.getByRole("link", { name: "دانلود incoming.mp3" })).toHaveAttribute("href", "https://files.example/incoming.mp3")
  await waitFor(() => expect(getIncomingCalls).toHaveBeenCalledWith(expect.objectContaining({ schoolId: "94", sortBy: "startedAt", sortOrder: "DESC" })))
})

test.each([["admin", true], ["manager", false], ["super_manager", false]])("only admin loads report without school (%s)", async (role, shouldLoad) => {
  getIncomingCalls.mockClear()
  useAuth.mockReturnValue({ user: { roles: [role] }, hasPermission: () => false })
  getIncomingCalls.mockResolvedValue({ items: [], pagination: { page: 1, limit: 20, total: 0 } })
  render(<MemoryRouter initialEntries={["/incoming-calls?disposition=ANSWERED"]}><IncomingCallList /></MemoryRouter>)
  if (shouldLoad) await waitFor(() => expect(getIncomingCalls).toHaveBeenCalledWith(expect.objectContaining({ allSchools: true, schoolId: "", disposition: "ANSWERED" })))
  else { expect(screen.getByText("مجموعه را انتخاب کنید.")).toBeInTheDocument(); expect(getIncomingCalls).not.toHaveBeenCalled() }
})

test("admin gets the summary, zero durations and multiple recordings without per-row requests", async () => {
  getIncomingCalls.mockClear()
  useAuth.mockReturnValue({ user: { roles: ["admin"] }, hasPermission: key => key === "students.show" })
  getIncomingCalls.mockResolvedValue({
    items: [{
      id: 8, school: { id: 94, name: "مدرسه" }, disposition: "ANSWERED",
      student: { id: 12, name: "سارا", ssn: "001", phone: "0912", username: "sara" },
      supporter: { name: "علی", username: "ali", phone: "0935" }, adviser: { name: "مریم" },
      incomingSupportForm: { title: "پیگیری تماس", submittedAt: "2026-12-18T08:30:00Z", answerSessionId: "session" },
      durationSeconds: 0, cdr: { waitSeconds: 3661 }, src: "0911", dst: "021",
      result: "پیگیری شد", note: "یادداشت تست",
      audioFiles: ["a", "b"].map(name => ({ name, url: "/" + name })),
    }, {
      id: 9, schoolId: 94, student: { id: 0, name: "بدون پرونده" }, disposition: "ANSWERED",
      cdr: { waitSeconds: 0, record: "/private.wav" }, audioFiles: [],
    }],
    pagination: { page: 1, limit: 20, total: 2 },
  })
  render(<MemoryRouter initialEntries={["/incoming-calls?disposition=ANSWERED"]}><IncomingCallList /></MemoryRouter>)
  expect(await screen.findByText("پیگیری تماس")).toBeInTheDocument()
  expect(getIncomingCalls).toHaveBeenCalledTimes(1)
  expect(getIncomingCalls).toHaveBeenCalledWith(expect.objectContaining({
    allSchools: true, page: 1, limit: 20, disposition: "ANSWERED", sortBy: "startedAt", sortOrder: "DESC",
  }))
  expect(screen.getByText(/۱۲:۰۰/)).toBeInTheDocument()
  expect(screen.getByRole("link", { name: "سارا" })).toHaveAttribute("href", "/incoming-calls/students/12?schoolId=94")
  expect(screen.queryByRole("link", { name: "بدون پرونده" })).toBeNull()
  expect(screen.getAllByText("00:00:00")).toHaveLength(2)
  expect(screen.getByText("01:01:01")).toBeInTheDocument()
  expect(screen.getByText("فایل در دسترس نیست")).toBeInTheDocument()
  expect(document.querySelectorAll("audio")).toHaveLength(2)
  for (const name of ["a", "b"]) {
    const player = screen.getByLabelText(name)
    expect(player).toHaveAttribute("controls")
    expect(player).toHaveAttribute("preload", "none")
    expect(player).toHaveAttribute("src", "/" + name)
  }
  fireEvent.click(screen.getAllByText("جزئیات تماس")[0])
  for (const text of ["ali", "0935", "0912", "0911", "021", "مریم", "علی"]) expect(screen.getByText(text)).toBeInTheDocument()
  expect(screen.getByText(/پیگیری شد/)).toBeInTheDocument()
  expect(screen.getByText(/یادداشت تست/)).toBeInTheDocument()
})

test("refreshes only the selected school after form submission", async () => {
  getIncomingCalls.mockClear()
  getIncomingCalls.mockResolvedValue({ items: [], pagination: { total: 0 } })
  render(<MemoryRouter initialEntries={["/incoming-calls?schoolId=94&formId=6&page=2"]}><IncomingCallList /></MemoryRouter>)
  await waitFor(() => expect(getIncomingCalls).toHaveBeenCalledTimes(1))
  const notify = schoolId => act(async () => {
    window.dispatchEvent(new CustomEvent("incoming-calls:submitted", { detail: { schoolId } }))
  })
  await notify(95)
  expect(getIncomingCalls).toHaveBeenCalledTimes(1)
  await notify(94)
  expect(getIncomingCalls).toHaveBeenCalledTimes(2)
  expect(getIncomingCalls).toHaveBeenLastCalledWith(expect.objectContaining({ schoolId: "94", page: 2, formId: "6" }))
})

test.each([[true, true], [true, false], [true, "true"], [false, true]])("admin report view needs permission %s independently of canEdit %s", async (allowed, canEdit) => {
  const session = "550e8400-e29b-41d4-a716-446655440000"
  const incomingSupportForm = { title: "فرم ثبت‌شده", answerSessionId: session, canEdit }
  useAuth.mockReturnValue({ user: { roles: ["admin"] }, hasPermission: key => allowed && key === "incoming-calls.result.update" })
  getIncomingCalls.mockResolvedValue({ items: [
    { id: 71, school: { id: 146 }, incomingSupportForm },
    { id: 72, school: { id: 146 }, incomingSupportForm: null, supportForm: incomingSupportForm },
    { id: 73, incomingSupportForm },
    { id: 74, schoolId: 146, incomingSupportForm: { ...incomingSupportForm, answerSessionId: "" } },
    { id: 0, schoolId: 146, incomingSupportForm },
  ], pagination: { page: 1, total: 5, limit: 20 } })
  render(<MemoryRouter><IncomingCallList /></MemoryRouter>)
  await screen.findByText("ثبت نشده")
  expect(screen.queryByRole("link", { name: "مشاهده و ویرایش" })).toBeNull()
  const links = screen.queryAllByRole("link", { name: "مشاهده" })
  expect(links).toHaveLength(allowed ? 1 : 0)
  if (links.length) expect(links[0]).toHaveAttribute("href", "/incoming-calls/my-submissions?schoolId=146&callId=71&session=" + session)
})

test.each([
  ["manager", false, "مشاهده"],
  ["supporter", true, "مشاهده و ویرایش"],
  ["supporter", false, null],
  ["supporter", undefined, null],
])("scoped report link for %s with canEdit=%s", async (role, canEdit, label) => {
  useAuth.mockReturnValue({ user: { roles: [{ name: role }] }, hasPermission: key => key === "incoming-calls.result.update" })
  const answerSessionId = "550e8400-e29b-41d4-a716-446655440000"
  getIncomingCalls.mockResolvedValue({
    items: [{ id: 71, school: { id: 146 }, incomingSupportForm: { title: "فرم نمونه", answerSessionId, canEdit } }],
    pagination: { page: 1, total: 1, limit: 20 },
  })
  render(<MemoryRouter initialEntries={["/incoming-calls?schoolId=146"]}><IncomingCallList /></MemoryRouter>)
  await screen.findByText("فرم نمونه")
  if (label) expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", "/incoming-calls/my-submissions?schoolId=146&callId=71&session=" + answerSessionId)
  else expect(screen.queryByRole("link")).toBeNull()
})

test("phone-only calls are labeled without a missing submission warning", async () => {
  getSupportForms.mockResolvedValue({ items: [] })
  getIncomingCalls.mockResolvedValue({
    items: [{ id: 12, phoneOnly: true, incomingSupportForm: null }],
    pagination: { page: 1, limit: 20, total: 1, lastPage: 1 },
  })
  render(<MemoryRouter initialEntries={["/incoming-calls?schoolId=94"]}><IncomingCallList /></MemoryRouter>)
  await screen.findByText("تلفنی، بدون فرم")
  expect(screen.queryByText("ثبت نشده")).toBeNull()
})

test.each(["CSV", "Excel"])("does not save a late %s after changing schools", async format => {
  useAuth.mockReturnValue({ user: { id: 8, roles: ["manager"] }, hasPermission: () => true })
  getIncomingCalls.mockResolvedValue({ items: [], pagination: { page: 1, total: 0, lastPage: 1 } })
  let finish
  exportIncomingCalls.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  render(<MemoryRouter initialEntries={["/incoming-calls?schoolId=94"]}><IncomingCallList /></MemoryRouter>)
  fireEvent.click(screen.getByRole("button", { name: "خروجی " + format }))
  const { signal, schoolId } = exportIncomingCalls.mock.calls[0][1]
  expect(schoolId).toBe("94")
  fireEvent.click(screen.getByRole("button", { name: "مجموعه" }))
  await waitFor(() => expect(getIncomingCalls).toHaveBeenLastCalledWith(expect.objectContaining({ schoolId: "146" })))
  expect(signal.aborted).toBe(true)
  await act(async () => finish({ filename: "old" }))
  expect(saveIncomingCallsExport).not.toHaveBeenCalled()
})

test.each(["incoming-calls.index", "incoming-calls.export"])("one grant alone cannot export (%s)", async grant => {
  useAuth.mockReturnValue({ user: { id: 8 }, hasPermission: key => key === grant })
  getIncomingCalls.mockResolvedValue({ items: [], pagination: { page: 1, total: 0, lastPage: 1 } })
  render(<MemoryRouter initialEntries={["/incoming-calls?schoolId=94"]}><IncomingCallList /></MemoryRouter>)
  await waitFor(() => expect(getIncomingCalls).toHaveBeenCalled())
  expect(screen.queryByRole("button", { name: /خروجی/ })).toBeNull()
})

test("late results from the previous school cannot replace the selected report", async () => {
  const page = src => ({ items: [{ id: 1, src }], pagination: { page: 1, total: 1, lastPage: 1 } })
  let finish
  getIncomingCalls.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    .mockResolvedValue(page("09120000146"))
  render(<MemoryRouter initialEntries={["/incoming-calls?schoolId=94"]}><IncomingCallList /></MemoryRouter>)
  const { signal } = getIncomingCalls.mock.calls[0][0]
  fireEvent.click(screen.getByRole("button", { name: "مجموعه" }))
  expect(await screen.findByText("09120000146")).toBeInTheDocument()
  await act(async () => finish(page("09120000094")))
  expect(signal.aborted).toBe(true)
  expect(screen.queryByText("09120000094")).toBeNull()
  expect(screen.getByText("09120000146")).toBeInTheDocument()
})
