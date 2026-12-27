// src/services/supportFormService.jsx
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "../helpers/httpClient.jsx";
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";

export const normalizeSupportFormActive = (value) => Number(value) === 1;
export const normalizeSupportFormActiveValue = (value) => (normalizeSupportFormActive(value) ? 1 : 0);

export const normalizeSupportFormAdviserConnections = (items = [], supportFormId) => {
  const connections = new Map();

  items.forEach((item, index) => {
    const adviserId = item?.adviser_id ?? item?.adviser?.id;
    const formId = item?.support_form_id ?? item?.supportFormId ?? supportFormId;
    const key = adviserId != null && formId != null
      ? `${formId}:${adviserId}`
      : `row:${item?.id ?? index}`;
    const normalizedActive = normalizeSupportFormActiveValue(item?.is_active);
    const existing = connections.get(key);

    connections.set(key, existing
      ? { ...existing, ...item, is_active: Math.min(existing.is_active, normalizedActive) }
      : { ...item, is_active: normalizedActive });
  });

  return [...connections.values()];
};

export async function getSupportForms({
  page = 1,
  limit = 10,
  search = "",
  schoolId,
  gradeId,
  sortBy,
  sortOrder,
  signal,
} = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.list);
  const response = await apiGet(url, {
    params: {
      page,
      limit,
      search: search || undefined,
      schoolId: schoolId || undefined,
      gradeId: gradeId || undefined,
      sortBy: sortBy || undefined,
      sortOrder: sortOrder || undefined,
    },
    signal,
  });

  const payload = response?.data;
  const data = payload?.data || {};
  const items = (data.items || data.data || []).map((item) => ({
    ...item,
    is_active: normalizeSupportFormActiveValue(item?.is_active),
  }));
  const pagination = data.meta || data.pagination || payload?.meta || {};

  return {
    items,
    pagination: {
      page: pagination.page ?? page,
      limit: pagination.limit ?? limit,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || limit))
          : 1),
    },
  };
}

export async function getSupportForm(id) {
  const url = getApiUrl(API_ROUTES.supportForms.detail(id));
  const res = await apiGet(url);
  return res?.data?.data || res?.data;
}

export async function getSupportFormTagOptions({ schoolId, search = "", page = 1, limit = 20 } = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.tagOptions);
  const response = await apiGet(url, {
    params: { schoolId: Number(schoolId), search, page, limit },
  });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = Array.isArray(data) ? data : data.items || data.data || [];
  const meta = data.meta || data.pagination || {};
  return {
    items: items.map((item) => ({ id: Number(item.id), name: item.name || `تگ ${item.id}` })),
    pagination: {
      page: meta.page ?? page,
      limit: meta.limit ?? limit,
      total: meta.total ?? items.length,
      lastPage: meta.lastPage ?? (meta.total ? Math.ceil(meta.total / (meta.limit || limit)) : 1),
    },
  };
}

async function getQuestionHintOptions(route, { schoolId, search = "", page = 1, limit = 20 } = {}) {
  const response = await apiGet(getApiUrl(route), {
    params: { schoolId: Number(schoolId), search, page, limit },
  });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = Array.isArray(data) ? data : data.items || data.data || [];
  const meta = data.meta || data.pagination || {};
  return {
    items: items.map((item) => ({ id: Number(item.id), title: item.title || `#${item.id}` })),
    pagination: {
      page: meta.page ?? page,
      limit: meta.limit ?? limit,
      total: meta.total ?? items.length,
      lastPage: meta.lastPage ?? (meta.total ? Math.ceil(meta.total / (meta.limit || limit)) : 1),
    },
  };
}

export function getQuestionHintFormOptions(params = {}) {
  return getQuestionHintOptions(API_ROUTES.supportForms.questionHintFormOptions, params);
}

export function getQuestionHintQuestionOptions(sourceFormId, params = {}) {
  return getQuestionHintOptions(
    API_ROUTES.supportForms.questionHintQuestionOptions(sourceFormId),
    params
  );
}

export async function createSupportForm(payload) {
  const url = getApiUrl(API_ROUTES.supportForms.create);
  const res = await apiPost(url, payload);
  return res.data;
}

export async function updateSupportForm(id, payload) {
  const url = getApiUrl(API_ROUTES.supportForms.update(id));
  const res = await apiPut(url, payload, { handleConflictInline: true });
  return res.data;
}

