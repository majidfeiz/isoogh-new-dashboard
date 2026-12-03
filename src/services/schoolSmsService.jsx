import { apiGet, apiPost, apiPut, apiPatch } from "../helpers/httpClient.jsx";
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";

const dataOf = (response) => response?.data?.data ?? response?.data;
export const getDefaultSchoolSmsSettings = async (config = {}) => dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.defaultSettings), config));
export const saveDefaultSchoolSmsSettings = async (payload) => dataOf(await apiPut(getApiUrl(API_ROUTES.schoolSms.defaultSettings), payload));
export const getSchoolSmsSettings = async (schoolId, config = {}) => dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.settings), { ...config, params: { schoolId } }));
export const saveSchoolSmsSettings = async (payload) => dataOf(await apiPut(getApiUrl(API_ROUTES.schoolSms.settings), payload));
export const testSchoolSmsConnection = async (schoolId) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.test), { schoolId }));
export const testSendSchoolSms = async (schoolId, idempotencyKey) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.testSend), { schoolId, idempotencyKey }));
export const activateSchoolSms = async (payload) => dataOf(await apiPatch(getApiUrl(API_ROUTES.schoolSms.activation), { ...payload, schoolId: Number(payload.schoolId), isEnabled: payload.isEnabled === true }));
export const getSchoolSmsTemplates = async (schoolId, config = {}) => {
  const payload = dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.templates), { ...config, params: { schoolId } }));
  return payload?.items ?? payload?.data ?? (Array.isArray(payload) ? payload : []);
};
export const createSchoolSmsTemplate = async (payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.templates), payload));
export const updateSchoolSmsTemplate = async (id, payload) => dataOf(await apiPatch(getApiUrl(API_ROUTES.schoolSms.template(id)), payload));
export const getStudentSmsRecipients = async (studentId, schoolId, config = {}) => {
  const payload = dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.recipients(studentId)), { ...config, params: { schoolId } }));
  return payload?.items ?? payload?.data ?? (Array.isArray(payload) ? payload : []);
};
export const previewStudentSms = async (studentId, payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.preview(studentId)), payload));
export const sendStudentSms = async (studentId, payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.send(studentId)), payload));
export const getStudentSmsHistory = async (studentId, { schoolId, page = 1, limit = 20 }, config = {}) => {
  const payload = dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.history(studentId)), { ...config, params: { schoolId, page, limit } }));
  const items = payload?.items ?? payload?.data ?? (Array.isArray(payload) ? payload : []);
  return { items, pagination: payload?.meta ?? payload?.pagination ?? { page, limit, total: items.length, lastPage: 1 } };
};
export const getAdminSystemSmsTemplates = async (event, config = {}) => { const data = dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.adminSystemTemplates), { ...config, params: { event: event || undefined } })); return data?.items ?? data?.data ?? (Array.isArray(data) ? data : []); };
export const createAdminSystemSmsTemplate = async (payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.adminSystemTemplates), payload));
export const updateAdminSystemSmsTemplate = async (id, payload) => dataOf(await apiPatch(getApiUrl(API_ROUTES.schoolSms.adminSystemTemplate(id)), payload));
export const getSystemSmsTemplates = async (schoolId, event, config = {}) => { const data = dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.systemTemplates), { ...config, params: { schoolId, event } })); return data?.items ?? data?.data ?? (Array.isArray(data) ? data : []); };
export const getSmsAutomationSettings = async (schoolId, config = {}) => dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.automationSettings), { ...config, params: { schoolId } }));
export const saveSmsAutomationSettings = async (payload) => dataOf(await apiPut(getApiUrl(API_ROUTES.schoolSms.adminAutomationSettings), payload));
export const executeInvoiceSmsReminders = async (payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.invoiceReminders), payload));
export const getSchoolSmsJobs = async (params, config = {}) => { const data = dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.jobs), { ...config, params: { schoolId: params.schoolId || undefined, supportFormId: params.supportFormId || undefined, event: params.event || undefined, status: params.status || undefined, page: params.page || 1, limit: params.limit || 20 } })); const items = data?.items ?? data?.data ?? []; const meta = data?.meta ?? data?.pagination ?? {}; return { items, pagination: { page: meta.page ?? params.page ?? 1, limit: meta.limit ?? params.limit ?? 20, total: meta.total ?? items.length, lastPage: meta.lastPage ?? 1 } }; };
export const getSchoolSmsJob = async (id, config = {}) => dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.job(id)), config));
export const retrySchoolSmsJob = async (id, schoolId) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.jobRetry(id)), { schoolId: Number(schoolId) }));
export const getSchoolSmsAccounting = async (params, config = {}) => dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.accounting), { ...config, params: { schoolId: params.schoolId || undefined, supportFormId: params.supportFormId || undefined, from: params.from || undefined, to: params.to || undefined } }));
export const getGlobalSmsAutomationSettings = async (config = {}) => dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.globalAutomationSettings), config));
export const saveGlobalSmsAutomationSettings = async (payload) => dataOf(await apiPut(getApiUrl(API_ROUTES.schoolSms.globalAutomationSettings), payload));
export const executeSchoolSmsTest = async (payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.executeTestSend), payload));
export const executeSystemTemplateTest = async (id, payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.systemTemplateTest(id)), payload));
export const executeSchoolTemplateTest = async (id, payload) => dataOf(await apiPost(getApiUrl(API_ROUTES.schoolSms.templateTest(id)), payload));
export const getSchoolSmsMessages = async (params, config = {}) => { const data = dataOf(await apiGet(getApiUrl(API_ROUTES.schoolSms.messages), { ...config, params: { schoolId: params.schoolId || undefined, status: params.status || undefined, event: params.event || undefined, from: params.from || undefined, to: params.to || undefined, page: params.page || 1, limit: params.limit || 20 } })); const items = data?.items ?? data?.data ?? []; const meta = data?.meta ?? data?.pagination ?? {}; return { items, pagination: { page: meta.page ?? params.page ?? 1, limit: meta.limit ?? params.limit ?? 20, total: meta.total ?? items.length, lastPage: meta.lastPage ?? 1 } }; };
