import React from "react"
import { act, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import FileForm from "./FileForm"
import { getFile } from "../../services/fileService.jsx"

let mockId = "10"
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useParams: () => ({ id: mockId }),
}))
jest.mock("../../services/fileService.jsx", () => ({ getFile: jest.fn() }))
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ hasPermission: key => key === "files.show" }) }))
jest.mock("../../components/Common/Breadcrumb", () => () => null)

test("only displays the latest permitted detail in read-only mode", async () => {
  let finish
  getFile.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const page = () => <MemoryRouter><FileForm /></MemoryRouter>
  const view = render(page())
  const signal = getFile.mock.calls[0][1]
  mockId = "11"
  getFile.mockResolvedValueOnce({ name: "فعال", url: "https://cdn.example.test/b" })
  view.rerender(page())
  expect(signal.aborted).toBe(true)
  expect(await screen.findByRole("link")).toHaveAttribute("href", "https://cdn.example.test/b")
  expect(view.container.querySelector("fieldset")).toBeDisabled()
  expect(view.container.querySelector("button[type=submit]")).toBeNull()
  await act(async () => { finish({ url: "https://cdn.example.test/a" }) })
  expect(screen.getByRole("link")).toHaveAttribute("href", "https://cdn.example.test/b")
  mockId = "12"
  getFile.mockRejectedValueOnce({ response: { status: 404 } })
  view.rerender(page())
  await waitFor(() => expect(screen.getByText("فایل موجود نیست یا به آن دسترسی ندارید.")).toBeInTheDocument())
  expect(screen.queryByRole("link")).toBeNull()
})
