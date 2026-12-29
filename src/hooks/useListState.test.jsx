import React from "react"
import { render, screen, fireEvent } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { useListState } from "./useListState"
import { useAuth } from "../context/AuthContext.jsx"

jest.mock("../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }))
function List() {
  const { saved, saveState } = useListState("students")
  return <button onClick={() => saveState({ page: 5 })}>{saved?.page ?? 1}</button>
}
test("history restores filters only for the same user and school", () => {
  function visit(id, selectedSchoolId, expected) {
    useAuth.mockReturnValue({ user: { id }, selectedSchoolId })
    const view = render(<MemoryRouter><List /></MemoryRouter>)
    expect(screen.getByRole("button")).toHaveTextContent(String(expected))
    return view
  }
  const first = visit(1, 10, 1)
  fireEvent.click(screen.getByRole("button"))
  first.unmount()
  visit(1, 20, 1).unmount()
  visit(2, 10, 1).unmount()
  visit(1, 10, 5).unmount()
})
