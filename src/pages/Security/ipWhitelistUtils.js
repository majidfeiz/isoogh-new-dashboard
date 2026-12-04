export const isValidIp = (value) => {
  const ip = String(value || "").trim();
  if (!ip || ip.includes("/")) return false;
  if (ip.includes(":")) { try { const url = new URL(`http://[${ip}]/`); return Boolean(url.hostname); } catch { return false; } }
  const parts = ip.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255 && String(Number(part)) === part);
};
export const validateWhitelist = (form, editing = false) => {
  const errors = {};
  if (!editing && !isValidIp(form.ipAddress)) errors.ipAddress = "یک IPv4 یا IPv6 معتبر و بدون CIDR وارد کنید.";
  const title = form.title.trim();
  if (title.length < 2 || title.length > 120) errors.title = "عنوان باید بین ۲ تا ۱۲۰ کاراکتر باشد.";
  if (form.reason.length > 500) errors.reason = "دلیل حداکثر ۵۰۰ کاراکتر است.";
  return errors;
};
export const whitelistError = (error, fallback) => {
  const status = error?.response?.status; const requestId = error?.response?.data?.requestId || error?.response?.headers?.["x-request-id"];
  if (status === 403) return "این قابلیت فقط برای ادمین سامانه مجاز است";
  if (status === 404) return "رکورد لیست سفید یافت نشد";
  if (status === 409) return "این IP قبلاً در لیست سفید ثبت شده است";
  if (status === 500) return `خطای داخلی سرور رخ داد.${requestId ? ` شناسه درخواست: ${requestId}` : ""}`;
  return fallback;
};
