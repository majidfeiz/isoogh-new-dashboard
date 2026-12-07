import { apiGet, apiPatch, apiPost } from "../helpers/httpClient.jsx";
import { API_ROUTES, getApiUrl } from "../helpers/apiRoutes.jsx";

const unwrapData = (response) => response?.data?.data ?? response?.data ?? response ?? {};

export async function getChatAiSettings(config = {}) {
  return unwrapData(await apiGet(getApiUrl(API_ROUTES.chat.aiSettings), config));
}

export async function updateChatAiSettings(payload) {
  return unwrapData(await apiPatch(getApiUrl(API_ROUTES.chat.aiSettings), payload));
}

export async function testChatAiConnection() {
  return unwrapData(await apiPost(getApiUrl(API_ROUTES.chat.aiConnectionTest), {}));
}

export async function getChatAiRuns({ page = 1, limit = 20, schoolId, actorUserId, status } = {}) {
  const data = unwrapData(await apiGet(getApiUrl(API_ROUTES.chat.aiRuns), {
    params: {
      page,
      limit,
      schoolId: schoolId || undefined,
      actorUserId: actorUserId || undefined,
      status: status || undefined,
    },
  }));
  const items = data.items || data.data || [];
  const meta = data.meta || data.pagination || {};
  return {
    items,
    meta: {
      page: meta.page ?? page,
      limit: meta.limit ?? limit,
      total: meta.total ?? items.length,
      lastPage: meta.lastPage ?? Math.max(1, Math.ceil((meta.total || items.length) / limit)),
    },
  };
}

export async function sendChatAiMessage(conversationId, body) {
  return unwrapData(await apiPost(
    getApiUrl(API_ROUTES.chat.aiConversationMessages(conversationId)),
    { body }
  ));
}
