import { getAccessToken } from "../../helpers/authStorage.jsx"
jest.mock("../../helpers/authStorage.jsx", () => ({ getAccessToken: jest.fn() }))
/* eslint-env jest */
import React from "react"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AdviserList, { renderAdviserCreatedAt } from "./AdviserList.jsx"
import { saveAdvisersExport, getAdvisers, exportAdvisers, updateAdviserAccountStatus } from "../../services/adviserService.jsx"
import { getGrades } from "../../services/gradeService.jsx"
import { getSchools } from "../../services/schoolService.jsx"

jest.mock("../../services/adviserService.jsx", () => ({
  exportAdvisers: jest.fn(), saveAdvisersExport: jest.fn(), updateAdviserAccountStatus: jest.fn(), getAdvisers: jest.fn(), syncAdviserGrades: jest.fn(), updateAdviserSuperStatus: jest.fn(),
}))
jest.mock("../../services/gradeService.jsx", () => ({ getGrades: jest.fn() }))
jest.mock("../../services/schoolService.jsx", () => ({ getSchools: jest.fn() }))
jest.mock("../../hooks/useListState", () => ({ useListState: () => ({ saved: mockSaved, saveState: mockSave }) }))
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ user: { id: 1, roles: ["admin"] }, hasPermission: key => ["advisers.index", "advisers.update"].includes(key) }) }))
jest.mock("../../components/Common/Breadcrumb", () => () => null)
let mockSaved
const mockSave = jest.fn()
jest.mock("./AdviserSubordinatesModal.jsx", () => () => null)
jest.mock("../../components/Common/Paginations.jsx", () => () => null)
jest.mock("../../components/Common/TableContainer", () => {
  const types = require("prop-types")
  const MockTable = ({ columns, data, onSortingChange }) => <table>
  <thead><tr>{columns.map((column) => <th key={column.id}>
    {column.id === "created_at" ? <button type="button" onClick={() => onSortingChange([{ id: "created_at", desc: false }])}>{column.header}</button> : column.header}
  </th>)}</tr></thead>
  <tbody>{data.map((item) => <tr key={item.id}>{columns.map((column) => <td key={column.id}>
    {["created_at", "actions", "account_status"].includes(column.id) ? column.cell({ row: { original: item }, getValue: () => item.created_at }) : null}
  </td>)}</tr>)}</tbody>
</table>
  MockTable.propTypes = { columns: types.array, data: types.array, onSortingChange: types.func }
  return MockTable
})

const advisers = [
  { id: 1, created_at: "2026-10-12T12:00:00.000Z", created_at_jalali: "1405/07/20 15:30:00" },
  { id: 2, created_at: "2026-10-11T12:00:00.000Z", created_at_jalali: null },
]

beforeEach(() => {
  mockSaved = null
  jest.clearAllMocks()
  getGrades.mockResolvedValue({ items: [] })
  getSchools.mockResolvedValue({ items: [] })
  getAdvisers.mockResolvedValue({ items: advisers, pagination: { page: 1, limit: 10, total: 2, lastPage: 1 } })
})

test("renders the backend Jalali creation value verbatim and never falls back to Gregorian", async () => {
  render(<MemoryRouter><AdviserList /></MemoryRouter>)
  const table = await screen.findByRole("table")
  expect(within(table).getByText("1405/07/20 15:30:00")).toBeInTheDocument()
  expect(within(table).getByText("—")).toBeInTheDocument()
  expect(within(table).queryByText("2026-10-12T12:00:00.000Z")).not.toBeInTheDocument()
  expect(renderAdviserCreatedAt({ created_at: "2026-10-12T12:00:00.000Z", created_at_jalali: " 1405/07/20 15:30:00 " })).toBe("1405/07/20 15:30:00")
  expect(renderAdviserCreatedAt({ created_at: "2026-10-12T12:00:00.000Z", created_at_jalali: "" })).toBe("—")
})

test("keeps creation-date server sorting on created_at", async () => {
  render(<MemoryRouter><AdviserList /></MemoryRouter>)
  fireEvent.click(await screen.findByRole("button", { name: "تاریخ ایجاد" }))
  await waitFor(() => expect(getAdvisers).toHaveBeenLastCalledWith(expect.objectContaining({
    sortBy: "created_at", sortOrder: "ASC",
  })))
  expect(getAdvisers.mock.calls.some(([params]) => params.sortBy === "created_at_jalali")).toBe(false)
})

const mixed = { id: 8, status: "mixed", schools: [
  { id: 12, name: "الف", is_active: true }, { id: 13, name: "ب", is_active: false },
] }
const showList = () => render(<MemoryRouter><AdviserList /></MemoryRouter>)

