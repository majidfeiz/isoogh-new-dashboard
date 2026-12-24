import { resolveApiBase } from "./apiBase"

test("newdash uses its explicit runtime or build environment only", () => {
  const host = "newdash.isoogh.ir"
  expect(resolveApiBase(host, "https://runtime.example/", "https://build.example")).toBe("https://runtime.example")
  expect(resolveApiBase(host, "", "https://build.example/")).toBe("https://build.example")
  expect(resolveApiBase(host)).toBe("")
  expect(resolveApiBase(host, "invalid", "https://build.example")).toBe("")
  expect(resolveApiBase(host, "http://insecure.example")).toBe("")
})
test("preserves the main dashboard fallback and local development", () => {
  expect(resolveApiBase("panel.isoogh.ir")).toBe("https://apiv2.isoogh.ir")
  expect(resolveApiBase("localhost", "", "http://localhost:8040/")).toBe("http://localhost:8040")
})
