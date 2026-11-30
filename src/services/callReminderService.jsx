import { apiGet, apiPost, apiPut } from "../helpers/httpClient.jsx";
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";

const dataOf = (response) => response?.data?.data ?? response?.data ?? {};
export const getCallReminderSettings = async ({ schoolId, supportFormId, signal }) => dataOf(await apiGet(getApiUrl(API_ROUTES.callReminders.settings), { params: { schoolId, supportFormId }, signal }));
export const saveCallReminderSettings = async (payload) => dataOf(await apiPut(getApiUrl(API_ROUTES.callReminders.settings), payload));
export const getCallReminderJobs = async ({ schoolId, supportFormId, status, timingStatus, studentId, adviserId, channel, from, to, page = 1, limit = 20, signal }) => {
  const data = dataOf(await apiGet(getApiUrl(API_ROUTES.callReminders.jobs), { params: { schoolId, supportFormId: supportFormId || undefined, status: status || undefined, timingStatus: timingStatus || undefined, studentId: studentId || undefined, adviserId: adviserId || undefined, channel: channel || undefined, from: from || undefined, to: to || undefined, page, limit }, signal }));
  const items = data.items ?? data.data ?? (Array.isArray(data) ? data : []);
  const meta = data.meta ?? data.pagination ?? {};
  return { items, pagination: { page: meta.page ?? page, limit: meta.limit ?? limit, total: meta.total ?? items.length, lastPage: meta.lastPage ?? Math.max(1, Math.ceil((meta.total ?? items.length) / (meta.limit ?? limit))) } };
};
export const getCallReminderJob = async (id, schoolId, config = {}) => dataOf(await apiGet(getApiUrl(API_ROUTES.callReminders.job(id)), { ...config, params: { schoolId } }));
export const retryCallReminderJob = async (id, schoolId) => dataOf(await apiPost(getApiUrl(API_ROUTES.callReminders.retry(id)), { schoolId: Number(schoolId) }));
