import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "../helpers/httpClient.jsx";
import { createIpWhitelist, deleteIpWhitelist, getIpBan, getIpBans, getIpBanSettings, getIpWhitelist, unblockIpBan, updateIpBanSettings, updateIpWhitelist } from "./ipBanService.jsx";

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPost: jest.fn(), apiPut: jest.fn(), apiPatch: jest.fn(), apiDelete: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

test("sends every list filter and unwraps server pagination", async () => {
  const params = { search: "2001:db8::1", status: "all", reason: "login", minStrikeCount: 2, from: "2026-12-01T00:00:00.000Z", to: "2026-12-04T00:00:00.000Z", sortBy: "strikeCount", sortOrder: "ASC", page: 3, limit: 100 };
  apiGet.mockResolvedValue({ data: { data: { items: [{ ipAddress: "2001:db8::1" }], meta: { page: 3, limit: 100, total: 201, lastPage: 3 } } } });
  await expect(getIpBans(params)).resolves.toEqual(expect.objectContaining({ items: [{ ipAddress: "2001:db8::1" }], meta: expect.objectContaining({ page: 3, total: 201 }) }));
  expect(apiGet).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/admin/ip-bans", { params });
});

test("gets and fully updates security settings", async () => {
  apiGet.mockResolvedValue({ data: { data: { initialFailureThreshold: 3 } } });
  await expect(getIpBanSettings()).resolves.toEqual({ initialFailureThreshold: 3 });
  const payload = { rateLimits: {}, initialFailureThreshold: 3 };
  apiPut.mockResolvedValue({ data: { data: payload } });
  await updateIpBanSettings(payload);
  expect(apiPut).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/admin/ip-bans/settings", payload, { silent: true });
});

test("supports whitelist list and mutations", async () => {
  apiGet.mockResolvedValue({ data: { data: { items: [], meta: { total: 0 } } } });
  await getIpWhitelist({ status: "active", page: 1, limit: 20 });
  expect(apiGet).toHaveBeenCalledWith(expect.stringContaining("/auth/admin/ip-bans/whitelist"), { params: { status: "active", page: 1, limit: 20 }, silent: true });
  apiPost.mockResolvedValue({ data: {} }); apiPatch.mockResolvedValue({ data: {} }); apiDelete.mockResolvedValue({ data: {} });
  await createIpWhitelist({ ipAddress: "192.0.2.20", title: "دفتر" }); await updateIpWhitelist(2, { isActive: false }); await deleteIpWhitelist(2);
  expect(apiPatch).toHaveBeenCalledWith(expect.stringContaining("/whitelist/2"), { isActive: false }, { silent: true });
  expect(apiDelete).toHaveBeenCalledWith(expect.stringContaining("/whitelist/2"), { silent: true });
});

test("encodes IPv6 in detail and unblock URLs and sends resetStrikes", async () => {
  apiGet.mockResolvedValue({ data: { data: { ipAddress: "2001:db8::1" } } });
  apiPost.mockResolvedValue({ data: { data: { success: true } } });
  await getIpBan("2001:db8::1");
  await unblockIpBan("2001:db8::1", { reason: "رفع اشتباه", resetStrikes: true });
  expect(apiGet).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/admin/ip-bans/2001%3Adb8%3A%3A1", { silent: true });
  expect(apiPost).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/admin/ip-bans/2001%3Adb8%3A%3A1/execute-unblock", { reason: "رفع اشتباه", resetStrikes: true }, { silent: true });
});
