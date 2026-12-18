import React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter, Routes, Route } from "react-router-dom"
import { useAuth } from "../../context/AuthContext.jsx"
import ProtectedRoute from "../../components/Access/ProtectedRoute.jsx"
import PresenceHeartbeat from "../../components/PresenceHeartbeat.jsx"
import http, { apiGet } from "../../helpers/httpClient.jsx"
import { getLiveMonitor } from "../../services/liveMonitorService.js"
import LiveCharts from "./LiveCharts.jsx"
import LiveMonitor from "./LiveMonitor.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
jest.mock("../../helpers/httpClient.jsx", () => ({ __esModule: true, default: { post: jest.fn() }, apiGet: jest.fn() }))
jest.mock("../../services/schoolService.jsx", () => ({ getSchool: jest.fn(), getSchools: jest.fn() }))
jest.mock("recharts", () => {
  const actual = jest.requireActual("recharts")
  const React = require("react")
  const Chart = ({ children }) => React.cloneElement(children, { width: 520, height: 265 })
  Chart.propTypes = { children: require("prop-types").node }
  return { ...actual, ResponsiveContainer: Chart }
})

const schools = [{ schoolId: 7, isActive: true, name: "مدرسه اول", online: 9, onCall: 1 }, { schoolId: 8, isActive: false, name: "مدرسه دوم", online: 4, onCall: 0 }]
const report = {
  schools, asOf: "2026-12-18T09:30:00Z", refreshSeconds: 10, onlineWindowSeconds: 90,
  summary: { online: 13, onCall: 1, incoming: 0, outgoing: 1, answered: 0, completed: 0, talkSeconds: 0 },
  hourly: [{ hour: 13, incoming: 0, outgoing: 1, answered: 0 }], byRole: [{ role: "adviser", online: 9 }],
  activeCalls: [{ id: 8, direction: "incoming", schoolId: 7, name: null, startedAt: "2026-12-18T09:29:00Z", state: "routing", elapsedSeconds: 60 }],
  items: [{ userId: 1, name: "کاربر نمونه", schoolIds: [7], roles: ["adviser"], online: false, lastSeenAt: null, onlineSeconds: 25200, onCall: true, incoming: 0, outgoing: 1, answered: 0, talkSeconds: 0 }],
  meta: { page: 1, limit: 20, total: 1, lastPage: 1 },
}
const result = changes => ({ data: { data: { ...report, ...changes } } })
const grant = (role = "admin", allowed = true, id = 1) => useAuth.mockReturnValue({
  user: id ? { id, roles: [{ name: role }] } : null,
  hasPermission: key => allowed && key === "live-monitor.index",
})
const advance = async ms => act(async () => { jest.advanceTimersByTime(ms) })
const visibility = hidden => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden })
  fireEvent(document, new Event("visibilitychange"))
}
const network = online => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: online })
  fireEvent(window, new Event(online ? "online" : "offline"))
}
const view = () => <MemoryRouter initialEntries={["/live-monitor"]}>
  <PresenceHeartbeat />
  <Routes>
    <Route path="/live-monitor" element={<ProtectedRoute roles={["manager", "admin"]} permission="live-monitor.index"><LiveMonitor /></ProtectedRoute>} />
    <Route path="/403" element={<div>غیرمجاز</div>} />
  </Routes>
</MemoryRouter>
const choose = name => {
  fireEvent.keyDown(screen.getByLabelText("انتخاب مجموعه"), { key: "ArrowDown" })
  fireEvent.click(screen.getByRole("option", { name }))
}

beforeEach(() => {
  jest.useFakeTimers()
  grant()
  apiGet.mockReset().mockResolvedValue(result())
  http.post.mockReset().mockResolvedValue({ data: { data: { nextHeartbeatSeconds: 30 } } })
})
afterEach(() => {
  delete document.hidden
  delete navigator.onLine
  jest.useRealTimers()
})

test.each([["student", true], ["manager", false]])("presence is independent of dashboard access for %s", async (role, allowed) => {
  grant(role, allowed)
  render(<React.StrictMode>{view()}</React.StrictMode>)
  await advance(0)
  expect(screen.getByText("غیرمجاز")).toBeInTheDocument()
  expect(apiGet).not.toHaveBeenCalled()
  expect(http.post).toHaveBeenCalledTimes(1)
  expect(http.post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/heartbeat$/), undefined, expect.objectContaining({ signal: expect.any(AbortSignal) }))
})

