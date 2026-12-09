import { apiDelete, apiGet, apiPatch, apiPost } from "../helpers/httpClient.jsx";
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";

const unwrap = (response) => response?.data?.data ?? response?.data;

export class DataManagerQueryError extends Error {
  constructor(message, field) {
    super(message);
    this.name = "DataManagerQueryError";
    this.field = field;
  }
}

const positiveInteger = (value, field, { max } = {}) => {
  if (value === undefined || value === null || value === "") throw new DataManagerQueryError(`${field} الزامی است.`, field);
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new DataManagerQueryError(`${field} باید عدد صحیح مثبت باشد.`, field);
  if (max && parsed > max) throw new DataManagerQueryError(`${field} نمی‌تواند بیشتر از ${max} باشد.`, field);
  return parsed;
};

const schoolParams = (schoolId) => ({ schoolId: positiveInteger(schoolId, "schoolId") });

export async function getDataManagers({ schoolId, page = 1, limit = 10, signal } = {}) {
  const params = {
    schoolId: positiveInteger(schoolId, "schoolId"),
    page: positiveInteger(page, "page"),
    limit: positiveInteger(limit, "limit", { max: 100 }),
  };
  const data = unwrap(await apiGet(getApiUrl(API_ROUTES.dataManagers.list), { params, signal })) || {};
  const items = data.items || data.data || (Array.isArray(data) ? data : []);
  const meta = data.meta || data.pagination || {};
  const total = Number(meta.total);
  const normalizedLimit = Number(meta.limit) || params.limit;
  return {
    items,
    pagination: {
      page: Number(meta.page) || params.page,
      limit: normalizedLimit,
      total: Number.isFinite(total) ? total : items.length,
      lastPage: Number(meta.lastPage) || Math.max(1, Math.ceil((Number.isFinite(total) ? total : items.length) / normalizedLimit)),
    },
  };
}

export const getDataManager = async (id, schoolId) => unwrap(await apiGet(getApiUrl(API_ROUTES.dataManagers.detail(positiveInteger(id, "id"))), { params: schoolParams(schoolId) }));
export const createDataManager = async ({ userId, schoolId }) => unwrap(await apiPost(getApiUrl(API_ROUTES.dataManagers.create), { userId: positiveInteger(userId, "userId"), schoolId: positiveInteger(schoolId, "schoolId") }));
export const updateDataManager = async (id, currentSchoolId, payload) => {
  const body = {};
  if (payload?.userId !== undefined && payload.userId !== null && payload.userId !== "") body.userId = positiveInteger(payload.userId, "userId");
  if (payload?.schoolId !== undefined && payload.schoolId !== null && payload.schoolId !== "") body.schoolId = positiveInteger(payload.schoolId, "schoolId");
  return unwrap(await apiPatch(getApiUrl(API_ROUTES.dataManagers.update(positiveInteger(id, "id"))), body, { params: schoolParams(currentSchoolId) }));
};
export const deleteDataManager = async (id, schoolId) => unwrap(await apiDelete(getApiUrl(API_ROUTES.dataManagers.delete(positiveInteger(id, "id"))), { params: schoolParams(schoolId) }));
