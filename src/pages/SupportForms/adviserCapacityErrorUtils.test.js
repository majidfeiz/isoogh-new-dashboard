/* eslint-env jest */
import { adviserCapacityConflict } from "./adviserCapacityErrorUtils.js"
const conflict = (data) => adviserCapacityConflict({ response: { status: 409, data } }).message

test("prioritizes top-level server errors and does not invent missing fields", () => {
  expect(conflict({ message: "خطای قدیمی", data: { capacity: 100 } })).toBe("خطای قدیمی")
  expect(conflict({ code: "OTHER", message: "پیام", caseId: 41 })).toBe("پیام · کد پیگیری 41")
  expect(conflict({ code: "MONTHLY_STUDENT_LIMIT", message: "محدودیت", requested: 0, capacity: 10 })).toBe(
    "محدودیت",
  )
  expect(
    conflict({ code: "ADVISER_CAPACITY_INVOICE_REQUIRED", message: "صدور فاکتور", remainingCapacity: 0 }),
  ).toBe("صدور فاکتور · ظرفیت آزاد 0")
  expect(adviserCapacityConflict({ response: { status: 403 } })).toBeNull()
})

test("adviser totals use server period, consumption, shortfall and selection", () => {
  const message = conflict({
    code: "MONTHLY_ADVISER_LIMIT",
    period: "1406/02",
    capacity: 50,
    usedBefore: 49,
    newAdvisers: 3,
    requested: 52,
    additionalAdvisers: 2,
    selection: { removeCount: 1 },
  })
  expect(message).toMatch(/1406\/02.*50.*49.*3.*یکتای.*52.*کسری کل 2.*تیک.*1/)
  expect(message).not.toMatch(/دانش‌آموز|undefined|پرداخت/)
})