test("independent intervals, zero values, Tehran time and immediate removal of completed calls", async () => {
  http.post.mockResolvedValue({ data: { data: { nextHeartbeatSeconds: 15 } } })
  render(view())
  await advance(0)
  expect(apiGet.mock.calls[0][1].params).toStrictEqual({ page: 1, limit: 20 })
  expect(screen.getByText("همه مجموعه‌ها")).toBeInTheDocument()
  expect(screen.getByText("پاسخ‌گو نامشخص")).toBeInTheDocument()
  expect(screen.getByText(/در حال هدایت/)).toBeInTheDocument()
  expect(screen.getByText("0 پاسخ تأییدشده")).toBeInTheDocument()
  expect(screen.getByText("07:00:00")).toBeInTheDocument()
  expect(screen.getAllByText("00:00:00")).toHaveLength(2)
  expect(screen.getByText("سیگنال حضور دریافت نشده")).toBeInTheDocument()
  expect(screen.getByText(/۱۳:۰۰:۰۰/)).toBeInTheDocument()
  await advance(1000)
  expect(screen.getByText("00:01:01")).toBeInTheDocument()
  expect(apiGet).toHaveBeenCalledTimes(1)
  apiGet.mockResolvedValueOnce(result({ activeCalls: [] }))
  await advance(9000)
  expect(screen.queryByText("پاسخ‌گو نامشخص")).toBeNull()
  expect(apiGet).toHaveBeenCalledTimes(2)
  expect(http.post).toHaveBeenCalledTimes(1)
  await advance(5000)
  expect(http.post).toHaveBeenCalledTimes(2)
})

test("hidden and offline tabs stop both loops, logout and account replacement cancel presence", async () => {
  const app = render(view())
  await advance(0)
  visibility(true)
  await advance(60000)
  expect(apiGet).toHaveBeenCalledTimes(1)
  expect(http.post).toHaveBeenCalledTimes(1)
  visibility(false)
  await advance(0)
  expect(apiGet).toHaveBeenCalledTimes(2)
  expect(http.post).toHaveBeenCalledTimes(2)
  network(false)
  await advance(60000)
  expect(http.post).toHaveBeenCalledTimes(2)
  expect(apiGet).toHaveBeenCalledTimes(2)
  http.post.mockReturnValue(new Promise(() => {}))
  network(true)
  await advance(0)
  const signal = http.post.mock.calls.at(-1)[2].signal
  grant("admin", true, 2)
  app.rerender(view())
  expect(signal.aborted).toBe(true)
  expect(screen.queryByText("کاربر نمونه")).toBeNull()
  await advance(0)
  const last = http.post.mock.calls.at(-1)[2].signal
  grant("admin", false, null)
  app.rerender(view())
  expect(last.aborted).toBe(true)
  await advance(60000)
  expect(http.post).toHaveBeenCalledTimes(4)
})

test("manager retains authorized choices, aborts stale requests and never overlaps polls", async () => {
  grant("manager")
  render(view())
  await advance(0)
  expect(screen.getByText("همه مجموعه‌های تحت مدیریت")).toBeInTheDocument()
  let complete
  apiGet.mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
  choose("مدرسه اول")
  expect(screen.queryByText("کاربر نمونه")).toBeNull()
  await advance(0)
  expect(apiGet.mock.calls[1][1].params.schoolId).toBe(7)
  await advance(30000)
  expect(apiGet).toHaveBeenCalledTimes(2)
  apiGet.mockResolvedValueOnce(result({ schools: [schools[1]], items: [] }))
  choose("مدرسه دوم")
  expect(apiGet.mock.calls[1][1].signal.aborted).toBe(true)
  await advance(0)
  await act(async () => complete(result()))
  expect(screen.queryByText("کاربر نمونه")).toBeNull()
  expect(apiGet.mock.calls[2][1].params.schoolId).toBe(8)
  choose("مدرسه اول")
  await advance(0)
  expect(apiGet.mock.calls[3][1].params.schoolId).toBe(7)
})

test("manual pause freezes elapsed time, transient errors back off and 403 clears the dashboard", async () => {
  render(view())
  await advance(0)
  await advance(2000)
  fireEvent.click(screen.getByText("توقف به‌روزرسانی"))
  await advance(30000)
  expect(screen.getByText("00:01:02")).toBeInTheDocument()
  expect(apiGet).toHaveBeenCalledTimes(1)
  expect(http.post).toHaveBeenCalledTimes(2)
  apiGet.mockRejectedValueOnce(Error("offline")).mockRejectedValueOnce(Error("offline")).mockRejectedValueOnce({ response: { status: 403 } })
  fireEvent.click(screen.getByText("ادامه به‌روزرسانی"))
  await advance(0)
  expect(screen.getByText("داده قدیمی")).toBeInTheDocument()
  const frozen = screen.getByText(/^00:01:/).textContent
  await advance(10000)
  await advance(19000)
  expect(screen.getByText(frozen)).toBeInTheDocument()
  expect(apiGet).toHaveBeenCalledTimes(3)
  await advance(1000)
  expect(screen.getByText(/دسترسی ندارید/)).toBeInTheDocument()
  expect(screen.queryByText("کاربر نمونه")).toBeNull()
  await advance(60000)
  expect(apiGet).toHaveBeenCalledTimes(4)
})

