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