export async function deleteSupportForm(id) {
  const url = getApiUrl(API_ROUTES.supportForms.delete(id));
  const res = await apiDelete(url);
  return res.data;
}

export async function getSupportFormAdvisers(id, params = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.advisers(id));
  const response = await apiGet(url, { params });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = normalizeSupportFormAdviserConnections(data.items || data.data || [], id);
  const pagination = data.meta || data.pagination || {};

  return {
    items,
    pagination: {
      page: pagination.page ?? params.page ?? 1,
      limit: pagination.limit ?? params.limit ?? 10,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || params.limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || params.limit || 10))
          : 1),
    },
  };
}

export async function getSupportFormAdviserCandidates(id, params = {}, signal) {
  const url = getApiUrl(API_ROUTES.supportForms.adviserCandidates(id));
  const response = await apiGet(url, { params, signal });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = data.items || data.data || [];
  const pagination = data.meta || data.pagination || {};

  return {
    items,
    pagination: {
      page: pagination.page ?? params.page ?? 1,
      limit: pagination.limit ?? params.limit ?? 10,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || params.limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || params.limit || 10))
          : 1),
    },
  };
}

export async function upsertSupportFormAdviser(id, payload) {
  const url = getApiUrl(API_ROUTES.supportForms.advisers(id));
  const res = await apiPost(url, payload, { handleConflictInline: true });
  return res.data;
}

export async function detachSupportFormAdviser(id, adviserId) {
  const url = getApiUrl(API_ROUTES.supportForms.detachAdviser(id, adviserId));
  const res = await apiDelete(url);
  return res.data;
}

export async function getSupportFormAdviserStudents(id, adviserId, params = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.adviserStudents(id, adviserId));
  const response = await apiGet(url, { params });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = data.items || data.data || [];
  const pagination = data.meta || data.pagination || {};

  return {
    items,
    pagination: {
      page: pagination.page ?? params.page ?? 1,
      limit: pagination.limit ?? params.limit ?? 10,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || params.limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || params.limit || 10))
          : 1),
    },
  };
}

export async function setSupportFormAdviserStudentArchive(id, adviserId, assignmentId, schoolId, restore = false) {
  const assignmentRoute = API_ROUTES.supportForms.adviserStudentAssignment(id, adviserId, assignmentId);
  const route = `${assignmentRoute}/${restore ? "restore" : "archive"}`;
  const response = await apiPatch(getApiUrl(route), null, { handleConflictInline: true, params: { schoolId } });
  return response?.data?.data ?? response?.data;
}

export async function getSupportFormAdviserStudentCandidates(id, adviserId, params = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.adviserStudentCandidates(id, adviserId));
  const response = await apiGet(url, { params });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = data.items || data.data || [];
  const pagination = data.meta || data.pagination || {};

  return {
    items,
    pagination: {
      page: pagination.page ?? params.page ?? 1,
      limit: pagination.limit ?? params.limit ?? 10,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || params.limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || params.limit || 10))
          : 1),
    },
  };
}

export async function attachSupportFormAdviserStudents(id, adviserId, payload) {
  const url = getApiUrl(API_ROUTES.supportForms.adviserStudents(id, adviserId));
  const res = await apiPost(url, payload, { handleConflictInline: true });
  return res.data;
}

export async function attachSupportFormAdviserStudentsByTag(id, adviserId, payload) {
  const url = getApiUrl(API_ROUTES.supportForms.adviserStudentsByTag(id, adviserId));
  const res = await apiPost(url, payload, { handleConflictInline: true });
  return res.data;
}

export async function detachSupportFormAdviserStudent(id, adviserId, studentId) {
  const url = getApiUrl(
    API_ROUTES.supportForms.detachAdviserStudent(id, adviserId, studentId)
  );
  const res = await apiDelete(url);
  return res.data;
}

export async function detachSupportFormAdviserStudents(id, adviserId) {
  const url = getApiUrl(API_ROUTES.supportForms.detachAdviserStudents(id, adviserId));
  const res = await apiDelete(url);
  return res.data;
}

export async function getSupportFormCopyPreview(id, schoolId, signal, dates = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.copyPreview(id));
  const res = await apiGet(url, { params: { schoolId, ...dates }, signal, silent: true });
  return res.data?.data ?? res.data;
}

export async function copySupportForm(id, body = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.copy(id));
  const res = await apiPost(url, body, { silent: true });
  return res.data;
}

