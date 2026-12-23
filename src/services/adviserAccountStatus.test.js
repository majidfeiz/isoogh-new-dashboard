/* eslint-env jest */
import { apiPatch } from "../helpers/httpClient.jsx"
import { saveAdvisersExport, updateAdviserAccountStatus } from "./adviserService.jsx"
jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPost: jest.fn(), apiPatch: jest.fn(), apiDelete: jest.fn(), apiPut: jest.fn() }))
test("updates an adviser account only for the selected school", async () => {
  apiPatch.mockResolvedValue({ data: { data: { adviserId: 45, schoolId: 12, isActive: false } } })
  await expect(updateAdviserAccountStatus(45, { schoolId: "12", isActive: false })).resolves.toEqual({ adviserId: 45, schoolId: 12, isActive: false })
  expect(apiPatch).toHaveBeenCalledWith("http://127.0.0.1:8040/advisers/45/account-status", { schoolId: 12, isActive: false }, { silent: true })
})

test("downloads via a temporary link and releases its URL", () => {
  const create = URL.createObjectURL
  const revoke = URL.revokeObjectURL
  URL.createObjectURL = jest.fn(() => "blob:workbook")
  URL.revokeObjectURL = jest.fn()
  const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
  try {
    const blob = new Blob(["test"])
    saveAdvisersExport({ blob, filename: "members.xlsx" })
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
    expect(click).toHaveBeenCalledTimes(1)
    expect(click.mock.instances[0].download).toBe("members.xlsx")
    expect(click.mock.instances[0].isConnected).toBe(false)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:workbook")
  } finally {
    click.mockRestore()
    URL.createObjectURL = create
    URL.revokeObjectURL = revoke
  }
})
