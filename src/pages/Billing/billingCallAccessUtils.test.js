import { billingCallAccessFieldErrors, callAccessStatus, overrideStatus, validateCallAccessOverride } from "./billingCallAccessUtils.js";

test("مهلت فعال و منقضی را از هم تفکیک می‌کند", () => {
  expect(callAccessStatus({ isRestricted: true, callingAllowed: true, activeOverride: { expiresAt: "2026-12-20T23:59:59+03:30" } }).color).toBe("warning");
  expect(overrideStatus({ expiresAt: "2026-12-10T00:00:00+03:30" }, new Date("2026-12-11T00:00:00+03:30").getTime()).label).toBe("منقضی‌شده");
  expect(overrideStatus({ expiresAt: "2026-12-20T00:00:00+03:30", revokedAt: "2026-12-12T00:00:00+03:30" }).label).toBe("لغوشده");
});

test("تاریخ را با timezone تهران می‌سازد و ترتیب تاریخ و reason را اعتبارسنجی می‌کند", () => {
  const date = (year, month, day, hour, minute) => ({ toDate: () => new Date(year, month - 1, day, hour, minute) });
  const valid = validateCallAccessOverride({ type: "payment_extension", startsAt: date(2026, 12, 11, 10, 30), expiresAt: date(2026, 12, 20, 23, 59), reason: "تمدید مهلت پرداخت" }, new Date(2026, 11, 10).getTime());
  expect(valid.errors).toEqual({});
  expect(valid.payload.startsAt).toBe("2026-12-11T10:30:00+03:30");
  expect(valid.payload.expiresAt).toBe("2026-12-20T23:59:00+03:30");
  const invalid = validateCallAccessOverride({ type: "payment_extension", startsAt: date(2026, 12, 20, 10, 0), expiresAt: date(2026, 12, 19, 10, 0), reason: "کم" }, new Date(2026, 11, 10).getTime());
  expect(invalid.errors).toMatchObject({ expiresAt: expect.any(String), reason: expect.any(String) });
});

test("خطای فاکتور متعلق به مدرسه دیگر را کنار invoiceId نگاشت می‌کند", () => {
  expect(billingCallAccessFieldErrors({ response: { status: 400, data: { errors: { invoiceId: "فاکتور متعلق به این مجموعه نیست" } } } })).toEqual({ invoiceId: "فاکتور متعلق به این مجموعه نیست" });
});
