export const REMINDER_VARIABLES = [
  ["student_name", "نام دانش‌آموز"], ["student_username", "نام کاربری"], ["student_code", "کد دانش‌آموز"],
  ["student_phone", "موبایل"], ["student_ssn", "کد ملی"], ["adviser_name", "نام مشاور"],
  ["next_call_at", "زمان تماس"], ["student_url", "لینک دانش‌آموز"], ["support_form_url", "لینک فرم"],
];
export const offsetParts = (minutes = 0) => { const value = Math.max(0, Number(minutes) || 0); return { days: Math.floor(value / 1440), hours: Math.floor((value % 1440) / 60), minutes: value % 60 }; };
export const toOffsetMinutes = ({ days, hours, minutes }) => Math.max(0, (Number(days) || 0) * 1440 + (Number(hours) || 0) * 60 + (Number(minutes) || 0));
export const validateReminderStages = (stages = []) => {
  for (const stage of stages) {
    if (!stage.title?.trim()) return "عنوان همه مراحل الزامی است.";
    if (["sms", "both"].includes(stage.channel) && !stage.smsTemplateId && !stage.messageText?.trim()) return `برای مرحله «${stage.title}» قالب پیامک یا متن fallback لازم است.`;
    if (["bale", "both"].includes(stage.channel) && !stage.baleTemplateId?.trim()) return `شناسه قالب خدماتی Bale برای مرحله «${stage.title}» الزامی است.`;
  }
  return null;
};
export const toTehranOffsetIso = (value, includeSeconds = false) => {
  if (!value) return "";
  const date = typeof value?.toDate === "function" ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${includeSeconds ? pad(date.getSeconds()) : "00"}+03:30`;
};
export const formatReminderDate = (value, timezone = "Asia/Tehran") => {
  if (!value) return "—"; const date = new Date(value); if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: timezone || "Asia/Tehran", dateStyle: "medium", timeStyle: "short" }).format(date);
};
export const newReminderStage = () => ({ clientId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`, title: "", offsetMinutes: 0, channel: "sms", smsTemplateId: "", baleTemplateId: "", messageText: "", isActive: true });
export const buildReminderSettingsPayload = ({ schoolId, supportFormId, form, credentialSource }) => ({
  schoolId: Number(schoolId), supportFormId: Number(supportFormId), isEnabled: !!form.isEnabled,
  timezone: form.timezone || "Asia/Tehran",
  stages: form.stages.map((source) => {
    const { clientId, id, createdAt, updatedAt, smsTemplateId, systemSmsTemplateId, ...stage } = source;
    const includesSms = ["sms", "both"].includes(stage.channel);
    return {
      title: stage.title.trim(), offsetMinutes: Number(stage.offsetMinutes) || 0, channel: stage.channel,
      ...(credentialSource === "system"
        ? { systemSmsTemplateId: includesSms && smsTemplateId ? Number(smsTemplateId) : null }
        : { smsTemplateId: includesSms && smsTemplateId ? Number(smsTemplateId) : null }),
      baleTemplateId: ["bale", "both"].includes(stage.channel) ? stage.baleTemplateId?.trim() || null : null,
      messageText: stage.messageText?.trim() || null, isActive: !!stage.isActive,
    };
  }),
});
