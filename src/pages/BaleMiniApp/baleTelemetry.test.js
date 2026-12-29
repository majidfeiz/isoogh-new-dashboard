/* eslint-env jest */
import { logBaleClientEvent } from "./baleTelemetry"
import { sendBaleClientLog } from "../../services/baleService.jsx"
jest.mock("../../services/baleService.jsx", () => ({ sendBaleClientLog: jest.fn() }))
test("only sends bounded diagnostic fields", () => {
  logBaleClientEvent("api_failed", { message: "private", context: { status: 500, route: "/private", answer: "private", file: "private", token: "private" } })
  expect(sendBaleClientLog).toHaveBeenCalledTimes(1)
  expect(JSON.stringify(sendBaleClientLog.mock.calls)).not.toContain("private")
})
