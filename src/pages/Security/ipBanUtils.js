export const IP_BAN_STATUS = Object.freeze({
  active: { label: "مسدود فعال", color: "danger" },
  expired: { label: "مسدودی منقضی‌شده", color: "warning" },
  unblocked: { label: "رفع مسدودی‌شده", color: "success" },
});

export const IP_BAN_REASON = Object.freeze({
  captcha: "تلاش ناموفق کپچا",
  login: "ورود ناموفق",
  verify_otp: "تأیید OTP ناموفق",
  forgot_password: "درخواست فراموشی رمز",
  reset_password: "بازنشانی رمز ناموفق",
});

export const formatIpBanDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }).format(date);
};

export const remainingDuration = (blockedUntil, now = Date.now()) => {
  const end = new Date(blockedUntil).getTime();
  if (!Number.isFinite(end) || end <= now) return "پایان یافته";
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [days ? `${days} روز` : "", hours ? `${hours} ساعت` : "", minutes ? `${minutes} دقیقه` : "", `${secs} ثانیه`].filter(Boolean).join(" و ");
};

export const ipBanErrorMessage = (error, fallback = "انجام درخواست با خطا مواجه شد.") => {
  const status = error?.response?.status;
  const payload = error?.response?.data?.data ?? error?.response?.data ?? {};
  const raw = Array.isArray(payload?.message) ? payload.message.join("، ") : payload?.message;
  if (status === 400) return raw || "اطلاعات ارسالی معتبر نیست.";
  if (status === 403) return "این قابلیت فقط برای ادمین سامانه مجاز است";
  if (status === 404) return "سابقه مسدودی برای این IP یافت نشد";
  if (status === 429) return raw || "تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.";
  if (status >= 500) {
    const requestId = payload?.requestId || payload?.request_id || error?.response?.headers?.["x-request-id"];
    return `خطای داخلی سرور رخ داد.${requestId ? ` شناسه درخواست: ${requestId}` : ""}`;
  }
  return fallback;
};

export const toIsoOrUndefined = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};
