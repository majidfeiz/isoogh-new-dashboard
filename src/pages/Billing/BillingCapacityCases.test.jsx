/* eslint-env jest */
import React from "react"
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react"
import { MemoryRouter, Routes, Route } from "react-router-dom"
import BillingCapacityCases from "./BillingCapacityCases"
import { formatCallAccessDate } from "./billingCallAccessUtils"
import { apiGet, apiPost } from "../../helpers/httpClient.jsx"
import { useAuth } from "../../context/AuthContext.jsx"

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
jest.mock("../../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPost: jest.fn() }))
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null)
jest.mock("../../components/Common/SchoolSelect.jsx", () => {
  function School(props) {
    return <button onClick={() => props.onChange({ target: { value: "151" } })}>تغییر مجموعه</button>
  }
  School.propTypes = { onChange: require("prop-types").func }
  return School
})
jest.mock("react-multi-date-picker", () => {
  function Picker(props) {
    return (
      <button onClick={() => props.onChange({ toDate: () => new Date(2090, 0, 3, 18) })}>انتخاب زمان</button>
    )
  }
  Picker.propTypes = { onChange: require("prop-types").func }
  return Picker
})
const row = {
  id: 44,
  school_id: 150,
  actor_id: 10,
  form_id: 21,
  operation: "copy",
  details: { period: "دی", message: "کسری ظرفیت", overCapacityBy: 3, tagId: 7 },
}
const result = (status, fields = {}) => ({
  data: { data: { items: [{ ...row, status, ...fields }], meta: { total: 1, lastPage: 1 } } },
})
const show = () =>
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<BillingCapacityCases />} />
        <Route path="/403" element={<div>غیرمجاز</div>} />
      </Routes>
    </MemoryRouter>,
  )
beforeEach(() => {
  jest.resetAllMocks()
  useAuth.mockReturnValue({
    user: { roles: ["super_manager"] },
    hasPermission: (p) => p === "billing.auto-invoices.manage",
  })
  apiGet.mockResolvedValue(result("pending"))
})
afterEach(() => jest.restoreAllMocks())

test.each([
  ["manager", true],
  ["admin", false],
])("requires role and permission %s", async (role, allowed) => {
  useAuth.mockReturnValue({ user: { roles: [role] }, hasPermission: () => allowed })
  show()
  await screen.findByText("غیرمجاز")
  expect(apiGet).not.toHaveBeenCalled()
})
test("changing school aborts and ignores previous results", async () => {
  let resolve
  apiGet
    .mockReturnValueOnce(
      new Promise((r) => {
        resolve = r
      }),
    )
    .mockResolvedValue(result("used", { school_id: 151 }))
  show()
  fireEvent.click(screen.getByText("تغییر مجموعه"))
  await screen.findByText("مصرف‌شده")
  expect(apiGet.mock.calls[0][1].signal.aborted).toBe(true)
  expect(apiGet.mock.calls[1][1].params).toEqual({ schoolId: 151, page: 1, limit: 20 })
  await act(async () => resolve(result("pending")))
  expect(screen.queryByText("اجازه یک بار تکرار")).toBeNull()
})
test.each([200, 409])("submits once with row school and refreshes after %s", async (status) => {
  let finish
  apiPost.mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        finish = () =>
          status === 409
            ? reject({ response: { status: 409, data: { message: "قبلاً بررسی شد" } } })
            : resolve({})
      }),
  )
  apiGet.mockResolvedValueOnce(result("pending")).mockResolvedValue(result("approved"))
  show()
  fireEvent.click(await screen.findByText("اجازه یک بار تکرار"))
  const submit = await screen.findByText("تأیید نهایی")
  fireEvent.click(submit)
  expect(apiPost).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText("دلیل تأیید"), { target: { value: " تأیید تگ " } })
  fireEvent.click(screen.getByText("انتخاب زمان"))
  fireEvent.click(submit)
  fireEvent.click(submit)
  expect(submit).toBeDisabled()
  expect(apiPost).toHaveBeenCalledTimes(1)
  expect(apiPost).toHaveBeenCalledWith(
    expect.stringMatching(/capacity-cases\/44\/approve$/),
    { schoolId: 150, reason: "تأیید تگ", expiresAt: "2090-01-03T18:00:00+03:30" },
    { silent: true },
  )
  await act(async () => finish())
  await screen.findByText("مجاز")
  expect(apiGet).toHaveBeenCalledTimes(2)
  if (status === 409) expect(screen.getByText(/قبلاً بررسی شد/)).toBeInTheDocument()
})
test("expired case cannot be approved or revoked", async () => {
  apiGet.mockResolvedValue(result("expired"))
  show()
  await screen.findByText("منقضی")
  expect(screen.queryByText("لغو مجوز")).toBeNull()
  expect(screen.queryByText("اجازه یک بار تکرار")).toBeNull()
})
test("revokes an approved case and refreshes", async () => {
  jest.spyOn(window, "confirm").mockReturnValue(true)
  apiGet.mockResolvedValueOnce(result("approved")).mockResolvedValue(result("revoked", { revoked_by: 5 }))
  show()
  fireEvent.click(await screen.findByText("لغو مجوز"))
  await waitFor(() =>
    expect(apiPost).toHaveBeenCalledWith(
      expect.stringMatching(/capacity-cases\/44\/revoke$/),
      { schoolId: 150 },
      { silent: true },
    ),
  )
  await screen.findByText("لغوشده")
  expect(screen.getByText("لغوکننده 5")).toBeInTheDocument()
})

