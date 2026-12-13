import { apiGet } from "../helpers/httpClient.jsx";
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";

export const incomingPerformanceQueryKey = (accountId, query) => ["incoming-call-performance", accountId, ...["schoolId", "formId", "page", "limit", "studentName", "ssn", "studentUsername", "supporterId", "supporterName", "supporterPhone", "from", "to"].map((key) => query[key] || "")];
export async function getIncomingCallPerformance(query, signal) {
  const params = new URLSearchParams();
  for (const key of ["schoolId", "formId", "page", "limit", "supporterId", "supporterName", "supporterPhone", "from", "to"]) if (query[key] !== "" && query[key] != null) params.set(key, String(query[key]).trim());
  const searchKey = ["studentName", "ssn", "studentUsername"].find((key) => query[key]?.trim());
  if (searchKey) params.set(searchKey, query[searchKey].trim());
  const response = await apiGet(getApiUrl(API_ROUTES.billing.incomingCallPerformanceReports), { params, signal, silent: true });
  return response?.data?.data ?? response?.data;
}

export async function exportIncomingCallPerformance(query) {
  const params = new URLSearchParams();
  for (const key of ["schoolId", "formId", "supporterId", "supporterName", "supporterPhone", "from", "to"]) if (query[key] !== "" && query[key] != null) params.set(key, String(query[key]).trim());
  const searchKey = ["studentName", "ssn", "studentUsername"].find((key) => query[key]?.trim());
  if (searchKey) params.set(searchKey, query[searchKey].trim());
  try {
    const response = await apiGet(getApiUrl(API_ROUTES.billing.incomingCallPerformanceReports + "/export"), { params, responseType: "blob", silent: true });
    if (response.data?.type?.includes("json")) throw { response: { status: response.status, data: response.data } };
    return response.data;
  } catch (error) {
    const data = error?.response?.data;
    if (data instanceof Blob) {
      try { error.response.data = JSON.parse(await data.text()); } catch (_) { error.response.data = {}; }
    }
    throw error;
  }
}
