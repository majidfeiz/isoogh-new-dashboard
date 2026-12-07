import { apiDelete, apiGet, apiPatch, apiPost } from "../helpers/httpClient.jsx";
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";

const schoolParams = (schoolId) => ({ schoolId: Number(schoolId) });
const unwrap = (response) => response?.data?.data ?? response?.data;

export async function getDataManagers({ schoolId, page = 1, limit = 10 } = {}) {
  const data = unwrap(await apiGet(getApiUrl(API_ROUTES.dataManagers.list), {
    params: { ...schoolParams(schoolId), page, limit },
  })) || {};
  const items = data.items || data.data || (Array.isArray(data) ? data : []);
  const meta = data.meta || data.pagination || {};
  return { items, pagination: { page: meta.page ?? page, limit: meta.limit ?? limit, total: meta.total ?? items.length, lastPage: meta.lastPage ?? Math.max(1, Math.ceil((meta.total ?? items.length) / (meta.limit ?? limit))) } };
}

export const getDataManager = async (id, schoolId) => unwrap(await apiGet(getApiUrl(API_ROUTES.dataManagers.detail(id)), { params: schoolParams(schoolId) }));
export const createDataManager = async ({ userId, schoolId }) => unwrap(await apiPost(getApiUrl(API_ROUTES.dataManagers.create), { userId: Number(userId), schoolId: Number(schoolId) }));
export const updateDataManager = async (id, currentSchoolId, payload) => unwrap(await apiPatch(getApiUrl(API_ROUTES.dataManagers.update(id)), Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== "" && value != null).map(([key, value]) => [key, Number(value)])), { params: schoolParams(currentSchoolId) }));
export const deleteDataManager = async (id, schoolId) => unwrap(await apiDelete(getApiUrl(API_ROUTES.dataManagers.delete(id)), { params: schoolParams(schoolId) }));
