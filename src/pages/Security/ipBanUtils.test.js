import { ipBanErrorMessage, remainingDuration, toIsoOrUndefined } from "./ipBanUtils.js";

test("formats remaining time without changing the server timestamp", () => {
  expect(remainingDuration("2026-12-05T00:00:05.000Z", new Date("2026-12-05T00:00:00.000Z").getTime())).toBe("5 ثانیه");
  expect(toIsoOrUndefined("2026-12-04T12:30:00Z")).toBe("2026-12-04T12:30:00.000Z");
});

test("maps forbidden, missing and server errors safely", () => {
  expect(ipBanErrorMessage({ response: { status: 403 } })).toBe("این قابلیت فقط برای ادمین سامانه مجاز است");
  expect(ipBanErrorMessage({ response: { status: 404 } })).toBe("سابقه مسدودی برای این IP یافت نشد");
  expect(ipBanErrorMessage({ response: { status: 500, data: { requestId: "req-7" } } })).toContain("req-7");
});
