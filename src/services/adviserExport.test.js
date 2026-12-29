/** @jest-environment node */
/* eslint-env node, jest */
import { Blob } from "buffer"
import { Readable } from "stream"
import nodeFetch, { Response } from "node-fetch"
import { createServer } from "http"
import * as XLSX from "xlsx"
import { apiGet } from "../helpers/httpClient.jsx"
import { getAdvisers, exportAdvisers } from "./adviserService.jsx"

jest.mock("../helpers/httpClient.jsx", () => ({ apiGet: jest.fn() }))
jest.mock("../helpers/authStorage.jsx", () => ({ getAccessToken: () => "test-token" }))

// Jest 27 lacks Node 24’s fetch and Blob globals.
global.window = { location: new URL("http://127.0.0.1:8040/") }
global.Blob = Blob
global.fetch = async (...args) => {
  const response = await nodeFetch(...args)
  return { ok: response.ok, headers: response.headers, body: Readable.toWeb(response.body) }
}

const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
test("downloads and reads a streamed workbook and CSV with the exact list filters", async () => {
  const rows = [["وضعیت مشاور", "وضعیت در هر مجموعه"], ["ترکیبی", "الف فعال، ب غیرفعال"]]
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "مشاوران")
  const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" })
  const requests = []
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost")
    requests.push([url.pathname, Object.fromEntries(url.searchParams), req.headers.authorization])
    if (url.pathname.endsWith("/xlsx")) {
      res.writeHead(200, { "Content-Type": mime, "Content-Disposition": 'attachment; filename="members.xlsx"' })
      res.write(bytes)
    } else {
      res.writeHead(200, { "Content-Type": "text/csv" })
      res.write("status\ninactive")
    }
    res.end()
  })
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve))
  const original = global.fetch
  const spy = jest.spyOn(global, "fetch").mockImplementation((url, config) =>
    original(url.replace("http://127.0.0.1:8040", "http://127.0.0.1:" + server.address().port), config))
  try {
    const filters = { schoolId: 12, isActive: false, search: " الف ", sortBy: "id", sortOrder: "DESC", page: 2, limit: 10 }
    await getAdvisers(filters)
    expect(apiGet.mock.calls[0][1].params).toEqual({ ...filters, search: "الف" })
    const progress = jest.fn()
    const file = await exportAdvisers("xlsx", filters, progress)
    expect(progress.mock.calls).toEqual([[null]])
    expect(file.filename).toBe("members.xlsx")
    expect(file.blob.type).toBe(mime)
    const result = XLSX.read(await file.blob.arrayBuffer(), { type: "array" })
    expect(XLSX.utils.sheet_to_json(result.Sheets["مشاوران"], { header: 1 })).toEqual(rows)
    const csv = await exportAdvisers("csv", filters)
    expect(await csv.blob.text()).toContain("inactive")
    const params = { schoolId: "12", isActive: "false", search: "الف", sortBy: "id", sortOrder: "DESC" }
    expect(requests).toEqual(["/advisers/export/xlsx", "/advisers/export"].map(path => [path, params, "Bearer test-token"]))
    await getAdvisers({ isActive: "" })
    expect(apiGet.mock.calls.at(-1)[1].params).toEqual({ page: 1, limit: 10 })
  } finally {
    spy.mockRestore()
    server.close()
  }
})

test("rejects errors and uses the workbook fallback name", async () => {
  const spy = jest.spyOn(global, "fetch")
  const reply = (data, options) => {
    const response = new Response(data, options)
    return { ok: response.ok, headers: response.headers, body: Readable.toWeb(Readable.from([Buffer.from(data)])) }
  }
  try {
    spy.mockResolvedValueOnce(reply("{}", { status: 403 }))
    await expect(exportAdvisers("xlsx", {})).rejects.toThrow()
    spy.mockResolvedValueOnce(reply("{}", { headers: { "Content-Type": mime } }))
    await expect(exportAdvisers("xlsx", {})).rejects.toThrow()
    spy.mockResolvedValueOnce(reply(new Uint8Array([80,75,3,4]), { headers: { "Content-Type": mime } }))
    expect((await exportAdvisers("xlsx", {})).filename).toBe("advisers.xlsx")
  } finally {
    spy.mockRestore()
  }
})
