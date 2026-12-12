import { apiGet, apiPatch, apiPost } from "../helpers/httpClient.jsx";
import { createBillingCallAccessOverride, getBillingCallAccess, revokeBillingCallAccessOverride } from "./billingService.jsx";

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPost: jest.fn(), apiPatch: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

test("فهرست را با pagination و schoolId می‌گیرد و پاسخ snake_case را normalize می‌کند", async () => {
  apiGet.mockResolvedValue({ data: { data: { items: [{ school_id: 94, is_restricted: true, calling_allowed: true, active_override: { override_id: 7, expires_at: "2026-12-20T00:00:00+03:30" } }], meta: { page: 1, limit: 20, total: 1 } } } });
  const result = await getBillingCallAccess({ page: 1, limit: 20, schoolId: 94 });
  expect(apiGet.mock.calls[0][1].params).toEqual({ page: 1, limit: 20, schoolId: 94 });
  expect(result.items[0]).toMatchObject({ schoolId: 94, isRestricted: true, callingAllowed: true, activeOverride: { id: 7 } });
});

test("اعطا و لغو payload دقیق قرارداد را می‌فرستند", async () => {
  apiPost.mockResolvedValue({ data: { data: {} } }); apiPatch.mockResolvedValue({ data: { data: {} } });
  await createBillingCallAccessOverride({ schoolId: 94, invoiceId: 321, type: "payment_extension", startsAt: "2026-12-11T10:30:00+03:30", expiresAt: "2026-12-20T23:59:00+03:30", reason: " تمدید مهلت پرداخت " });
  expect(apiPost).toHaveBeenCalledWith(expect.stringMatching(/\/billing\/call-access\/overrides$/), { schoolId: 94, invoiceId: 321, type: "payment_extension", startsAt: "2026-12-11T10:30:00+03:30", expiresAt: "2026-12-20T23:59:00+03:30", reason: "تمدید مهلت پرداخت" });
  await revokeBillingCallAccessOverride(7, 94);
  expect(apiPatch).toHaveBeenCalledWith(expect.stringMatching(/\/billing\/call-access\/overrides\/7\/revoke$/), { schoolId: 94 });
});