test("shows all four states and expandable memberships without mutation controls", async () => {
  getAdvisers.mockResolvedValueOnce({ items: [mixed, { id: 2, status: "active" }, { id: 3, status: "inactive" }, { id: 4, status: "unassigned" }] })
  showList()
  const summary = (await screen.findByText("ترکیبی")).closest("summary")
  fireEvent.click(summary)
  expect(summary.parentElement.open).toBe(true)
  expect(summary.parentElement).toHaveTextContent(/الف.*فعال.*ب.*غیرفعال/)
  expect(screen.getAllByText("فعال")).toHaveLength(2)
  expect(screen.getAllByText("غیرفعال")).toHaveLength(2)
  expect(screen.getByText("بدون مجموعه")).toBeInTheDocument()
  expect(screen.queryByText(/سازی حساب/)).toBeNull()
  expect(getAdvisers).toHaveBeenCalledTimes(1)
})

test("filters from page one, persists false and exports the applied query until reset", async () => {
  mockSaved = { page: 2 }
  getAdvisers.mockResolvedValueOnce({ items: [mixed], pagination: { page: 2, lastPage: 2, total: 11, limit: 10 } })
  showList()
  await screen.findByText("ترکیبی")
  fireEvent.keyDown(screen.getByLabelText("وضعیت حساب"), { key: "ArrowDown" })
  fireEvent.click(screen.getByRole("option", { name: "غیرفعال" }))
  expect(getAdvisers).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, isActive: false }))
  expect(mockSave.mock.calls[0][0].filters.isActive).toBe("false")
  for (const [index, format] of ["xlsx","csv"].entries()) {
    const button = screen.getByText(index ? "خروجی CSV" : "خروجی اکسل")
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    expect(exportAdvisers.mock.calls[index][0]).toBe(format)
    expect(exportAdvisers.mock.calls[index][1]).toMatchObject({ isActive: false })
    expect(exportAdvisers.mock.calls[index][1]).not.toHaveProperty("page")
  }
  fireEvent.click(screen.getByText("ریست"))
  await waitFor(() => expect(getAdvisers.mock.calls.at(-1)[0]).not.toHaveProperty("isActive"))
})

test.each([true, false])("refreshes the last valid page or rolls back, success=%s", async success => {
  mockSaved = { page: 2, filters: { schoolId: "12", isActive: "true" } }
  getAdvisers.mockResolvedValueOnce({ items: [mixed], pagination: { page: 2, lastPage: 2, total: 11, limit: 10 } })
  if (success) getAdvisers.mockResolvedValueOnce({ items: [], pagination: { page: 2, lastPage: 1, total: 10, limit: 10 } })
  let finish
  updateAdviserAccountStatus.mockImplementationOnce(() => new Promise((resolve, reject) => {
    finish = success ? resolve : () => reject({ response: { data: { message: "خطای تست" } } })
  }))
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(true)
  showList()
  const button = await screen.findByText("غیرفعال‌سازی حساب")
  fireEvent.click(button)
  expect(button).toBeDisabled()
  fireEvent.click(button)
  expect(confirm).toHaveBeenCalledTimes(1)
  confirm.mockRestore()
  expect(updateAdviserAccountStatus).toHaveBeenCalledTimes(1)
  expect(updateAdviserAccountStatus).toHaveBeenCalledWith(8, { schoolId: "12", isActive: false })
  finish()
  if (success) {
    await waitFor(() => expect(getAdvisers).toHaveBeenCalledTimes(3))
    expect(getAdvisers.mock.calls[2][0]).toMatchObject({ page: 1, schoolId: "12", isActive: true })
  } else {
    await screen.findByText("خطای تست")
    expect(screen.getByText("غیرفعال‌سازی حساب")).toBeEnabled()
    expect(getAdvisers).toHaveBeenCalledTimes(1)
  }
})

test("discard a late export when the school filter changes", async () => {
  mockSaved = { page: 1, filters: { schoolId: "12" } }
  let finish
  exportAdvisers.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  showList()
  await screen.findByRole("table")
  fireEvent.click(screen.getByText("خروجی اکسل"))
  const signal = exportAdvisers.mock.calls[0][3]
  fireEvent.click(screen.getByText("ریست"))
  expect(signal.aborted).toBe(true)
  await act(async () => { finish({}) })
  expect(saveAdvisersExport).not.toHaveBeenCalled()
})

test("discard the export if the signed-in session changes during download", async () => {
  getAccessToken.mockReturnValue("first")
  let finish
  exportAdvisers.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  showList()
  await screen.findByRole("table")
  fireEvent.click(screen.getByText("خروجی اکسل"))
  getAccessToken.mockReturnValue("second")
  await act(async () => { finish({}) })
  expect(saveAdvisersExport).not.toHaveBeenCalled()
})
