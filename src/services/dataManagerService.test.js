import { apiDelete, apiGet, apiPatch, apiPost } from "../helpers/httpClient.jsx";
import { createDataManager, deleteDataManager, getDataManager, getDataManagers, updateDataManager } from "./dataManagerService.jsx";

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPost: jest.fn(), apiPatch: jest.fn(), apiDelete: jest.fn() }));

beforeEach(() => jest.clearAllMocks());
test("CRUD مدیر داده همیشه schoolId قرارداد را ارسال می‌کند", async () => {
  apiGet.mockResolvedValue({ data: { data: { items: [], meta: {} } } });
  apiPost.mockResolvedValue({ data: { data: {} } }); apiPatch.mockResolvedValue({ data: { data: {} } }); apiDelete.mockResolvedValue({ data: {} });
  await getDataManagers({ schoolId: 94, page: 2, limit: 10 }); await getDataManager(7, 94); await createDataManager({ userId: 8, schoolId: 94 }); await updateDataManager(7, 94, { userId: 9, schoolId: 95 }); await deleteDataManager(7, 94);
  expect(apiGet.mock.calls[0][1].params).toEqual({ schoolId: 94, page: 2, limit: 10 });
  expect(apiGet.mock.calls[1][1].params).toEqual({ schoolId: 94 });
  expect(apiPost).toHaveBeenCalledWith(expect.stringMatching(/data-managers$/), { userId: 8, schoolId: 94 });
  expect(apiPatch).toHaveBeenCalledWith(expect.stringMatching(/data-managers\/7$/), { userId: 9, schoolId: 95 }, { params: { schoolId: 94 } });
  expect(apiDelete).toHaveBeenCalledWith(expect.stringMatching(/data-managers\/7$/), { params: { schoolId: 94 } });
});
