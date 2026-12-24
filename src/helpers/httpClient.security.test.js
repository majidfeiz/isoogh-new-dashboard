import { toast } from "react-toastify"
import http from "./httpClient.jsx"
import { clearAuthData } from "./authStorage.jsx"

// CRA Jest loads the browser CommonJS distribution of Axios.
jest.mock("axios", () => jest.requireActual("../../node_modules/axios/dist/browser/axios.cjs"))
jest.mock("../helpers/apiRoutes.jsx", () => ({ API_BASE_URL: "https://apiv2.isoogh.ir" }))
jest.mock("./authStorage.jsx", () => ({ getAccessToken: () => "fixture", clearAuthData: jest.fn() }))
jest.mock("react-toastify", () => ({ toast: { error: jest.fn(), warning: jest.fn() } }))

test.each([
  ["/auth/me", "Bearer fixture"],
  ["https://apiv2.isoogh.ir/auth/me", "Bearer fixture"],
  ["/external-api/v1/students", undefined],
  ["https://other.example/file", undefined],
])("panel credentials for %s", async (url, expected) => {
  const result = await http.get(url, {
    adapter: async config => ({ data: config.headers.Authorization, status: 200, config }),
  })
  expect(result.data).toBe(expected)
})

test.each([[403, "/auth/me"], [503, "/auth/me"], [401, "/external-api/v1/students"]])(
  "preserves session on %s for %s", async (status, url) => {
    const failure = { response: { status, data: "internal details" } }
    await expect(http.get(url, {
      silent: true, skipErrorLog: true,
      adapter: config => Promise.reject({ config, ...failure }),
    })).rejects.toBeDefined()
    expect(clearAuthData).not.toHaveBeenCalled()
    if (status === 503) expect(failure.response.data.message).toBe("سرویس موقتاً در دسترس نیست")
  }
)

test.each(["old", "fixture"])("401 follows the requesting session %s", async token => {
  window.history.replaceState({}, "", "/login")
  await expect(http.get("/auth/me", {
    silent: true, skipErrorLog: true,
    adapter: config => {
      config.headers.Authorization = `Bearer ${token}`
      return Promise.reject({ config, response: { status: 401 } })
    },
  })).rejects.toBeDefined()
  expect(clearAuthData).toHaveBeenCalledTimes(token === "old" ? 0 : 1)
})

test.each([
  ["https://apiv2.isoogh.ir/export", "Bearer fixture"],
  ["https://cdn.example/voice", undefined],
  ["https://apiv2.isoogh.ir/external-api/v1", undefined],
])("download credentials for %s", async (url, expected) => {
  const { panelFetch } = require("./panelRequest")
  const original = window.fetch
  try {
    window.fetch = jest.fn().mockResolvedValue({ ok: true })
    await panelFetch(url, { headers: { Authorization: "Bearer fixture", Accept: "audio/*" } })
    const options = window.fetch.mock.calls[0][1]
    expect(options.headers.Authorization).toBe(expected)
    expect(options.headers.Accept).toBe("audio/*")
    expect(options.credentials).toBe("omit")
  } finally {
    window.fetch = original
  }
})

test("ignores successful responses from a previous account", async () => {
  await expect(http.get("/users", {
    adapter: config => {
      config.headers.Authorization = "Bearer previous"
      return Promise.resolve({ config, data: ["previous"], status: 200 })
    },
  })).rejects.toMatchObject({ code: "ERR_CANCELED" })
})

test("discards downloads belonging to a previous account", async () => {
  const { panelFetch } = require("./panelRequest")
  const original = window.fetch
  try {
    window.fetch = jest.fn().mockResolvedValue({ ok: true })
    await expect(panelFetch("https://apiv2.isoogh.ir/export", {
      headers: { Authorization: "Bearer previous" },
    })).rejects.toMatchObject({ name: "AbortError" })
  } finally {
    window.fetch = original
  }
})

test.each(["fixture", "previous"])("only the current admin receives a manual login prompt for %s", async token => {
  jest.clearAllMocks()
  const adapter = jest.fn(config => {
    config.headers.Authorization = `Bearer ${token}`
    return Promise.reject({ config, response: { status: 403, data: { code: "RECENT_LOGIN_REQUIRED" } } })
  })
  await expect(http.post("/auth/admin/sessions/execute-revoke-all", {}, { adapter, silent: true })).rejects.toBeDefined()
  expect(adapter).toHaveBeenCalledTimes(1)
  expect(toast.warning).toHaveBeenCalledTimes(token === "fixture" ? 1 : 0)
  expect(clearAuthData).not.toHaveBeenCalled()
})
