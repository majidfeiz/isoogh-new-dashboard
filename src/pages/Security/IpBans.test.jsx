/* eslint-env jest */
import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import IpBans from "./IpBans.jsx"
import { getIpBan, getIpBans, unblockIpBan } from "../../services/ipBanService.jsx"

let mockCanUnblock = true
let mockCanViewWhitelist = false
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ hasPermission: (permission) => permission === "auth.ip-bans.settings" ? false : permission === "auth.ip-bans.whitelist.index" ? mockCanViewWhitelist : permission !== "auth.ip-bans.unblock" || mockCanUnblock }) }))
jest.mock("../../services/ipBanService.jsx", () => ({ getIpBans: jest.fn(), getIpBan: jest.fn(), unblockIpBan: jest.fn() }))
jest.mock("react-toastify", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

const item = { ipAddress: "2001:db8::1", status: "active", failureCount: 3, strikeCount: 2, lastReason: "login", blockedUntil: "2099-12-04T12:30:00.000Z", lastFailureAt: "2026-12-04T12:00:00.000Z", lastBlockedAt: "2026-12-04T12:00:00.000Z", updatedAt: "2026-12-04T12:00:00.000Z" }
const response = (overrides = {}) => ({ items: [item], meta: { page: 1, limit: 20, total: 1, lastPage: 1 }, ...overrides })
const renderPage = () => render(<MemoryRouter><IpBans /></MemoryRouter>)

beforeEach(() => {
  jest.clearAllMocks(); mockCanUnblock = true; mockCanViewWhitelist = false
  getIpBans.mockResolvedValue(response()); getIpBan.mockResolvedValue(item); unblockIpBan.mockResolvedValue({})
})

test("renders the list and opens row details", async () => {
  renderPage()
  fireEvent.click(await screen.findByText("2001:db8::1"))
  await waitFor(() => expect(getIpBan).toHaveBeenCalledWith("2001:db8::1"))
  expect(await screen.findByText("جزئیات IP مسدودشده")).toBeInTheDocument()
})

test("sends filters and server-side pagination", async () => {
  getIpBans.mockResolvedValueOnce({ items: [item], meta: { page: 1, limit: 20, total: 21, lastPage: 2 } }).mockResolvedValue(response({ meta: { page: 2, limit: 20, total: 21, lastPage: 2 } }))
  renderPage(); await screen.findByText("2001:db8::1")
  fireEvent.change(screen.getByLabelText("جست‌وجوی IP"), { target: { value: "198.51.100.10" } })
  fireEvent.change(screen.getByLabelText("وضعیت"), { target: { value: "all" } })
  fireEvent.change(screen.getByLabelText("علت آخرین خطا"), { target: { value: "reset_password" } })
  fireEvent.change(screen.getByLabelText("حداقل strike"), { target: { value: "3" } })
  fireEvent.change(screen.getByLabelText("مرتب‌سازی"), { target: { value: "strikeCount" } })
  fireEvent.change(screen.getByLabelText("ترتیب"), { target: { value: "ASC" } })
  fireEvent.change(screen.getByLabelText("تعداد در صفحه"), { target: { value: "100" } })
  fireEvent.click(screen.getByRole("button", { name: "اعمال فیلترها" }))
  await waitFor(() => expect(getIpBans).toHaveBeenLastCalledWith(expect.objectContaining({ search: "198.51.100.10", status: "all", reason: "reset_password", minStrikeCount: 3, sortBy: "strikeCount", sortOrder: "ASC", page: 1, limit: 100 })))
})

test("requests the selected server page", async () => {
  getIpBans.mockResolvedValue({ items: [item], meta: { page: 1, limit: 20, total: 21, lastPage: 2 } })
  renderPage(); await screen.findByText("2001:db8::1")
  fireEvent.click(screen.getAllByText("2").find((element) => element.tagName === "A"))
  await waitFor(() => expect(getIpBans).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 20 })))
})

test("hides unblock operation without permission", async () => {
  mockCanUnblock = false; renderPage(); await screen.findByText("2001:db8::1")
  expect(screen.queryByRole("button", { name: "رفع مسدودی" })).not.toBeInTheDocument()
})

test("hides security settings without its permission", async () => {
  renderPage(); await screen.findByText("2001:db8::1")
  expect(screen.queryByText("تنظیمات امنیت ورود")).not.toBeInTheDocument()
})

test("shows whitelist tab only with view permission", async () => {
  mockCanViewWhitelist = true; renderPage(); await screen.findByText("2001:db8::1")
  expect(screen.getByText("لیست سفید IP")).toBeInTheDocument()
})

test("validates reason and submits resetStrikes once", async () => {
  renderPage(); await screen.findByText("2001:db8::1")
  fireEvent.click(screen.getByRole("button", { name: "رفع مسدودی" }))
  const buttons = screen.getAllByRole("button", { name: "رفع مسدودی" })
  const submit = buttons[buttons.length - 1]
  fireEvent.change(screen.getByLabelText("دلیل رفع مسدودی"), { target: { value: "ab" } })
  expect(submit).toBeDisabled()
  fireEvent.change(screen.getByLabelText("دلیل رفع مسدودی"), { target: { value: "رفع اشتباه" } })
  fireEvent.click(screen.getByLabelText("پاک کردن سابقه strike"))
  expect(screen.getByText(/سابقه دفعات مسدودی/)).toBeInTheDocument()
  fireEvent.click(submit)
  await waitFor(() => expect(unblockIpBan).toHaveBeenCalledWith("2001:db8::1", { reason: "رفع اشتباه", resetStrikes: true }))
  expect(unblockIpBan).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(getIpBans).toHaveBeenCalledTimes(2))
})

test("renders IP country", async () => {
  const domestic = {...item, countryCode:"IR", countryName:"ایران", countryFlag:"🇮🇷"}
  getIpBans.mockResolvedValueOnce(response({items:[domestic]}))
  getIpBan.mockResolvedValueOnce(domestic)
  renderPage()
  fireEvent.click(await screen.findByText("🇮🇷 ایران"))
  await waitFor(()=>expect(screen.getAllByText("🇮🇷 ایران")).toHaveLength(2))
})
