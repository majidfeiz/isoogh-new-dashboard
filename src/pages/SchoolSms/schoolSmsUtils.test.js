import { defaultSettingsPayload, defaultSystemAccountReady, settingsPayload, SMS_VARIABLES, validateTemplate } from "./schoolSmsUtils.js";

test("API key is omitted when editing without a new value", () => {
  expect(settingsPayload("94", { lineType: "promotional", sender: "1000", apiKey: "" })).toEqual({ schoolId: 94, lineType: "promotional", sender: "1000" });
});

test("default credential stays write-only and system readiness requires every server flag", () => {
  expect(defaultSettingsPayload({ sender: "1000", unitPrice: "1200", apiKey: "" })).toEqual({ sender: "1000", unitPrice: 1200 });
  expect(defaultSystemAccountReady({ encryptionReady: true, hasApiKey: true, sender: "1000", unitPrice: 1200 })).toBe(true);
  expect(defaultSystemAccountReady({ encryptionReady: false, hasApiKey: true, sender: "1000", unitPrice: 1200 })).toBe(false);
});

test("template variable list exposes phone and national id without client-side values", () => {
  expect(SMS_VARIABLES).toEqual(expect.arrayContaining([
    { key: "student_phone", label: "شماره موبایل" },
    { key: "student_ssn", label: "کد ملی" },
  ]));
  expect(SMS_VARIABLES.some((item) => "value" in item)).toBe(false);
});

test("service templates require provider template and permit at most three ordered tokens", () => {
  const base = { title: "جلسه", body: "متن", lineType: "service", providerTemplate: "", variableKeys: [] };
  expect(validateTemplate(base)).toMatch(/کاوه‌نگار/);
  expect(validateTemplate({ ...base, providerTemplate: "meeting", variableKeys: ["a", "b", "c", "d"] })).toMatch(/سه/);
  expect(validateTemplate({ ...base, providerTemplate: "meeting", variableKeys: ["student_name", "student_code"] })).toBeNull();
});
