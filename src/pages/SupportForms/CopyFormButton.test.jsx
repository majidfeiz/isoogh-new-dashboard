/* eslint-env jest */
import userEvent from "@testing-library/user-event"
import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import CopyFormButton, { assessMonth } from "./CopyFormButton"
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
const mockNavigate = jest.fn()
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }))
const month = {
  period: "1405/02",
  capacity: 50,
  usedBefore: 52,
  namedAdviserIds: [],
  newAdviserIds: [],
}
const preview = {
  sourceFormId: 10,
  schoolId: 144,
  months: [month],
  advisers: Array.from({ length: 53 }, (_, i) => ({
    adviserId: i + 1,
    name: "A" + (i + 1),
    selectable: i < 52,
    formActive: i < 52,
    schoolLinked: true,
    schoolActive: true,
  })),
}
const click = (t) => fireEvent.click(screen.getByText(t))
const submit = () => screen.getByText("ثبت انتخاب")
async function start(compact = false) {
  get.mockResolvedValue(preview)
  render(<CopyFormButton compact={compact} id={10} form={{ school_id: 144 }} />)
  click(compact ? "کپی" : "کپی فرم")
  await screen.findByText(/A53 /)
}
test("zero, independent subscription, unlimited and new seats", () => {
  const m = {
    ...month,
    capacity: 0,
    newAdviserIds: ["2"],
    namedAdviserIds: ["1"],
  }
  expect(assessMonth(m, [1]).allowed).toBe(true)
  expect(assessMonth(m, [1, 2, "2"])).toMatchObject({
    allowed: false,
    projected: 53,
    removeCount: 1,
  })
  expect(assessMonth({ ...m, capacity: null }, [2]).allowed).toBe(true)
})
test.each([true, false])(
  "52 to 50, hidden selections and single post %s",
  async (compact) => {
    await start(compact)
    expect(submit().disabled).toBe(true)
    expect(screen.getByRole("checkbox", { name: /A53 / }).disabled).toBe(true)
    const input = screen.getByPlaceholderText(/جست/)
    fireEvent.change(input, { target: { value: "۵۲" } })
    click(/لغو انتخاب/)
    fireEvent.change(input, { target: { value: "" } })
    click(/A51 /)
    expect(submit().disabled).toBe(false)
    post.mockResolvedValueOnce({ data: { id: 20 } })
    const button = submit()
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith("/support-forms/20/edit"),
    )
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith(10, {
      schoolId: 144,
      adviserIds: Array.from({ length: 50 }, (_, i) => i + 1),
    })
  },
)
test("cancel aborts without posting", async () => {
  await start()
  click("انصراف")
  expect(get.mock.calls[0][2].aborted).toBe(true)
  expect(post).not.toHaveBeenCalled()
})
test("explicit structure", async () => {
  await start()
  click(/فقط ساختار/)
  expect(screen.getByText("کپی ساختار").disabled).toBe(true)
  click(/کپی بدون مشاور/)
  post.mockResolvedValueOnce({ data: { id: 20 } })
  click("کپی ساختار")
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(10, { schoolId: 144, adviserIds: [] }),
  )
})
test("student conflict and changed selection across months", async () => {
  await start()
  click(/A51 /)
  click(/A52 /)
  const conflict = (data) => ({ response: { status: 409, data } })
  post.mockRejectedValueOnce(
    conflict({
      code: "MONTHLY_STUDENT_LIMIT",
      adviserId: 1,
      period: month.period,
      activeCount: 20,
      capacity: 10,
    }),
  )
  fireEvent.click(submit())
  fireEvent.click(await screen.findByText(/حذف A1 از انتخاب/))
  get.mockResolvedValueOnce({
    ...preview,
    months: [month, { ...month, period: "1405/03", capacity: 47 }],
    advisers: preview.advisers.slice(2),
  })
  post.mockRejectedValueOnce(conflict({ code: "COPY_SELECTION_CHANGED" }))
  fireEvent.click(submit())
  await screen.findByText(/نامعتبر.*A2/)
  expect(submit().disabled).toBe(true)
  click(/A3 /)
  expect(submit().disabled).toBe(false)
})
test("monthly conflict preserves valid checks and refreshes capacity", async () => {
  await start()
  click(/A51 /)
  click(/A52 /)
  get.mockResolvedValueOnce({
    ...preview,
    months: [{ ...month, capacity: 49 }],
  })
  post.mockRejectedValueOnce({
    response: {
      status: 409,
      data: {
        code: "MONTHLY_ADVISER_LIMIT",
        period: month.period,
        requested: 52,
        capacity: 49,
        additionalAdvisers: 3,
        selection: { removeCount: 1 },
      },
    },
  })
  fireEvent.click(submit())
  await screen.findByText(/کسری کل 3/)
  await screen.findByText(/A51 /)
  expect(
    screen.getByRole("checkbox", { name: /A51 / }).getAttribute("aria-checked"),
  ).toBe("false")
  expect(submit().disabled).toBe(true)
  click(/A50 /)
  expect(submit().disabled).toBe(false)
})
test("incoming form has no entry", () => {
  render(<CopyFormButton id={10} form={{ form_type: "incoming" }} />)
  expect(screen.queryByRole("button")).toBeNull()
})
test("RTL adviser name, mark, Space and Enter toggle once without posting", async () => {
  const user = userEvent.setup()
  await start()
  const name = screen.getByText(/A1 /)
  const row = name.closest('[role="checkbox"]')
  const checked = () => row.getAttribute("aria-checked")
  expect(checked()).toBe("true")
  await user.click(name)
  expect(checked()).toBe("false")
  await user.click(row.querySelector('[aria-hidden="true"]'))
  expect(checked()).toBe("true")
  await user.keyboard(" ")
  expect(checked()).toBe("false")
  await user.keyboard("{Enter}")
  expect(checked()).toBe("true")
  const locked = screen.getByText(/A53 /)
  fireEvent.click(locked)
  expect(locked.closest("button").getAttribute("aria-checked")).toBe("false")
  expect(post).not.toHaveBeenCalled()
})

test("same over-limit selection can be retried after a tracked case", async () => {
  await start()
  post.mockRejectedValueOnce({ response: { status: 409, data: {
    code: "MONTHLY_ADVISER_LIMIT", caseId: 91, period: "1405/02", message: "درخواست ثبت نشد",
    selection: { removeCount: 2 },
  } } })
  click(/بررسی و ثبت درخواست/)
  await screen.findByText(/درخواست ثبت نشد.*تیک.*2.*کد پیگیری 91/)
  post.mockResolvedValueOnce({ data: { id: 21 } })
  fireEvent.click(await screen.findByText(/بررسی و ثبت درخواست/))
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
  expect(post.mock.calls[0]).toEqual(post.mock.calls[1])
})

test("each manual retry sends only the original selection and displays the returned case", async () => {
  await start()
  click(/A51 /)
  click(/A52 /)
  for (const [index, caseId] of [81, 81, 92].entries()) {
    post.mockRejectedValueOnce({ response: { status: 409, data: {
      code: "MONTHLY_STUDENT_LIMIT", message: "محدودیت ثبت", requested: 0, adviserId: 1, caseId,
    } } })
    fireEvent.click(submit())
    await screen.findByText(new RegExp("محدودیت ثبت.*کد پیگیری " + caseId))
    expect(post).toHaveBeenCalledTimes(index + 1)
    expect(post.mock.calls[index]).toEqual([10, {
      schoolId: 144, adviserIds: Array.from({ length: 50 }, (_, i) => i + 1),
    }])
  }
  expect(screen.queryByText(/کد پیگیری 81/)).toBeNull()
})