test("expiry refreshes the server status without a local decision", async () => {
  jest.useFakeTimers("modern")
  try {
    apiGet
      .mockResolvedValueOnce(result("approved", { expires_at: new Date(Date.now() + 5000).toISOString() }))
      .mockResolvedValue(result("expired"))
    show()
    await screen.findByText("مجاز")
    await act(async () => {
      jest.advanceTimersByTime(5600)
    })
    expect(apiGet).toHaveBeenCalledTimes(2)
    expect(screen.getByText("منقضی")).toBeInTheDocument()
    expect(screen.queryByText("لغو مجوز")).toBeNull()
  } finally {
    jest.useRealTimers()
  }
})

test("approval uses assignment scope and latest attempt from the case", async () => {
  const lastAttemptAt = "2026-12-27T15:15:00Z"
  apiGet.mockResolvedValue(
    result("pending", {
      created_at: "2026-12-25T13:00:00Z",
      details: {
        ...row.details,
        adviserId: 7,
        attemptCount: 4,
        lastAttemptAt,
        assignment: { periods: ["1405/10", "1405/11", "1405/12"], adviserId: 23, studentCount: 32 },
      },
    }),
  )
  show()
  await screen.findByText("تعداد تلاش‌ها 4")
  expect(screen.getByText("آخرین تلاش " + formatCallAccessDate(lastAttemptAt))).toBeInTheDocument()
  fireEvent.click(screen.getByText("اجازه یک بار تکرار"))
  const modal = within(await screen.findByRole("dialog"))
  expect(modal.getByText(/همین دانش‌آموزان نزد همین مشاور در همه ماه‌ها/)).toBeInTheDocument()
  expect(modal.getByText(/مشاور 23.*تعداد دانش‌آموزان 32/)).toBeInTheDocument()
  for (const month of ["1405/10", "1405/11", "1405/12"]) expect(modal.getByText(month)).toBeInTheDocument()
  expect(modal.getByText(/ترتیب افراد مجوز را باطل نمی‌کند/)).toBeInTheDocument()
  expect(apiPost).not.toHaveBeenCalled()
})

test("legacy cases use creation date and one attempt without a multi-month promise", async () => {
  const created_at = "2026-12-24T11:00:00Z"
  apiGet.mockResolvedValue(result("pending", { created_at }))
  show()
  await screen.findByText("تعداد تلاش‌ها 1")
  expect(screen.getByText("آخرین تلاش " + formatCallAccessDate(created_at))).toBeInTheDocument()
  fireEvent.click(screen.getByText("اجازه یک بار تکرار"))
  const modal = within(await screen.findByRole("dialog"))
  expect(modal.queryByText(/همه ماه‌ها/)).toBeNull()
  expect(modal.getByText(/مجموعه 150.*فرم 21.*دی.*مازاد 3/)).toBeInTheDocument()
})