test("search and quick filters affect the server table without deriving totals or charts from rows", async () => {
  render(view())
  await advance(0)
  apiGet.mockResolvedValue(result({ items: [] }))
  fireEvent.click(screen.getByText("مشاوران"))
  await advance(0)
  fireEvent.click(screen.getByRole("button", { name: "دارای تماس" }))
  await advance(0)
  fireEvent.change(screen.getByLabelText("جست‌وجوی نام"), { target: { value: "  علی  " } })
  await advance(349)
  expect(apiGet).toHaveBeenCalledTimes(3)
  await advance(1)
  await advance(0)
  expect(apiGet.mock.calls.at(-1)[1].params).toStrictEqual({ status: "on_call", role: "adviser", search: "علی", page: 1, limit: 20 })
  expect(screen.getByText("13", { selector: "strong" })).toBeInTheDocument()
  expect(screen.getByText("13:00", { selector: "tspan" })).toBeInTheDocument()
  expect(screen.getByText(/کاربری مطابق/)).toBeInTheDocument()
})

test("presence retries after 503 then stops on 401", async () => {
  http.post.mockRejectedValueOnce({ response: { status: 503 } }).mockRejectedValueOnce({ response: { status: 401 } })
  render(<PresenceHeartbeat />)
  await advance(0)
  await advance(30000)
  await advance(90000)
  expect(http.post).toHaveBeenCalledTimes(2)
})

test("query is bounded and ignores all-school and all-role sentinels", async () => {
  await getLiveMonitor({ schoolId: "all", page: -1, limit: 101, search: "a".repeat(110), role: "all", status: "all" })
  expect(apiGet.mock.calls[0][1].params).toStrictEqual({ page: 1, limit: 100, search: "a".repeat(100) })
})

test("uses refreshSeconds, replaces calls, and permits one manual refresh while paused", async () => {
  const calls = [
    { ...report.activeCalls[0], state: "answered" },
    { ...report.activeCalls[0], direction: "outgoing", state: "in_progress" },
  ]
  apiGet.mockResolvedValueOnce(result({ refreshSeconds: 5, activeCalls: calls }))
  render(view())
  await advance(0)
  expect(screen.getByText("2 تماس")).toBeInTheDocument()
  expect(screen.getByText("1 پاسخ تأییدشده")).toBeInTheDocument()
  expect(screen.getByText("در انتظار گزارش پایان")).toBeInTheDocument()
  await advance(5000)
  expect(apiGet).toHaveBeenCalledTimes(2)
  expect(screen.queryByText("در انتظار گزارش پایان")).toBeNull()
  fireEvent.click(screen.getByText("توقف به‌روزرسانی"))
  apiGet.mockResolvedValueOnce(result({ activeCalls: [] }))
  fireEvent.click(screen.getByText("تازه‌سازی"))
  await advance(30000)
  expect(apiGet).toHaveBeenCalledTimes(3)
  expect(screen.getByText("تماسی در جریان نیست.")).toBeInTheDocument()
})

test("manager with no schools sees an empty scope and no fabricated totals", async () => {
  grant("manager")
  apiGet.mockResolvedValueOnce(result({ schools: [], items: [], activeCalls: [] }))
  render(view())
  await advance(0)
  expect(screen.getByText(/مجموعه‌ای در محدوده/)).toBeInTheDocument()
  expect(screen.queryByText("کاربران آنلاین")).toBeNull()
})

test("heartbeat defaults to thirty seconds after completion without overlapping", async () => {
  let complete
  http.post.mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
  const app = render(<PresenceHeartbeat />)
  await advance(0)
  await advance(90000)
  expect(http.post).toHaveBeenCalledTimes(1)
  await act(async () => complete({ data: { data: {} } }))
  await advance(29999)
  expect(http.post).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(http.post).toHaveBeenCalledTimes(2)
  app.unmount()
  await advance(60000)
  expect(http.post).toHaveBeenCalledTimes(2)
})

test("school comparison keeps active schools even with zero online users", () => {
  const rows = [{ ...schools[0], online: 0, onCall: 0 }, schools[1]]
  render(<LiveCharts data={{ ...report, schools: rows }} roles={{}} />)
  expect(screen.getByText("مدرسه اول")).toBeInTheDocument()
  expect(screen.queryByText("مدرسه دوم")).not.toBeInTheDocument()
})
