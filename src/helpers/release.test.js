/* eslint-env jest, node */
import { resolveApiBase } from "./apiBase"
import { showUpdateNotice } from "./updateNotice"

test.each(["panel.isoogh.ir", "newdash.isoogh.ir"])("requires HTTPS on %s", host => {
  for (const bad of ["http://api.example", "https://user:pass@api.example", "https://api.example?q=test", "https://api.example#token", "//api.example"]) {
    expect(resolveApiBase(host, bad)).toBe("")
  }
  expect(resolveApiBase(host, "https://api.example/v2/")).toBe("https://api.example/v2")
})
test("stale chunks display one notice without redirect or automatic payment replay", () => {
  const url = window.location.href
  showUpdateNotice()
  showUpdateNotice()
  expect(document.querySelectorAll("#panel-update-notice")).toHaveLength(1)
  expect(window.location.href).toBe(url)
})

jest.mock("../helpers/apiRoutes.jsx", () => ({ API_BASE_URL: "https://api.example" }))
jest.mock("socket.io-client", () => ({ io: jest.fn(() => ({ on: jest.fn() })) }))
test("session socket accepts the HTTPS API and rejects a downgrade before connect", () => {
  const { io } = require("./sessionSocket")
  const connect = require("socket.io-client").io
  expect(() => io("http://api.example/chat", {})).toThrow()
  io("https://api.example/chat", {})
  expect(connect).toHaveBeenCalledTimes(1)
})
