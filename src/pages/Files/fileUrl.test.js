import { resolveFileUrl } from "./fileUrl"

test.each(["", null, "javascript:void(0)", "data:text/plain,test", "https://user@example.test/a", "http://cdn.example.test/a"])("does not render an unsafe link %s", url => {
  expect(resolveFileUrl({ url })).toBe("")
})
test("preserves the approved URL and prefers the active CDN", () => {
  expect(resolveFileUrl({ url: "/voice" })).toBe(window.location.origin + "/voice")
  expect(resolveFileUrl({ url: "/voice", arvan_status: 1, arvan_url: "https://cdn.example.test/1" })).toBe("https://cdn.example.test/1")
})
