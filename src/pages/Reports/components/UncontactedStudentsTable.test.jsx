import React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import UncontactedStudentsTable from "./UncontactedStudentsTable.jsx"
import { exportReportsUncontactedStudents } from "../../../services/reportService.jsx"

jest.mock("../../../components/Common/Paginations.jsx", () => "div")
jest.mock("../../../services/reportService.jsx", () => ({
  getReportsUncontactedStudents: jest.fn().mockResolvedValue({ items: [] }),
  exportReportsUncontactedStudents: jest.fn(),
}))

test.each(["school", "permission"])("discards a late CSV after changing %s", async change => {
  let finish
  exportReportsUncontactedStudents.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const props = { period: { from: "2026-01-01", to: "2026-01-31" }, schoolId: "1", hasExportPerm: true }
  const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
  const original = window.URL.createObjectURL
  window.URL.createObjectURL = jest.fn(() => "blob:test")
  try {
    const { rerender } = render(<UncontactedStudentsTable {...props} />)
    fireEvent.click(screen.getByText("دانلود CSV"))
    const { signal } = exportReportsUncontactedStudents.mock.calls.at(-1)[0]
    rerender(<UncontactedStudentsTable {...props} schoolId={change === "school" ? "2" : "1"} hasExportPerm={change !== "permission"} />)
    expect(signal.aborted).toBe(true)
    if (change === "permission") expect(screen.queryByText("دانلود CSV")).toBeNull()
    await act(async () => { finish({ blob: new Blob(), filename: "old.csv" }) })
    expect(click).not.toHaveBeenCalled()
  } finally {
    click.mockRestore()
    window.URL.createObjectURL = original
  }
})
