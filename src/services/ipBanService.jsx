import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "../helpers/httpClient.jsx";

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

export async function getIpWhitelist(params = {}) {
  const data = unwrap(await apiGet(getApiUrl(API_ROUTES.auth.adminIpBanWhitelist), { params, silent: true }));
  const items = Array.isArray(data.items) ? data.items : [];
  return { items, meta: { page: Number(data.meta?.page ?? params.page ?? 1), limit: Number(data.meta?.limit ?? params.limit ?? 20), total: Number(data.meta?.total ?? items.length), lastPage: Number(data.meta?.lastPage ?? 1) } };
}
export const createIpWhitelist = async (payload) => unwrap(await apiPost(getApiUrl(API_ROUTES.auth.adminIpBanWhitelist), payload, { silent: true }));
export const updateIpWhitelist = async (id, payload) => unwrap(await apiPatch(getApiUrl(API_ROUTES.auth.adminIpBanWhitelistItem(id)), payload, { silent: true }));
export const deleteIpWhitelist = async (id) => unwrap(await apiDelete(getApiUrl(API_ROUTES.auth.adminIpBanWhitelistItem(id)), { silent: true }));
