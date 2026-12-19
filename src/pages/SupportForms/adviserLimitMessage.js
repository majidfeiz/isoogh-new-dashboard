export function adviserLimitMessage(error) {
  const response = error?.response
  if (response?.status !== 409) return
  const body = response.data
  const data = body?.data ?? body
  if ((data?.code ?? body?.code) !== "MONTHLY_ADVISER_LIMIT") return
  const { period, capacity, requested, additionalAdvisers } = data
  const label = typeof period === "string" ? period : period?.jalaliLabel ?? period?.periodStart
  return `سقف مشاوران${label ? " در دوره " + label : ""} تکمیل شده است. ظرفیت ${capacity}، تعداد درخواستی ${requested} و مشاور اضافه مورد نیاز ${additionalAdvisers} است. هیچ مشاوری از این درخواست اضافه نشد. پس از پرداخت، دوباره اقدام کنید.`
}
