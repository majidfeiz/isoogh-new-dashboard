import { toTehranOffsetIso } from "../CallReminders/callReminderUtils.js";

export const CALL_ACCESS_TYPES = [
  { value: "payment_extension", label: "تمدید مهلت پرداخت" },
  { value: "temporary_call_access", label: "دسترسی موقت تماس" },
];

export const formatCallAccessDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" }).format(date);
};

export const callAccessStatus = (item) => {
  if (!item?.isRestricted) return { color: "success", label: "بدون محدودیت مالی" };
  if (item?.activeOverride && item.callingAllowed) return { color: "warning", label: `مجاز تا ${formatCallAccessDate(item.activeOverride.expiresAt)}` };
  return { color: "danger", label: "تماس مسدود" };
};

export const overrideStatus = (item, now = Date.now()) => {
  if (item?.isRevoked || item?.revokedAt) return { color: "secondary", label: "لغوشده" };
  if (new Date(item?.startsAt).getTime() > now) return { color: "info", label: "زمان‌بندی‌شده" };
  const expires = new Date(item?.expiresAt).getTime();
  if (Number.isFinite(expires) && expires <= now) return { color: "dark", label: "منقضی‌شده" };
  return { color: "success", label: "فعال" };
};

export const countdownText = (expiresAt, now = Date.now()) => {
  const remaining = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(remaining) || remaining <= 0) return "منقضی‌شده";
  const totalMinutes = Math.floor(remaining / 60000); const days = Math.floor(totalMinutes / 1440); const hours = Math.floor((totalMinutes % 1440) / 60); const minutes = totalMinutes % 60;
  return [days ? `${days.toLocaleString("fa-IR")} روز` : "", hours ? `${hours.toLocaleString("fa-IR")} ساعت` : "", `${minutes.toLocaleString("fa-IR")} دقیقه`].filter(Boolean).join(" و ");
};

export const validateCallAccessOverride = (form, now = Date.now()) => {
  const errors = {};
  const startsAt = form.startsAt ? toTehranOffsetIso(form.startsAt) : "";
  const expiresAt = form.expiresAt ? toTehranOffsetIso(form.expiresAt) : "";
  if (!expiresAt || new Date(expiresAt).getTime() <= now) errors.expiresAt = "زمان پایان باید در آینده باشد.";
  if (startsAt && expiresAt && new Date(expiresAt).getTime() <= new Date(startsAt).getTime()) errors.expiresAt = "زمان پایان باید بعد از زمان شروع باشد.";
  if (String(form.reason || "").trim().length < 5) errors.reason = "دلیل اعطای مهلت باید حداقل ۵ کاراکتر باشد.";
  if (form.invoiceId && (!Number.isInteger(Number(form.invoiceId)) || Number(form.invoiceId) <= 0)) errors.invoiceId = "شناسه فاکتور معتبر نیست.";
  return { errors, payload: { invoiceId: form.invoiceId || undefined, type: form.type, startsAt: startsAt || undefined, expiresAt, reason: String(form.reason || "").trim() } };
};

export const billingCallAccessFieldErrors = (error) => {
  if (error?.response?.status !== 400) return {};
  const data = error.response.data?.data ?? error.response.data ?? {}; const source = data.errors ?? data.message?.errors ?? data.message;
  if (source && !Array.isArray(source) && typeof source === "object") return Object.fromEntries(Object.entries(source).map(([key, value]) => [key, Array.isArray(value) ? value.join("، ") : String(value)]));
  const messages = Array.isArray(source) ? source : source ? [source] : [];
  return messages.reduce((result, message) => {
    const text = typeof message === "string" ? message : message?.message || "";
    const inferred = /invoiceId|فاکتور|مدرسه دیگر|مجموعه دیگر/i.test(text) ? "invoiceId" : /expiresAt|زمان پایان|تاریخ پایان|آینده/i.test(text) ? "expiresAt" : /startsAt|زمان شروع|تاریخ شروع/i.test(text) ? "startsAt" : /reason|دلیل|کاراکتر/i.test(text) ? "reason" : "";
    const field = message?.field || message?.property || inferred;
    return field ? { ...result, [field]: text } : result;
  }, {});
};
