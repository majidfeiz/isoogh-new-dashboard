import { apiGet } from "../helpers/httpClient.jsx";
import { getAdviserStudents } from "./adviserService.jsx";

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn() }));
jest.mock("../helpers/apiRoutes.jsx", () => ({ getApiUrl: (path) => path, API_ROUTES: { advisers: { students: (id) => `/advisers/${id}/students` } } }));

test.each([0, "undefined", undefined, 94])("excludes schoolId %s and unknown filters from adviser students", async (schoolId) => {
  apiGet.mockResolvedValue({ data: { data: { items: [] } } });
  await getAdviserStudents(5797, { schoolId, page: 2, limit: 10, sortBy: "id", sortOrder: "DESC", search: "علی", other: true });
  expect(apiGet).toHaveBeenLastCalledWith(expect.stringMatching(/\/advisers\/5797\/students$/), { params: { page: 2, limit: 10, sortBy: "id", sortOrder: "DESC", search: "علی" } });
});
