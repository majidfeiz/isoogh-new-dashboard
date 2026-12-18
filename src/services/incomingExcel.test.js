import { apiGet } from "../helpers/httpClient.jsx"
import { exportIncomingXlsx, saveIncomingCallsExport } from "./incomingCallService.jsx"
import { exportIncomingCallPerformance } from "./incomingCallPerformanceService.jsx"

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn() }))

const sessionId = "550e8400-e29b-41d4-a716-446655440000"
const blob = new Blob(["headers"], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
beforeEach(() => {
  apiGet.mockReset().mockResolvedValue({ data: blob, headers: {} })
})

test.each([
  ["submissions", "support-form-submissions", "submissions", { schoolId: 146, supporterId: 12, search: "0912", formId: 6, callId: 71, from: "1405/09/01" }],
  ["submission", `support-form-submissions/${sessionId}`, "submission", { schoolId: 146 }],
  ["students", "students", "students", { schoolId: 146, search: "0912" }],
  ["supporters", "supporters", "supporters", { schoolId: 146 }],
  ["timeline", "students/27/timeline", "student-timeline", { schoolId: 146 }],
  ["forms", "students/27/supporter-forms", "student-forms", { schoolId: 146 }],
])("GET %s uses only applicable filters, no pagination and the correct fallback", async (report, path, name, params) => {
  const signal = new AbortController().signal
  const result = await exportIncomingXlsx(report, {
    schoolId: "146", supporterId: "12", sessionId, studentId: "27", user_id: 38, callId: "71", formId: "6",
    search: " 0912 ", from: "1405/09/01", to: null, supporterName: " ", page: 2, limit: 20,
  }, signal)
  expect(apiGet).toHaveBeenCalledTimes(1)
  const [url, config] = apiGet.mock.calls[0]
  expect(new URL(url).pathname).toBe(`/incoming-calls/${path}/export/xlsx`)
  expect(config.params).toStrictEqual(params)
  expect(config).toMatchObject({ signal, responseType: "blob", timeout: 60000 })
  expect(result.blob).toBe(blob)
  expect(result.filename).toBe(`incoming-${name}.xlsx`)
})

test("all schools drops schoolId and saves the attachment name from the server", async () => {
  apiGet.mockResolvedValueOnce({ data: blob, headers: { "content-disposition": "attachment; filename*=UTF-8''my%20report.xlsx" } })
  const file = await exportIncomingXlsx("submissions", { allSchools: true, supporterName: " رضا ", search: undefined, from: "2026-12-01", to: "2026-12-18" })
  expect(apiGet.mock.calls[0][1].params).toStrictEqual({ supporterName: "رضا", from: "2026-12-01", to: "2026-12-18" })
  const link = { click: jest.fn(), remove: jest.fn() }
  const urlApi = { createObjectURL: jest.fn(() => "blob:test"), revokeObjectURL: jest.fn() }
  saveIncomingCallsExport(file, { createElement: () => link, body: { appendChild: jest.fn() } }, urlApi)
  expect(link.download).toBe("my report.xlsx")
  expect(link.click).toHaveBeenCalledTimes(1)
  expect(urlApi.revokeObjectURL).toHaveBeenCalledWith("blob:test")
})

test.each([
  ["submission", { allSchools: true, sessionId }],
  ["submission", { schoolId: 146, sessionId: "bad" }],
  ["submissions", {}], ["students", { schoolId: "all" }], ["supporters", { schoolId: 0 }],
  ["forms", { schoolId: 146, studentId: -1 }], ["timeline", { schoolId: 146, userId: 27 }],
])("invalid %s identifiers do not issue a request", async (report, filters) => {
  await expect(exportIncomingXlsx(report, filters)).rejects.toThrow()
  expect(apiGet).not.toHaveBeenCalled()
})

test.each([
  [{ response: { status: 403 } }, /اجازه/], [{ response: { status: 404 } }, /یافت نشد/],
  [{ code: "ERR_NETWORK" }, /شبکه/], [{ code: "ECONNABORTED" }, /مهلت/],
])("translates export failure %#", async (error, message) => {
  apiGet.mockRejectedValueOnce(error)
  await expect(exportIncomingXlsx("students", { schoolId: 146 })).rejects.toThrow(message)
})

test("rejects JSON received with a successful HTTP status", async () => {
  apiGet.mockResolvedValueOnce({ data: new Blob(['{"message":"خطای فایل"}'], { type: "application/json" }) })
  await expect(exportIncomingXlsx("students", { schoolId: 146 })).rejects.toThrow(/خطای فایل/)
})

test("performance export keeps the existing endpoint and scope", async () => {
  expect(await exportIncomingCallPerformance({ schoolId: 146, formId: 6, page: 4, limit: 20 })).toBe(blob)
  const [url, config] = apiGet.mock.calls[0]
  expect(new URL(url).pathname).toBe("/incoming-call-performance-reports/export")
  expect(Object.fromEntries(config.params)).toEqual({ schoolId: "146", formId: "6" })
})
