export const asciiDigits = (value = "") => String(value)
  .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
  .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));

export const captchaAnswerValue = (value = "") => asciiDigits(value).replace(/\D/g, "").slice(0, 6);

export const authSecurityError = (error) => {
  const payload = error?.response?.data?.data ?? error?.response?.data ?? {};
  return {
    status: error?.response?.status,
    code: payload?.code,
    message: Array.isArray(payload?.message) ? payload.message.join("، ") : payload?.message,
    retryAfter: Math.max(0, Number(payload?.retryAfter) || 0),
    blockedUntil: payload?.blockedUntil || null,
  };
};

export const isPasswordResetRequired = (error) => {
  const payload = error?.response?.data?.data ?? error?.response?.data ?? {};
  return error?.response?.status === 401 && payload?.code === "PASSWORD_RESET_REQUIRED";
};

export const captchaPayload = (challenge, answer) => ({
  captchaToken: challenge?.captchaToken || "",
  captchaAnswer: captchaAnswerValue(answer),
});
