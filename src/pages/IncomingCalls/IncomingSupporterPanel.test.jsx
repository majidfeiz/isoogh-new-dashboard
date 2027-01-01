/* eslint-env jest */
import { toast } from "react-toastify"
import { io } from "socket.io-client"
import IncomingCallRealtime from "../../components/IncomingCalls/IncomingCallRealtime.jsx"
import React from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import IncomingSupporterPanel from "./IncomingSupporterPanel.jsx"
import { currentIncomingCall, endOwnIncomingCall, getIncomingAvailability, setIncomingAvailability, setIncomingPhoneAvailability } from "../../services/incomingCallService.jsx"

jest.mock("socket.io-client", () => ({ io: jest.fn() }))
jest.mock("../../helpers/authStorage.jsx", () => ({ getAccessToken: () => "test" }))
jest.mock("../../components/IncomingCalls/IncomingSupportFormFlow.jsx", () => function MockCallForm() { return <div>فرم تماس جاری</div> })
let mockUpdate = true
let mockSubscribe = true
const mockRefreshMe = jest.fn()
const mockSetSelectedSchoolId = jest.fn()
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({
  user: { id: 8 }, selectedSchoolId: "146",
  hasPermission: permission => ({
    "incoming-calls.availability.update": mockUpdate,
    "incoming-calls.realtime.subscribe": mockSubscribe,
    "incoming-calls.caller-profile.show": true,
  })[permission],
  refreshMe: mockRefreshMe,
  setSelectedSchoolId: mockSetSelectedSchoolId,
}) }))
jest.mock("../../services/incomingCallService.jsx", () => ({
  currentIncomingCall: jest.fn(), endOwnIncomingCall: jest.fn(),
  getIncomingAvailability: jest.fn(),
  setIncomingAvailability: jest.fn(),
  setIncomingPhoneAvailability: jest.fn(),
  getIncomingCallerProfile: async () => ({}),
  incomingCallErrorMessage: (error) => error?.response?.data?.message || "خطا",
}))
jest.mock("./IncomingCallsCommon.jsx", () => {
  const types = require("prop-types")
  const SchoolPicker = ({ value, onChange, disabled }) => <select aria-label="مجموعه" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}><option value="146">مدرسه</option><option value="147">مدرسه دوم</option></select>
  SchoolPicker.propTypes = { value: types.string, onChange: types.func, disabled: types.bool }
  return { SchoolPicker, formatDateTime: jest.fn(), formatDuration: jest.fn() }
})
jest.mock("react-toastify", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

beforeEach(() => {
  mockUpdate = true
  mockSubscribe = true
  jest.clearAllMocks()
  sessionStorage.setItem("incoming_calls_school_id", "146")
  window.fetch = jest.fn().mockResolvedValue({ ok: true })
  getIncomingAvailability.mockResolvedValue({ actorType: "consultant", schoolId: 146, isAvailable: true })
})

afterEach(() => sessionStorage.clear())

test("shows consultant availability but keeps effective receiving disabled until socket ACK", async () => {
  render(<MemoryRouter><IncomingSupporterPanel /></MemoryRouter>)
  const toggle = await screen.findByRole("switch", { name: /آماده دریافت تماس/ })

  expect(getIncomingAvailability).toHaveBeenCalledWith("146", expect.any(AbortSignal))
  expect(await screen.findByText("مشاور")).toBeInTheDocument()
  expect(screen.queryByText("دریافت تماس روی موبایل")).toBeNull()
  expect(toggle).toBeChecked()
  expect(toggle).toBeDisabled()
  expect(screen.getAllByText(/اتصال زنده برقرار نیست/).length).toBeGreaterThan(0)

  fireEvent(window, new CustomEvent("incoming-calls:connection", { detail: { schoolId: 146, status: "subscribed" } }))
  await waitFor(() => expect(toggle).toBeEnabled())
  expect(screen.getByText("آماده")).toBeInTheDocument()
})

test("sends the exact PATCH body through the service and blocks double submit", async () => {
  getIncomingAvailability.mockResolvedValue({ actorType: "consultant", schoolId: 146, isAvailable: false })
  let resolvePatch
  setIncomingAvailability.mockImplementation(() => new Promise((resolve) => { resolvePatch = resolve }))
  render(<MemoryRouter><IncomingSupporterPanel /></MemoryRouter>)
  const toggle = await screen.findByRole("switch", { name: /آماده دریافت تماس/ })
  fireEvent(window, new CustomEvent("incoming-calls:connection", { detail: { schoolId: 146, status: "subscribed" } }))
  await waitFor(() => expect(toggle).toBeEnabled())

  fireEvent.click(toggle)
  fireEvent.click(toggle)
  expect(setIncomingAvailability).toHaveBeenCalledTimes(1)
  expect(setIncomingAvailability).toHaveBeenCalledWith("146", true)
  expect(toggle).toBeDisabled()
  resolvePatch({ actorType: "consultant", schoolId: 146, isAvailable: true })
  await waitFor(() => expect(toggle).toBeChecked())
})

test("resets and refetches availability when school changes", async () => {
  getIncomingAvailability
    .mockResolvedValueOnce({ actorType: "consultant", schoolId: 146, isAvailable: false })
    .mockResolvedValueOnce({ actorType: "consultant", schoolId: 147, isAvailable: false })
  render(<MemoryRouter><IncomingSupporterPanel /></MemoryRouter>)
  await screen.findByRole("switch", { name: /آماده دریافت تماس/ })
  fireEvent.change(screen.getByRole("combobox", { name: "مجموعه" }), { target: { value: "147" } })
  await waitFor(() => expect(getIncomingAvailability).toHaveBeenLastCalledWith("147", expect.any(AbortSignal)))
  expect(mockSetSelectedSchoolId).toHaveBeenLastCalledWith("147")
})

const off = { actorType: "supporter", schoolId: 146, isAvailable: false, isPhoneAvailable: false }
const phone = { ...off, isPhoneAvailable: true }
const online = { ...off, isAvailable: true }
const start = "دریافت تماس روی موبایل"
const stop = "توقف دریافت تلفنی"
const show = () => render(<MemoryRouter><IncomingSupporterPanel /></MemoryRouter>)
const connection = status => fireEvent(window, new CustomEvent("incoming-calls:connection", { detail: { schoolId: 146, status } }))

test("phone works without socket permission, survives pagehide and remount and stops explicitly", async () => {
  mockSubscribe = false
  getIncomingAvailability.mockResolvedValueOnce(off).mockResolvedValue(phone)
  setIncomingPhoneAvailability.mockResolvedValueOnce(phone).mockResolvedValueOnce(off)
  const view = show()
  fireEvent.click(await screen.findByText(start))
  await screen.findByText(stop)
  expect(setIncomingPhoneAvailability).toHaveBeenCalledWith("146", true)
  connection("disconnected")
  expect(screen.getByText("دریافت تلفنی بدون فرم")).toBeInTheDocument()
  expect(screen.getByText(/حتی بعد از بستن صفحه/)).toBeInTheDocument()
  expect(screen.queryByText(/اتصال زنده/)).toBeNull()
  fireEvent(window, new Event("pagehide"))
  view.unmount()
  expect(window.fetch).not.toHaveBeenCalled()
  expect(setIncomingPhoneAvailability).toHaveBeenCalledTimes(1)
  show()
  fireEvent.click(await screen.findByText(stop))
  await screen.findByText(start)
  expect(setIncomingPhoneAvailability).toHaveBeenLastCalledWith("146", false)
  expect(setIncomingAvailability).not.toHaveBeenCalled()
})

test("one patch per transition, locks both controls, and cleans up online only once", async () => {
  getIncomingAvailability.mockResolvedValue(online)
  let finish
  setIncomingPhoneAvailability.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  setIncomingAvailability.mockResolvedValueOnce(online)
  const view = show()
  const button = await screen.findByText(start)
  connection("subscribed")
  const toggle = screen.getByRole("switch")
  fireEvent.click(button)
  expect(toggle).toBeDisabled()
  expect(button).toBeDisabled()
  fireEvent.click(button)
  expect(setIncomingPhoneAvailability).toHaveBeenCalledTimes(1)
  expect(setIncomingAvailability).not.toHaveBeenCalled()
  finish(phone)
  await screen.findByText(stop)
  expect(toggle).not.toBeChecked()
  fireEvent.click(toggle)
  await screen.findByText("آنلاین با فرم تماس")
  expect(setIncomingAvailability).toHaveBeenCalledTimes(1)
  expect(setIncomingAvailability).toHaveBeenCalledWith("146", true)
  expect(setIncomingPhoneAvailability).toHaveBeenCalledTimes(1)
  fireEvent(window, new Event("pagehide"))
  view.unmount()
  expect(window.fetch).toHaveBeenCalledTimes(1)
  expect(JSON.parse(window.fetch.mock.calls[0][1].body)).toEqual({ schoolId: 146, isAvailable: false })
})

test("phone is not stopped when switching schools", async () => {
  getIncomingAvailability.mockResolvedValueOnce(phone).mockResolvedValueOnce({ ...off, schoolId: 147 })
  show()
  await screen.findByText(stop)
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "147" } })
  await screen.findByText(start)
  expect(setIncomingPhoneAvailability).not.toHaveBeenCalled()
  expect(setIncomingAvailability).not.toHaveBeenCalled()
  expect(window.fetch).not.toHaveBeenCalled()
})

