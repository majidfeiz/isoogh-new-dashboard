import React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { AuthProvider, useAuth } from "./AuthContext"
import { setAuthData } from "../helpers/authStorage.jsx"
import { getMe } from "../services/authService.jsx"

jest.mock("../services/authService.jsx", () => ({ getMe: jest.fn() }))
jest.mock("../services/userSwitchService.jsx", () => ({}))

function Reader() {
  const { hasPermission, refreshMe } = useAuth()
  return <button onClick={refreshMe}>{hasPermission("authorization.manage") ? "allowed" : "denied"}</button>
}

test("an older me response cannot restore a revoked permission", async () => {
  setAuthData({ accessToken: "fixture", user: { id: 1, effectivePermissions: [" Authorization.Manage "] } })
  let finish
  getMe.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  getMe.mockResolvedValueOnce({ id: 1, effectivePermissions: [], permissions: ["authorization.manage"] })
  render(<AuthProvider><Reader /></AuthProvider>)
  fireEvent.click(screen.getByText("allowed"))
  expect(await screen.findByText("denied")).toBeInTheDocument()
  await act(async () => { finish({ id: 1, effectivePermissions: ["authorization.manage"] }) })
  expect(screen.getByText("denied")).toBeInTheDocument()
})
