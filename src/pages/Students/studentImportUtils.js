export const DEFAULT_USE_USERNAME_AS_PHONE = false;

export const STUDENT_IMPORT_HEADERS = Object.freeze([
  "username", "name", "password", "phone", "ssn", "email", "birthday", "point",
  "phone_2", "phone_3", "shift", "city", "province", "region", "institute_type",
  "institute_name", "grade", "major", "decile", "scholarship_type", "gpa",
  "emergency_phone", "village", "religion", "relationship", "group_id",
  "voip_phone", "work_shift_id", "sexuality",
]);

export const STUDENT_IMPORT_SAMPLE_ROW = Object.freeze({
  username: "student.sample",
  name: "دانش‌آموز نمونه",
  password: "Pass123456",
  phone: "09120000000",
  ssn: "0012345678",
  email: "student.sample@example.com",
  birthday: "1385/01/01",
  point: "",
  phone_2: "",
  phone_3: "",
  shift: "صبح",
  city: "تهران",
  province: "تهران",
  region: "",
  institute_type: "دولتی",
  institute_name: "دبیرستان نمونه",
  grade: "دوازدهم",
  major: "ریاضی فیزیک",
  decile: "4",
  scholarship_type: "نیمه‌بورسیه",
  gpa: "12.37",
  emergency_phone: "",
  village: "",
  religion: "",
  relationship: "",
  group_id: "",
  voip_phone: "",
  work_shift_id: "",
  sexuality: "female",
});

export const studentImportSampleRows = () => [
  STUDENT_IMPORT_HEADERS,
  STUDENT_IMPORT_HEADERS.map((header) => STUDENT_IMPORT_SAMPLE_ROW[header] ?? ""),
];

export const appendStudentCreateImportFields = (
  formData,
  { schoolId, defaultPassword, useUsernameAsPhone = DEFAULT_USE_USERNAME_AS_PHONE } = {}
) => {
  if (schoolId) formData.append("schoolId", schoolId);
  if (defaultPassword) formData.append("defaultPassword", defaultPassword);
  formData.append("useUsernameAsPhone", String(Boolean(useUsernameAsPhone)));
  return formData;
};

export function allowedStudentImports(status, { canCreate, canArchive, canUnarchive }) {
  const modes = []
  if (status === "active" || status === "all") {
    if (canCreate) modes.push("create")
    if (canArchive) modes.push("archive")
  }
  if (canUnarchive && (status === "archived" || status === "all")) modes.push("unarchive")
  return modes
}

export function studentImportSummary(result) {
  if (!result) return null
  const failures = Number(result.failedRows) > 0 || result.status === "failed"
  const partial = Number(result.processedRows) > 0 && Number(result.failedRows) > 0
  const conflicts = Array.isArray(result.conflictRowNumbers)
    ? result.conflictRowNumbers.filter(n => Number.isSafeInteger(n) && n > 1).map(n => n.toLocaleString("fa-IR", { useGrouping: false })).join("، ")
    : ""
  if (partial) return { color: "warning", icon: "bx-error", title: "بخشی از ردیف‌ها ثبت شد", conflicts }
  if (failures) return { color: "danger", icon: "bx-x-circle", title: "ورود فایل ناموفق بود", conflicts }
  return { color: "success", icon: "bx-check-circle", title: "ورود فایل با موفقیت انجام شد", conflicts }
}
