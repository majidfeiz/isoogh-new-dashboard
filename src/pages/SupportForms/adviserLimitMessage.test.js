import { adviserLimitMessage } from "./adviserLimitMessage.js"

test("monthly capacity conflict rejects the whole group and requires manual retry", () => {
  const data = { code: "MONTHLY_ADVISER_LIMIT", period: "1406/02", capacity: 50, requested: 52, additionalAdvisers: 2 }
  expect(adviserLimitMessage({ response: { status: 409, data } })).toMatch(/1406\/02.*50.*52.*2.*هیچ مشاوری.*پس از پرداخت/)
  expect(adviserLimitMessage({ response: { status: 403, data } })).toBeUndefined()
})
