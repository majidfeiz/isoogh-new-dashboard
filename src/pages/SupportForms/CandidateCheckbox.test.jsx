/* eslint-env jest */
import React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import CandidateCheckbox from "./CandidateCheckbox"

test.each([true, false])("RTL candidate toggles once from %s and stays frozen while saving", async checked => {
  const user = userEvent.setup()
  const onChange = jest.fn()
  const view = disabled => <div dir="rtl"><CandidateCheckbox label="انتخاب دانش‌آموز ۷" checked={checked} disabled={disabled} onChange={onChange}/></div>
  const { rerender } = render(view(false))
  const control = screen.getByRole("checkbox", { name: "انتخاب دانش‌آموز ۷" })
  await user.tab()
  expect(control).toHaveFocus()
  await user.keyboard(" ")
  await user.keyboard("{Enter}")
  await user.click(control)
  await user.click(control.querySelector("input"))
  expect(onChange.mock.calls).toEqual([[!checked], [!checked], [!checked], [!checked]])
  rerender(view(true))
  expect(control).toHaveAttribute("aria-disabled", "true")
  await user.click(control)
  control.focus()
  await user.keyboard(" {Enter}")
  expect(onChange).toHaveBeenCalledTimes(4)
})
