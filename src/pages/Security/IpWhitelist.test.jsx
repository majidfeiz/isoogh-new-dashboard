/* eslint-env jest */
import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import IpWhitelist from "./IpWhitelist.jsx"
import { createIpWhitelist, deleteIpWhitelist, getIpWhitelist, updateIpWhitelist } from "../../services/ipBanService.jsx"
jest.mock("../../services/ipBanService.jsx", () => ({ getIpWhitelist: jest.fn(), createIpWhitelist: jest.fn(), updateIpWhitelist: jest.fn(), deleteIpWhitelist: jest.fn() }))
jest.mock("react-toastify", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))
const item = { id: 1, ipAddress: "2001:db8::1", title: "دفتر", reason: "ثابت", isActive: false, createdBy: 1, updatedBy: 2, createdAt: "2026-12-04T10:00:00Z", updatedAt: "2026-12-04T10:00:00Z" }
const renderPage = (props = {}) => render(<MemoryRouter><IpWhitelist {...props} /></MemoryRouter>)
beforeEach(() => { jest.clearAllMocks(); getIpWhitelist.mockResolvedValue({ items: [item], meta: { page: 1, limit: 20, total: 1, lastPage: 1 } }); createIpWhitelist.mockResolvedValue({}); updateIpWhitelist.mockResolvedValue({}); deleteIpWhitelist.mockResolvedValue({}) })
test("loads list, searches and filters status", async () => { renderPage({ canManage: true }); expect(await screen.findByText("2001:db8::1")).toBeInTheDocument(); fireEvent.change(screen.getByLabelText("جست‌وجوی IP، عنوان یا دلیل"), { target: { value: "office" } }); fireEvent.change(screen.getByLabelText("وضعیت"), { target: { value: "all" } }); fireEvent.click(screen.getByRole("button", { name: "اعمال فیلترها" })); await waitFor(() => expect(getIpWhitelist).toHaveBeenLastCalledWith(expect.objectContaining({ search: "office", status: "all", page: 1 }))) })
test("is read-only without manage permission", async () => { renderPage({ canManage: false }); await screen.findByText("2001:db8::1"); expect(screen.queryByRole("button", { name: "افزودن IP" })).not.toBeInTheDocument(); expect(screen.queryByRole("button", { name: "ویرایش" })).not.toBeInTheDocument() })
test("creates IPv6 once and refetches both lists", async () => { const refresh = jest.fn(); renderPage({ canManage: true, onBanRefresh: refresh }); await screen.findByText("2001:db8::1"); fireEvent.click(screen.getByRole("button", { name: "افزودن IP" })); fireEvent.change(screen.getByLabelText("IP"), { target: { value: "2001:db8::2" } }); fireEvent.change(screen.getByLabelText("عنوان"), { target: { value: "دفتر مرکزی" } }); const save = screen.getByRole("button", { name: "ذخیره" }); fireEvent.click(save); fireEvent.click(save); await waitFor(() => expect(createIpWhitelist).toHaveBeenCalledTimes(1)); expect(createIpWhitelist).toHaveBeenCalledWith(expect.objectContaining({ ipAddress: "2001:db8::2", isActive: true })); await waitFor(() => expect(getIpWhitelist).toHaveBeenCalledTimes(2)); expect(refresh).toHaveBeenCalledTimes(1) })
test("edits title and reason", async () => { renderPage({ canManage: true }); await screen.findByText("2001:db8::1"); fireEvent.click(screen.getByRole("button", { name: "ویرایش" })); expect(screen.getByLabelText("IP")).toBeDisabled(); fireEvent.change(screen.getByLabelText("عنوان"), { target: { value: "عنوان جدید" } }); fireEvent.change(screen.getByLabelText("دلیل"), { target: { value: "دلیل جدید" } }); fireEvent.click(screen.getByRole("button", { name: "ذخیره" })); await waitFor(() => expect(updateIpWhitelist).toHaveBeenCalledWith(1, expect.objectContaining({ title: "عنوان جدید", reason: "دلیل جدید" }))) })
test("confirms activation and deletion", async () => { renderPage({ canManage: true }); await screen.findByText("2001:db8::1"); fireEvent.click(screen.getByRole("button", { name: "فعال‌کردن" })); expect(screen.getByText(/محدودیت تعداد درخواست/)).toBeInTheDocument(); fireEvent.click(screen.getByRole("button", { name: "تأیید" })); await waitFor(() => expect(updateIpWhitelist).toHaveBeenCalledWith(1, { isActive: true })); fireEvent.click(await screen.findByRole("button", { name: "حذف" })); expect(screen.getByText(/دوباره تحت Rate Limit/)).toBeInTheDocument(); fireEvent.click(screen.getByRole("button", { name: "تأیید" })); await waitFor(() => expect(deleteIpWhitelist).toHaveBeenCalledWith(1)) })

test("renders IP country", async () => {
  const domestic = {...item, countryCode:"IR", countryName:"ایران", countryFlag:"🇮🇷"}
  getIpWhitelist.mockResolvedValueOnce({items:[domestic],meta:{page:1,limit:20,total:1,lastPage:1}})
  renderPage({canManage:false})
  expect(await screen.findByText("🇮🇷 ایران")).toBeInTheDocument()
})