test("late response from previous school does not overwrite the current one", async () => {
  let finish
  getIncomingAvailability.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    .mockResolvedValueOnce({ ...off, schoolId: 147 })
  show()
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "147" } })
  await screen.findByText(start)
  expect(getIncomingAvailability.mock.calls[0][1].aborted).toBe(true)
  await act(async () => finish(phone))
  expect(screen.queryByText(stop)).toBeNull()
})

test.each([400, 403])("handles failed phone activation %i", async status => {
  getIncomingAvailability.mockResolvedValue(off)
  const message = status === 400 ? "شماره موبایل معتبر نیست" : "عدم دسترسی"
  setIncomingPhoneAvailability.mockRejectedValueOnce({ response: { status, data: { message } } })
  show()
  fireEvent.click(await screen.findByText(start))
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message))
  expect(screen.getByText(start).disabled).toBe(status === 403)
  expect(toast.success).not.toHaveBeenCalled()
})

test("network failure reconciles the server state without a success toast", async () => {
  getIncomingAvailability.mockResolvedValueOnce(off).mockResolvedValueOnce(phone)
  setIncomingPhoneAvailability.mockRejectedValueOnce(new Error("network"))
  show()
  fireEvent.click(await screen.findByText(start))
  await screen.findByText(stop)
  expect(getIncomingAvailability).toHaveBeenCalledTimes(2)
  expect(toast.success).not.toHaveBeenCalled()
})

