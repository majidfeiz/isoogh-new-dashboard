/* eslint-env jest */
import React from "react"
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react"
import CopyFormButton, { assessMonth } from "./CopyFormButton"
import { currentMonth, targetDates } from "./copyDates"
import {
  getSupportFormCopyPreview as get,
  copySupportForm as post,
} from "../../services/supportFormService"

jest.mock("../../services/supportFormService", () => ({
  getSupportFormCopyPreview: jest.fn(),
  copySupportForm: jest.fn(),
}))
jest.mock(
  "../../components/Access/Can",
  () =>
    ({ children }) =>
      children,
)
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }))
jest.mock("react-multi-date-picker", () => {
  const types = require("prop-types")
  function Picker(props) {
    return (
      <input
        id={props.id}
        onChange={(event) => props.onChange(event.target.value)}
      />
    )
  }
  Picker.propTypes = { id: types.string, onChange: types.func }
  return Picker
})
const dates = { targetStartAt: 1797885000, targetEndAt: 1800476999 }
const ids = Array.from({ length: 94 }, (_, i) => i + 1)
const month = {
  period: "1405/10",
  paidCapacity: 300,
  capacity: 300,
  usedBefore: 0,
  newAdviserIds: ids,
  namedAdviserIds: [],
  canCopySelection: true,
  removeCount: 0,
}
function response(range = {}, months = [month]) {
  return {
    schoolId: 144,
    sourceFormId: 10,
    sourceStartAt: 1797798600,
    sourceEndAt: 1797884999,
    startAt: range.targetStartAt ?? 1797798600,
    endAt: range.targetEndAt ?? 1797884999,
    advisers: ids.map((adviserId) => ({
      adviserId,
      name: "A" + adviserId,
      selectable: true,
    })),
    months,
  }
}
const click = (t) => fireEvent.click(screen.getByText(t))
const end = (value) =>
  fireEvent.change(screen.getByLabelText("پایان مقصد"), { target: { value } })
const submit = () => screen.getByText("ثبت انتخاب")
beforeEach(() => {
  jest.useFakeTimers("modern")
  jest.setSystemTime(new Date("2026-12-23T12:00:00Z"))
  get.mockImplementation(async (id, school, signal, range) => response(range))
  post.mockResolvedValue({ data: { id: 42 } })
})
afterEach(() => jest.useRealTimers())
async function open() {
  render(<CopyFormButton id={10} form={{ school_id: 144 }} />)
  click("کپی فرم")
  await screen.findByText(/A94 /)
}
test("Tehran day boundaries, Nowruz rollover and required dates", () => {
  expect(
    targetDates(currentMonth(new Date("2026-12-21T20:30:00Z")).range),
  ).toEqual(dates)
  expect(currentMonth(new Date("2026-03-25")).previous).toBe("1404/12")
  expect(targetDates({ start: "1405/10/02", end: "1405/10/01" })).toBeNull()
  expect(targetDates({ start: "1405/10/02", end: "" })).toBeNull()
})
test("94 new advisers in Dey require 44 removals when 250 already used", () => {
  expect(assessMonth(month, ids)).toMatchObject({
    allowed: true,
    projected: 94,
    removeCount: 0,
  })
  const used = { ...month, usedBefore: 250 }
  expect(assessMonth(used, ids)).toMatchObject({
    allowed: false,
    projected: 344,
    removeCount: 44,
  })
  expect(assessMonth(used, ids.slice(44)).allowed).toBe(true)
})
test("30 Azar suggests Dey and posts identical seconds for 94 advisers", async () => {
  await open()
  expect(get.mock.calls[1][3]).toEqual(dates)
  await act(async () => {
    click("ثبت انتخاب")
  })
  expect(post).toHaveBeenCalledWith(10, {
    schoolId: 144,
    adviserIds: ids,
    ...dates,
  })
})
test("incomplete range blocks submission and restoring original retains checks", async () => {
  await open()
  click(/A94 /)
  fireEvent.click(screen.getByLabelText("پاک کردن پایان مقصد"))
  expect(submit().disabled).toBe(true)
  expect(get).toHaveBeenCalledTimes(2)
  click("حفظ بازه مبدأ")
  await screen.findByText(/A94 /)
  expect(get.mock.calls[2][3]).toEqual({})
  await act(async () => {
    click("ثبت انتخاب")
  })
  expect(post).toHaveBeenCalledWith(10, {
    schoolId: 144,
    adviserIds: ids.slice(0, -1),
  })
})
test("5 and 6 Bahman use server periods and ignore a late response", async () => {
  await open()
  end("1405/11/05")
  await screen.findByText("1405/10")
  expect(screen.queryByText("1405/11")).toBeNull()
  let finish
  get.mockImplementationOnce(
    (id, school, signal, r) =>
      new Promise((resolve) => {
        finish = () => resolve(response(r))
      }),
  )
  end("1405/11/04")
  expect(submit().disabled).toBe(true)
  const signal = get.mock.calls[3][2]
  get.mockImplementationOnce(async (id, school, signal, r) =>
    response(r, [month, { ...month, period: "1405/11" }]),
  )
  end("1405/11/06")
  expect(signal.aborted).toBe(true)
  await screen.findByText("1405/11")
  await act(async () => finish())
  expect(screen.getByText("1405/11")).toBeTruthy()
  expect(submit().disabled).toBe(false)
})
test("mismatch cannot post, full copy retains dates and school", async () => {
  await open()
  get.mockResolvedValueOnce(response(dates))
  end("1405/11/05")
  await waitFor(() => expect(screen.getByText("تلاش مجدد")).toBeTruthy())
  expect(submit().disabled).toBe(true)
  click("ماه جاری شمسی تهران")
  await screen.findByText(/A94 /)
  click(/کپی کامل با همه/)
  click(/کپی کامل را تأیید/)
  await act(async () => {
    click("کپی کامل")
  })
  expect(post).toHaveBeenCalledWith(10, { schoolId: 144, ...dates })
})

test("multiple future periods use the server capacity even with zero paid seats", async () => {
  await open()
  get.mockImplementationOnce(async (id, school, signal, range) => response(range, [
    month,
    { ...month, period: "1405/11", paidCapacity: 0, capacity: 150 },
    { ...month, period: "1405/12", paidCapacity: 0, capacity: 125 },
  ]))
  end("1405/12/12")
  await screen.findByText("1405/12")
  expect(screen.getByText("1405/11").parentElement).toHaveTextContent(/ظرفیت مؤثر 150/)
  expect(screen.getByText("1405/12").parentElement).toHaveTextContent(/ظرفیت مؤثر 125/)
  expect(submit().disabled).toBe(false)
  get.mockImplementationOnce(async (id, school, signal, range) => response(range, [
    month, { ...month, period: "1405/11", capacity: 0, paidCapacity: 0, canCopySelection: false },
  ]))
  end("1405/11/20")
  await waitFor(() => expect(screen.queryByText("1405/12")).toBeNull())
  await screen.findByText("1405/11")
  expect(submit().disabled).toBe(true)
  expect(post).not.toHaveBeenCalled()
})
