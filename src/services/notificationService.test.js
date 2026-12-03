jest.mock("../helpers/httpClient.jsx", () => ({ apiDelete: jest.fn(), apiGet: jest.fn(), apiPatch: jest.fn(), apiPost: jest.fn() }));
import { normalizeNotification } from "./notificationService.jsx";

test("low balance notification receives wallet presentation defaults", () => {
  expect(normalizeNotification({ type: "school_sms.low_balance" })).toMatchObject({ icon: "wallet", color: "#f1b44c", actionUrl: "/billing/wallet" });
});