test("supporter without availability permission cannot activate phone mode", async () => {
  mockUpdate = false
  getIncomingAvailability.mockResolvedValue(off)
  show()
  await screen.findByText("پشتیبان")
  expect(screen.queryByText(start)).toBeNull()
})

test("an existing online call keeps its modal when phone mode activates", async () => {
  const handlers = {}
  io.mockReturnValue({ on: (key, fn) => { handlers[key] = fn }, disconnect: jest.fn(), removeAllListeners: jest.fn() })
  getIncomingAvailability.mockResolvedValue(online)
  setIncomingPhoneAvailability.mockResolvedValueOnce(phone)
  render(<MemoryRouter initialEntries={["/incoming-calls/panel"]}><IncomingSupporterPanel /><IncomingCallRealtime /></MemoryRouter>)
  const button = await screen.findByText(start)
  act(() => {
    handlers["incoming-calls.subscribed"]()
    handlers["incoming-call.started"]({ callId: 71, schoolId: 146, destinationType: "supporter" })
  })
  const form = await screen.findByText("فرم تماس جاری")
  fireEvent.click(button)
  await screen.findByText(stop)
  expect(form).toBeInTheDocument()
})

test("returning from browser cache reloads phone status without sending a stop", async () => {
  getIncomingAvailability.mockResolvedValueOnce(phone).mockResolvedValueOnce(off)
  show()
  await screen.findByText(stop)
  fireEvent(window, new Event("pagehide"))
  fireEvent(window, Object.assign(new Event("pageshow"), { persisted: true }))
  await waitFor(() => expect(screen.getByText(start)).toBeEnabled())
  expect(getIncomingAvailability).toHaveBeenCalledTimes(2)
  expect(window.fetch).not.toHaveBeenCalled()
  expect(setIncomingPhoneAvailability).not.toHaveBeenCalled()
})

test("manual release confirms the specific incoming call without changing availability", async () => {
  currentIncomingCall.mockResolvedValue({ callId: 42, startedAt: "2027-01-01T10:00:00Z" })
  endOwnIncomingCall.mockResolvedValue({ callId: 42 })
  render(<MemoryRouter><IncomingSupporterPanel /></MemoryRouter>)
  fireEvent.click(await screen.findByText("اعلام پایان تماس"))
  expect(await screen.findByText(/شماره 42/)).toBeInTheDocument()
  expect(endOwnIncomingCall).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText("تأیید پایان تماس"))
  await screen.findByText("اعلام پایان تماس")
  expect(endOwnIncomingCall).toHaveBeenCalledWith("146", 42)
  expect(setIncomingAvailability).not.toHaveBeenCalled()
})

test("does not release anything when no call is open", async () => {
  currentIncomingCall.mockResolvedValue(null)
  render(<MemoryRouter><IncomingSupporterPanel /></MemoryRouter>)
  fireEvent.click(await screen.findByText("اعلام پایان تماس"))
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("ثبت نشده")))
  expect(endOwnIncomingCall).not.toHaveBeenCalled()
})
