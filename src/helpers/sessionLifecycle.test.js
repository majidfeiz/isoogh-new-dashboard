jest.mock("../helpers/apiRoutes.jsx", () => ({ API_BASE_URL: "https://api.example" }))
import { setAuthData, getAccessToken, clearAuthData, setSwitchData, getSwitchCallbackToken } from "./authStorage.jsx"
import { io } from "./sessionSocket"
jest.mock("socket.io-client", () => ({ io: () => ({ on: jest.fn() }) }))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

test.each([true, false])("refresh and switch preserve rememberMe %s", rememberMe => {
  setAuthData({ accessToken: "first", rememberMe })
  setAuthData({ accessToken: "first", user: { id: 1 } })
  setSwitchData({ callbackToken: "return" })
  setAuthData({ accessToken: "second", user: { id: 2 } })
  expect(!!localStorage.getItem("isoogh_access_token")).toBe(rememberMe)
  expect(getSwitchCallbackToken()).toBe("return")
  clearAuthData()
  expect(getAccessToken()).toBeNull()
  expect(getSwitchCallbackToken()).toBeNull()
})

test("late socket events cannot log out a different account", () => {
  const socket = io("https://api.example/chat", { auth: { token: "first" } })
  setAuthData({ accessToken: "second", rememberMe: false })
  expect(socket.on.mock.calls[0][0]).toBe("auth.session-ended")
  socket.on.mock.calls[0][1]()
  expect(getAccessToken()).toBe("second")
})

test("a private tab does not inherit or clear another tab's session on logout", () => {
  setAuthData({ accessToken: "private", rememberMe: false })
  localStorage.setItem("isoogh_access_token", "other")
  clearAuthData()
  expect(getAccessToken()).toBeNull()
  expect(localStorage.getItem("isoogh_access_token")).toBe("other")
})

test("rejects foreign socket origins", () => {
  expect(() => io("https://other.example/chat", { auth: { token: "fixture" } })).toThrow()
})

test.each([true, false])("session-ended clears the active session and switch data once (remember=%s)", rememberMe => {
  const location = Object.getOwnPropertyDescriptor(window, "location")
  const replace = jest.fn()
  try {
    Object.defineProperty(window, "location", { configurable: true, value: { href: window.location.href, replace } })
    setAuthData({ accessToken: "current", rememberMe })
    setSwitchData({ callbackToken: "return" })
    const sockets = ["chat", "incoming"].map(path => io("https://api.example/" + path, { auth: { token: "current" } }))
    for (const socket of sockets) {
      const [, end] = socket.on.mock.calls.find(([event]) => event === "auth.session-ended")
      end()
    }
    expect(getAccessToken()).toBeNull()
    expect(getSwitchCallbackToken()).toBeNull()
    expect(replace).toHaveBeenCalledTimes(1)
    expect(replace).toHaveBeenCalledWith("/login")
  } finally {
    Object.defineProperty(window, "location", location)
  }
})

test("only session changes abort requests and clear list history", () => {
  const { sessionSignal } = require("./sessionRequests")
  setAuthData({ accessToken: "one", user: { id: 1 } })
  const pending = sessionSignal()
  sessionStorage.setItem("list:filters", "test")
  sessionStorage.setItem("theme", "dark")
  setAuthData({ accessToken: "one", user: { id: 1 } })
  expect(pending.aborted).toBe(false)
  setAuthData({ accessToken: "two", user: { id: 2 } })
  expect(pending.aborted).toBe(true)
  expect(sessionStorage.getItem("list:filters")).toBeNull()
  expect(sessionStorage.getItem("theme")).toBe("dark")
  const next = sessionSignal()
  expect(next.aborted).toBe(false)
  clearAuthData()
  expect(next.aborted).toBe(true)
})
