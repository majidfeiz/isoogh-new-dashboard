import { buildReminderSettingsPayload, formatReminderDate, offsetParts, toOffsetMinutes, toTehranOffsetIso, validateReminderStages } from "./callReminderUtils.js";

test("offset fields round-trip to offsetMinutes", () => {
  expect(toOffsetMinutes({ days: 1, hours: 2, minutes: 15 })).toBe(1575);
  expect(offsetParts(1575)).toEqual({ days: 1, hours: 2, minutes: 15 });
});

test("next-call value is serialized with an explicit Tehran offset", () => {
  expect(toTehranOffsetIso(new Date(2026, 11, 1, 14, 30))).toMatch(/^2026-12-01T14:30:00\+03:30$/);
});

test("channel validation requires Bale template and an SMS template or fallback", () => {
  expect(validateReminderStages([{ title: "هشدار", channel: "bale", baleTemplateId: "", messageText: "" }])).toMatch(/Bale/);
  expect(validateReminderStages([{ title: "هشدار", channel: "sms", smsTemplateId: "", messageText: "" }])).toMatch(/پیامک/);
  expect(validateReminderStages([{ title: "هشدار", channel: "both", smsTemplateId: 2, baleTemplateId: "next-call", messageText: "" }])).toBeNull();
});

test("UTC API dates are formatted in configured timezone", () => {
  expect(formatReminderDate("2026-12-01T11:00:00Z", "Asia/Tehran")).not.toBe("—");
});

test("system and school template ids are mutually exclusive in reminder payload", () => {
  const input = { schoolId: 1, supportFormId: 2, form: { isEnabled: true, timezone: "Asia/Tehran", stages: [{ title: "قبل تماس", offsetMinutes: 60, channel: "sms", smsTemplateId: "15", systemSmsTemplateId: 99, baleTemplateId: "", messageText: "متن", isActive: true }] } };
  const systemStage = buildReminderSettingsPayload({ ...input, credentialSource: "system" }).stages[0];
  expect(systemStage).toMatchObject({ systemSmsTemplateId: 15 });
  expect(systemStage).not.toHaveProperty("smsTemplateId");
  const schoolStage = buildReminderSettingsPayload({ ...input, credentialSource: "school" }).stages[0];
  expect(schoolStage).toMatchObject({ smsTemplateId: 15 });
  expect(schoolStage).not.toHaveProperty("systemSmsTemplateId");
});
