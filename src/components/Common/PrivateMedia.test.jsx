/* eslint-env jest */
import React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import PrivateMedia from "./PrivateMedia"
import { panelFetch } from "../../helpers/panelRequest"
let mockSchool = 3
jest.mock("../../context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: { id: 1 }, selectedSchoolId: mockSchool }),
}))
jest.mock("../../helpers/authStorage.jsx", () => ({
  getAccessToken: () => "test",
}))
jest.mock("../../helpers/panelRequest", () => ({
  panelFetch: jest.fn(),
  isPanelApi: () => true,
}))
const element = () => (
  <PrivateMedia url="/files/5/download#abc.def.ghi" name="تماس.mp3" />
)
beforeEach(() => {
  mockSchool = 3
  URL.createObjectURL = jest.fn(() => "blob:local")
  URL.revokeObjectURL = jest.fn()
  panelFetch.mockReset()
})
test("grant stays in POST body and changing school releases audio", async () => {
  panelFetch.mockResolvedValue({
    status: 200,
    blob: async () => new Blob(["x"], { type: "audio/mpeg" }),
  })
  const view = render(element())
  fireEvent.click(screen.getByRole("button"))
  const link = await screen.findByRole("link")
  expect(link.download).toBe("تماس.mp3")
  expect(panelFetch.mock.calls[0][0]).toMatch(/\/files\/5\/download$/)
  expect(panelFetch.mock.calls[0][1].body).toBe(
    JSON.stringify({ downloadToken: "abc.def.ghi" }),
  )
  mockSchool = 4
  view.rerender(element())
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:local")
})
test("expired access has no public fallback", async () => {
  panelFetch.mockResolvedValue({ status: 403 })
  render(element())
  fireEvent.click(screen.getByRole("button"))
  await screen.findByRole("alert")
  expect(URL.createObjectURL).not.toHaveBeenCalled()
})
test("aborts pending download on exit", () => {
  panelFetch.mockReturnValue(new Promise(() => {}))
  const view = render(element())
  fireEvent.click(screen.getByRole("button"))
  view.unmount()
  expect(panelFetch.mock.calls[0][1].signal.aborted).toBe(true)
})
