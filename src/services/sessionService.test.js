import { apiDelete, apiGet, apiPost } from "../helpers/httpClient.jsx";
import { getAdminSessions, revokeAdminSession, revokeAllSessions, revokeAllUserSessions } from "./sessionService.jsx";

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiDelete: jest.fn(), apiPost: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

test("loads admin sessions with server-side filters and pagination", async () => {
  apiGet.mockResolvedValue({ data: { data: { items: [{ sessionId: "s1" }], pagination: { page: 2, limit: 20, total: 21, lastPage: 2 } } } });
  await expect(getAdminSessions({ search: "علی", userId: 7, page: 2, limit: 20 })).resolves.toEqual(expect.objectContaining({ items: [{ sessionId: "s1" }] }));
  expect(apiGet).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/admin/sessions", { params: { search: "علی", userId: 7, page: 2, limit: 20 } });
});

test("uses the contracted endpoints for device, user and emergency revocation", async () => {
  apiDelete.mockResolvedValue({ data: { data: {} } });
  apiPost.mockResolvedValue({ data: { data: { revokedCount: 12 } } });
  await revokeAdminSession("session-1");
  await revokeAllUserSessions(8);
  await expect(revokeAllSessions(true)).resolves.toEqual({ revokedCount: 12 });
  expect(apiDelete).toHaveBeenNthCalledWith(1, "http://127.0.0.1:8040/auth/admin/sessions/session-1");
  expect(apiDelete).toHaveBeenNthCalledWith(2, "http://127.0.0.1:8040/auth/admin/users/8/sessions");
  expect(apiPost).toHaveBeenCalledWith("http://127.0.0.1:8040/auth/admin/sessions/execute-revoke-all", { includeCurrentSession: true });
});
