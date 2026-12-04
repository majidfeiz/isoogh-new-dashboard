import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";
import { apiGet, apiPost, apiPut } from "../helpers/httpClient.jsx";

const unwrap = (response) => response?.data?.data ?? response?.data ?? {};

export async function getIpBans(params = {}) {
  const data = unwrap(await apiGet(getApiUrl(API_ROUTES.auth.adminIpBans), { params }));
  const items = Array.isArray(data.items) ? data.items : [];
  const meta = data.meta ?? {};
  return {
    items,
    meta: {
      page: Number(meta.page ?? params.page ?? 1),
      limit: Number(meta.limit ?? params.limit ?? 20),
      total: Number(meta.total ?? items.length),
      lastPage: Number(meta.lastPage ?? 1),
    },
  };
}

export async function getIpBan(ip) {
  return unwrap(await apiGet(getApiUrl(API_ROUTES.auth.adminIpBan(ip)), { silent: true }));
}

export async function unblockIpBan(ip, { reason, resetStrikes = false }) {
  return unwrap(await apiPost(
    getApiUrl(API_ROUTES.auth.adminIpBanUnblock(ip)),
    { reason, resetStrikes: resetStrikes === true },
    { silent: true }
  ));
}

export async function getIpBanSettings() {
  return unwrap(await apiGet(getApiUrl(API_ROUTES.auth.adminIpBanSettings), { silent: true }));
}

export async function updateIpBanSettings(payload) {
  return unwrap(await apiPut(getApiUrl(API_ROUTES.auth.adminIpBanSettings), payload, { silent: true }));
}
