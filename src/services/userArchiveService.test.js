import { apiDelete, apiPatch, apiGet } from "../helpers/httpClient.jsx"
import { archiveUser, unarchiveUser, deleteUser, getUsers } from "./userService.jsx"

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPatch: jest.fn(), apiDelete: jest.fn() }))

beforeEach(() => {
  jest.clearAllMocks()
  apiDelete.mockResolvedValue({ data: null })
  apiPatch.mockResolvedValue({ data: {} })
})

test.each([undefined, "", 0, -1, "invalid"])("missing or invalid school %s cannot issue DELETE", async schoolId => {
  await expect(deleteUser(17, schoolId)).rejects.toThrow()
  expect(apiDelete).not.toHaveBeenCalled()
})

test("detach only sends the chosen school", async () => {
  await deleteUser(17, "94")
  expect(apiDelete).toHaveBeenCalledWith(expect.stringMatching(/\/users\/17$/), { params: { schoolId: 94 }, silent: true })
  expect(apiPatch).not.toHaveBeenCalled()
})

test("global operations use explicit archive endpoints", async () => {
  await archiveUser(17)
  await unarchiveUser(17)
  expect(apiPatch.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(["/users/17/archive", "/users/17/unarchive"])
  expect(apiDelete).not.toHaveBeenCalled()
})

test("archive view requests archived users only", async () => {
  apiGet.mockResolvedValue({ data: { data: { items: [] } } })
  await getUsers({ archiveStatus: "archived" })
  expect(apiGet.mock.calls[0][1].params.archiveStatus).toBe("archived")
})
