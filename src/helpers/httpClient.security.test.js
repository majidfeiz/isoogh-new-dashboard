import http from "./httpClient.jsx"
import { clearAuthData } from "./authStorage.jsx"

// CRA Jest loads the browser CommonJS distribution of Axios.
jest.mock("axios", () => jest.requireActual("../../node_modules/axios/dist/browser/axios.cjs"))
jest.mock("./apiRoutes.jsx", () => ({ API_BASE_URL: "https://apiv2.isoogh.ir" }))
jest.mock("./authStorage.jsx", () => ({ getAccessToken: () => "fixture", clearAuthData: jest.fn() }))
jest.mock("react-toastify", () => ({ toast: { error: jest.fn() } }))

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

test.each([[503, "/auth/me"], [401, "/external-api/v1/students"]])(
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
