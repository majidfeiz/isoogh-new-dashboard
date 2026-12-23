import moment from "moment-timezone"
import { isValidJalaaliDate, toGregorian, jalaaliMonthLength } from "jalaali-js"
import { createDefaultJalaliMonthRange } from "../../helpers/jalaliDateOnly"

const zone = "Asia/Tehran"
export const dayOf = (seconds) =>
  seconds == null || seconds === ""
    ? ""
    : createDefaultJalaliMonthRange(zone, new Date(Number(seconds) * 1000))
        .endDate

export function currentMonth(now = new Date()) {
  const { startDate, endDate } = createDefaultJalaliMonthRange(zone, now)
  const [year, month] = endDate.split("/").map(Number)
  const prefix = endDate.slice(0, 8)
  return {
    previous: startDate.slice(0, 7),
    range: {
      start: prefix + "01",
      end: prefix + jalaaliMonthLength(year, month),
    },
  }
}

function boundary(day, edge) {
  const parts = day.split("/").map(Number)
  if (parts.length !== 3 || !isValidJalaaliDate(...parts)) return NaN
  const { gy, gm, gd } = toGregorian(...parts)
  const value = moment.tz([gy, gm - 1, gd], zone)
  return (edge === "start" ? value.startOf("day") : value.endOf("day")).unix()
}

export function targetDates(range) {
  if (!range) return {}
  const targetStartAt = boundary(range.start, "start")
  const targetEndAt = boundary(range.end, "end")
  return targetEndAt > targetStartAt ? { targetStartAt, targetEndAt } : null
}
