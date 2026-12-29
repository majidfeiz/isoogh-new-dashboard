/* eslint-env jest */
import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { getIpBanSettings, updateIpBanSettings } from "../../services/ipBanService.jsx"
import IpBanSettings from "./IpBanSettings"
import { countryText } from "./CountryPolicyFields"
import { FLOW_INFO } from "./ipBanSettingsUtils"
jest.mock("../../services/ipBanService.jsx", () => ({ getIpBanSettings: jest.fn(), updateIpBanSettings: jest.fn() }))
jest.mock("react-toastify", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))
test("renders a country or neutral fallback", () => {
  expect(countryText({ countryCode: "IR", countryName: "ایران", countryFlag: "🇮🇷" })).toBe("🇮🇷 ایران")
  expect(countryText({})).toBe("نامشخص")
})
test("validates and confirms a separate policy without changing rate limits", async () => {
  const countryPolicy = { enabled: false, iranInitial: 10, foreignInitial: 3, iranRepeat: 2, foreignRepeat: 1 }
  const rateLimits = Object.fromEntries(Object.keys(FLOW_INFO).map(key => [key, { limit: 6, windowSeconds: 60 }]))
  getIpBanSettings.mockResolvedValue({ countryPolicy, rateLimits, initialFailureThreshold: 3, repeatFailureThreshold: 1, initialBanSeconds: 1800, repeatBanSeconds: 86400, strikeResetDays: 30 })
  render(<IpBanSettings />)
  fireEvent.click(await screen.findByLabelText("تفکیک تعداد خطا بر اساس کشور IP"))
  const iran = screen.getByLabelText("ایران، اولین مسدودی")
  const save = screen.getByText("ذخیره تنظیمات")
  fireEvent.change(iran, { target: { value: "21" } })
  fireEvent.click(save)
  expect(updateIpBanSettings).not.toHaveBeenCalled()
  expect(screen.getByText("عدد صحیح بین ۱ تا ۲۰ وارد کنید.")).toBeInTheDocument()
  fireEvent.change(iran, { target: { value: "9" } })
  fireEvent.click(save)
  fireEvent.click(await screen.findByText("تأیید و ذخیره"))
  await waitFor(() => expect(updateIpBanSettings).toHaveBeenCalledWith(expect.objectContaining({ countryPolicy: { ...countryPolicy, enabled: true, iranInitial: 9 }, rateLimits })))
})
