export const SYSTEM_TEMPLATE_EVENTS = {
  call_reminder: ["student_name", "adviser_name", "next_call_at", "student_code"],
  low_balance: ["school_name", "manager_name", "wallet_balance", "threshold"],
  unpaid_invoice: ["school_name", "manager_name", "invoice_number", "invoice_amount", "invoice_due_at"],
  general: ["student_name", "student_username", "student_code", "student_phone", "student_ssn"],
};
export const usedTokenCount = (body = "") => [1, 2, 3].filter((number) => body.includes(`{{token${number}}}`)).length;
export const validateSystemTemplate = (form) => {
  if (!form.title?.trim() || !form.providerTemplate?.trim() || !form.body?.trim()) return "عنوان، کد Lookup و متن قالب الزامی است.";
  if (!SYSTEM_TEMPLATE_EVENTS[form.event]) return "رویداد قالب معتبر نیست.";
  if ((form.tokenBindings || []).length > 3) return "حداکثر سه binding مجاز است.";
  if ((form.tokenBindings || []).some((binding) => !SYSTEM_TEMPLATE_EVENTS[form.event].includes(binding))) return "binding انتخاب‌شده برای این رویداد مجاز نیست.";
  if (usedTokenCount(form.body) > (form.tokenBindings || []).filter(Boolean).length) return "برای هر token استفاده‌شده یک binding لازم است.";
  return null;
};
export const previewSystemTemplate = (body, bindings = []) => { const sample = { student_name: "علی رضایی", adviser_name: "خانم احمدی", next_call_at: "۱۴۰۵/۰۹/۱۰ ۱۴:۳۰", student_code: "۱۲۳۴", school_name: "دبیرستان نمونه", manager_name: "مدیر مجموعه", wallet_balance: "۵۰٬۰۰۰", threshold: "۱۰۰٬۰۰۰", invoice_number: "۱۴۰۵-۱۰۰۱", invoice_amount: "۲٬۵۰۰٬۰۰۰", invoice_due_at: "۱۴۰۵/۰۹/۱۵", student_username: "ali.rezaei", student_phone: "09121234567", student_ssn: "0012345678" }; return [1, 2, 3].reduce((text, number) => { const token = `{{token${number}}}`; return text.split(token).join(sample[bindings[number - 1]] || token); }, body || ""); };