export async function getSupportFormQuestions(id, params = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.questions(id));
  const response = await apiGet(url, { params });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  return Array.isArray(data) ? data : data.items || data.data || [];
}

export async function upsertSupportFormQuestion(id, payload) {
  const url = getApiUrl(API_ROUTES.supportForms.questions(id));
  const res = await apiPost(url, payload);
  return res.data;
}

export async function deleteSupportFormQuestion(id, qId) {
  const url = getApiUrl(API_ROUTES.supportForms.question(id, qId));
  const res = await apiDelete(url);
  return res.data;
}

export async function toggleSupportFormAdviserActive(id, adviserId, isActive) {
  if (typeof isActive !== "boolean" && isActive !== 0 && isActive !== 1) {
    throw new TypeError("isActive must be boolean or numeric 0 or 1");
  }
  const url = getApiUrl(API_ROUTES.supportForms.toggleAdviserActive(id, adviserId));
  const res = await apiPost(url, { is_active: isActive === true || isActive === 1 ? 1 : 0 }, { handleConflictInline: true });
  const connection = res?.data?.data ?? res?.data ?? {};
  return { ...connection, is_active: normalizeSupportFormActiveValue(connection?.is_active) };
}

export async function bulkAttachSupportFormAdvisers(id, adviserIds) {
  const url = getApiUrl(API_ROUTES.supportForms.setAdvisers(id));
  const res = await apiPost(url, { adviser_ids: adviserIds }, { handleConflictInline: true });
  return res.data;
}

export async function detachSupportFormAdviserByBody(id, adviserId) {
  const url = getApiUrl(API_ROUTES.supportForms.delAdvisers(id));
  const res = await apiPost(url, { adviser_id: adviserId });
  return res.data;
}

export async function getSupportFormAllStudents(id, params = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.formStudents(id));
  const response = await apiGet(url, { params });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = data.items || data.data || [];
  const pagination = data.meta || data.pagination || {};
  return {
    items,
    pagination: {
      page: pagination.page ?? params.page ?? 1,
      limit: pagination.limit ?? params.limit ?? 10,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || params.limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || params.limit || 10))
          : 1),
    },
  };
}

export async function getSupportFormInterruptedCalls(id, params = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.interruptedCalls(id));
  const response = await apiGet(url, { params });
  const payload = response?.data;
  const data = payload?.data ?? payload ?? {};
  const items = data.items || data.data || [];
  const pagination = data.meta || data.pagination || {};
  return {
    items,
    pagination: {
      page: pagination.page ?? params.page ?? 1,
      limit: pagination.limit ?? params.limit ?? 10,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || params.limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || params.limit || 10))
          : 1),
    },
  };
}

export async function changeStudentSupportFormStatus(payload) {
  const url = getApiUrl(API_ROUTES.supportForms.changeStudentStatus);
  const res = await apiPost(url, payload);
  return res.data;
}

export async function getStudentSupportFormStatus(payload) {
  const url = getApiUrl(API_ROUTES.supportForms.getStudentStatus);
  const res = await apiPost(url, payload);
  return res.data;
}

export async function getAdviserInterruptedCallsList(payload = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.adviserInterruptedCalls);
  const res = await apiPost(url, payload);
  const data = res?.data?.data ?? res?.data ?? {};
  const items = data.items || data.data || [];
  const pagination = data.meta || data.pagination || {};
  return {
    items,
    pagination: {
      page: pagination.page ?? payload.page ?? 1,
      limit: pagination.limit ?? payload.limit ?? 10,
      total: pagination.total ?? items.length,
      lastPage:
        pagination.lastPage ??
        (pagination.total && (pagination.limit || payload.limit)
          ? Math.ceil((pagination.total || 0) / (pagination.limit || payload.limit || 10))
          : 1),
    },
  };
}

export async function autoImportAdviserStudents(id, adviserId) {
  const url = getApiUrl(API_ROUTES.supportForms.setAdviserStudents(id, adviserId));
  const res = await apiGet(url, { handleConflictInline: true });
  return res.data;
}

export async function getAllSupportForms() {
  const url = getApiUrl(API_ROUTES.supportForms.allForms);
  const res = await apiGet(url);
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : data.items || data.data || [];
}

export async function getSupportFormQuestionsOrForms(params = {}) {
  const url = getApiUrl(API_ROUTES.supportForms.questionsOrForms);
  const res = await apiGet(url, { params });
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : data.items || data.data || [];
}
