export const SERVICE_VARIABLE_LIMIT = 3;
export const SMS_VARIABLES = [
  { key: "student_name", label: "نام دانش‌آموز" },
  { key: "student_username", label: "نام کاربری" },
  { key: "student_code", label: "کد دانش‌آموز" },
  { key: "student_phone", label: "شماره موبایل" },
  { key: "student_ssn", label: "کد ملی" },
];
export const createIdempotencyKey = () => globalThis.crypto?.randomUUID?.() || "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); });
export const settingsPayload = (schoolId, form) => ({
  schoolId: Number(schoolId), lineType: form.lineType, sender: form.sender?.trim() || null,
  ...(form.apiKey?.trim() ? { apiKey: form.apiKey.trim() } : {}),
});
export const defaultSettingsPayload = (form) => ({
  sender: form.sender?.trim() || null,
  unitPrice: Number(form.unitPrice),
  ...(form.apiKey?.trim() ? { apiKey: form.apiKey.trim() } : {}),
});
export const credentialStatusOf = (settings) => settings?.credentialStatus || (settings?.hasApiKey ? "ready" : "missing");
export const defaultSystemAccountReady = (settings) => !!(
  settings?.encryptionReady && ["ready", "fallback"].includes(credentialStatusOf(settings)) && settings?.hasApiKey && settings?.sender && Number(settings?.unitPrice) > 0
);
export const apiErrorMessage = (error, fallback = "انجام عملیات ناموفق بود.") => {
  const value = error?.response?.data?.message ?? error?.response?.data?.error ?? error?.message;
  return Array.isArray(value) ? value.join("، ") : value || fallback;
};
export const addServiceToken = (form, variableKey) => {
  const variableKeys = (form.variableKeys || []).filter(Boolean).slice(0, SERVICE_VARIABLE_LIMIT);
  if (!variableKey || variableKeys.length >= SERVICE_VARIABLE_LIMIT || variableKeys.includes(variableKey)) return form;
  const next = variableKeys.length + 1;
  return { ...form, body: `${form.body || ""}${form.body ? " " : ""}{{token${next}}}`, variableKeys: [...variableKeys, variableKey] };
};
export const setServiceToken = (form, index, variableKey) => {
  const current = (form.variableKeys || []).filter(Boolean).slice(0, SERVICE_VARIABLE_LIMIT);
  if (variableKey) {
    const next = [...current]; next[index] = variableKey;
    return { ...form, variableKeys: next.filter(Boolean) };
  }
  const token = `{{token${index + 1}}}`;
  let body = (form.body || "").split(token).join("").replace(/\s{2,}/g, " ").trim();
  for (let position = index + 1; position < current.length; position += 1) body = body.split(`{{token${position + 1}}}`).join(`{{token${position}}}`);
  return { ...form, body, variableKeys: current.filter((_, position) => position !== index) };
};
export const canonicalServiceTemplate = (form) => ({ ...form, variableKeys: (form.variableKeys || []).filter(Boolean).slice(0, SERVICE_VARIABLE_LIMIT) });
export const validateTemplate = (form) => {
  if (!form.title?.trim() || !form.body?.trim()) return "عنوان و متن قالب الزامی است.";
  if (form.lineType === "service" && !form.providerTemplate?.trim()) return "نام قالب کاوه‌نگار برای خط خدماتی الزامی است.";
  if (form.lineType === "service" && form.variableKeys.length > SERVICE_VARIABLE_LIMIT) return "قالب خدماتی حداکثر سه token دارد.";
  return null;
};
