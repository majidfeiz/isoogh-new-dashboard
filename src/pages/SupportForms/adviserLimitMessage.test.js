import { adviserLimitMessage } from "./adviserLimitMessage.js"

test("monthly capacity conflict rejects the whole group and reports projected unique seats", () => {
  const data = { code: "MONTHLY_ADVISER_LIMIT", period: "1406/02", capacity: 50, requested: 52, additionalAdvisers: 2 }
  expect(adviserLimitMessage({ response: { status: 409, data } })).toMatch(/1406\/02.*50.*یکتای.*52.*کسری 2.*هیچ مشاوری/)
  expect(adviserLimitMessage({ response: { status: 403, data } })).toBeUndefined()
})
