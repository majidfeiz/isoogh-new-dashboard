/* eslint-env jest */
import { apiDelete, apiGet, apiPatch, apiPost } from "../helpers/httpClient.jsx"
import { incomingCallErrorMessage, archiveIncomingForm, deleteIncomingForm, getIncomingFormDetails, getIncomingSupportForms, updateIncomingForm, getIncomingStudentProfile, getIncomingStudentTimeline, getIncomingStudentSupporterForms, getMyIncomingSubmissions, getMyIncomingSubmission, updateMyIncomingSubmission, buildIncomingCallParams, createIncomingStudent, exportIncomingCalls, getIncomingAvailability, getIncomingCalls, getIncomingSupportForm, normalizeIncomingCall, normalizeIncomingCallPriorities, saveIncomingSupportForm, setIncomingAvailability, setIncomingPhoneAvailability, submitIncomingSupportForm, updateIncomingCallSettings } from "./incomingCallService.jsx"

jest.mock("../helpers/httpClient.jsx", () => ({
  apiGet: jest.fn(),
  apiDelete: jest.fn(),
  apiPost: jest.fn(),
  apiPatch: jest.fn(),
}))

beforeEach(() => {
  jest.clearAllMocks()
  apiPatch.mockResolvedValue({ data: { data: {} } })
})

test.each([
  ["consultant", "supporter", "voice"],
  ["supporter", "consultant", "voice"],
  ["voice", "consultant", "supporter"],
])("sends the selected priority order without internal form properties: %j", async (...priorities) => {
  await updateIncomingCallSettings("146", {
    priorities,
    voiceDestination: "  100  ",
    routingOrder: ["voice", "supporter", "consultant"],
    unexpected: true,
  })

  expect(apiPatch).toHaveBeenCalledWith(
    "http://127.0.0.1:8040/incoming-calls/settings",
    { schoolId: 146, priorities, voiceDestination: "100" },
    { silent: true },
  )
})

test("omits an empty voice destination and repairs invalid priorities", async () => {
  await updateIncomingCallSettings(146, {
    priorities: ["voice", "voice", "invalid"],
    voiceDestination: "   ",
  })

  expect(apiPatch.mock.calls[0][1]).toEqual({
    schoolId: 146,
    priorities: ["voice", "consultant", "supporter"],
  })
  expect(normalizeIncomingCallPriorities()).toEqual(["consultant", "supporter", "voice"])
})

test("maps the incoming-call snake_case response to fields displayed by the table", async () => {
  const apiItem = {
    id: "82801",
    src: "09126438720",
    dst: "2191301508",
    destination_type: "supporter",
    supporter_id: "1",
    unique_id: "1792325197.1012062",
    app_name: "Trunk API",
    duration_seconds: 12,
    started_at: "2026-10-18T12:06:37.841Z",
    answered_at: null,
    ended_at: null,
  }

  expect(normalizeIncomingCall(apiItem)).toEqual(expect.objectContaining({
    callerNumber: "09126438720",
    destination: "2191301508",
    destinationType: "supporter",
    supporterId: "1",
    uniqueId: "1792325197.1012062",
    appName: "Trunk API",
    durationSeconds: 12,
    startedAt: "2026-10-18T12:06:37.841Z",
    answeredAt: null,
    endedAt: null,
  }))
})

test("normalizes items returned by the incoming-calls endpoint", async () => {
  const { apiGet } = jest.requireMock("../helpers/httpClient.jsx")
  apiGet.mockResolvedValue({ data: { data: { items: [{ id: "1", src: "0912", dst: "219", started_at: "2026-10-18T12:00:00.000Z" }], meta: { page: 1, limit: 15, total: 1, lastPage: 1 } } } })

  const response = await getIncomingCalls({ schoolId: 146 })

  expect(response.items[0]).toEqual(expect.objectContaining({ callerNumber: "0912", destination: "219", startedAt: "2026-10-18T12:00:00.000Z" }))
})

test("uses incoming CDR fields and safe audio URLs without treating record as a URL", () => {
  const item = normalizeIncomingCall({
    id: 9,
    status: "routing",
    duration_seconds: 3,
    started_at: "2026-11-15T08:00:00Z",
    cdr: {
      history_id: 55,
      cuid: "cdr-1",
      type: "incoming",
      disposition: "ANSWERED",
      duration_seconds: 42,
      wait_seconds: 8,
      record: "provider-record-name.wav",
      started_at: "2026-11-15T08:01:00Z",
      ended_at: "2026-11-15T08:01:42Z",
    },
    audio_files: [
      { id: 2, name: "call.mp3", url: "https://files.example/call.mp3" },
      { id: 3, name: "unsafe.mp3", url: "javascript:alert(1)" },
    ],
  })
  expect(item).toMatchObject({
    durationSeconds: 42,
    startedAt: "2026-11-15T08:01:00Z",
    endedAt: "2026-11-15T08:01:42Z",
    cdr: { historyId: 55, type: "incoming", disposition: "ANSWERED", record: "provider-record-name.wav" },
    audioFiles: [{ id: 2, name: "call.mp3", url: "https://files.example/call.mp3" }],
  })
  expect(item.audioFiles.some((audio) => audio.url === item.cdr.record)).toBe(false)
})

test("does not return an outgoing CDR from the incoming calls endpoint", async () => {
  apiGet.mockResolvedValue({ data: { data: { items: [{ id: 1, cdr: { type: "incoming" } }, { id: 2, cdr: { type: "outgoing" } }], meta: { total: 2 } } } })
  const response = await getIncomingCalls({ schoolId: 146 })
  expect(response.items.map((item) => item.id)).toEqual([1])
})

test("sends every report filter with a half-open local date range", () => {
  const params = buildIncomingCallParams({ schoolId: "146", page: 3, limit: 20, search: " علی ", status: "answered", ssn: " 001 ", username: " sara ", formId: "8", from: "2026-10-20", to: "2026-10-21", sortBy: "durationSeconds", sortOrder: "ASC" })
  expect(params).toEqual(expect.objectContaining({ schoolId: 146, page: 3, limit: 20, search: "علی", ssn: "001", username: "sara", formId: 8, sortBy: "durationSeconds", sortOrder: "ASC" }))
  const from = new Date(params.from); const to = new Date(params.to)
  expect(from.getFullYear()).toBe(2026); expect(from.getMonth()).toBe(9); expect(from.getDate()).toBe(20); expect(from.getHours()).toBe(0)
  expect(to.getFullYear()).toBe(2026); expect(to.getMonth()).toBe(9); expect(to.getDate()).toBe(22); expect(to.getHours()).toBe(0)
})

test.each(["csv", "xlsx"])("exports %s with active filters and without pagination", async (format) => {
  const blob = new Blob(["report"]); apiGet.mockResolvedValue({ data: blob, headers: { "content-disposition": `attachment; filename=report.${format}` } })
  await expect(exportIncomingCalls(format, { schoolId: 146, page: 7, limit: 10, status: "missed", search: "0912", sortBy: "startedAt", sortOrder: "DESC" })).resolves.toEqual({ blob, filename: `report.${format}` })
  expect(apiGet.mock.calls[0][1].params).toEqual({ schoolId: 146, search: "0912", ssn: undefined, username: undefined, formId: undefined, from: undefined, to: undefined, sortBy: "startedAt", sortOrder: "DESC" })
})

test("gets and normalizes consultant availability for the selected school", async () => {
  const controller = new AbortController()
  apiGet.mockResolvedValue({ data: { data: { actorType: "consultant", schoolId: 146, isAvailable: true } } })

  await expect(getIncomingAvailability("146", controller.signal)).resolves.toEqual({
    actorType: "consultant", schoolId: 146, isAvailable: true, isPhoneAvailable: false,
  })
  expect(apiGet).toHaveBeenCalledWith("http://127.0.0.1:8040/incoming-calls/availability", {
    params: { schoolId: 146 }, signal: controller.signal, silent: true,
  })
})

test("patches availability with the exact numeric school body and trusts the response", async () => {
  apiPatch.mockResolvedValue({ data: { data: { actorType: "supporter", schoolId: 146, isAvailable: false } } })

  await expect(setIncomingAvailability("146", true)).resolves.toEqual({
    actorType: "supporter", schoolId: 146, isAvailable: false, isPhoneAvailable: false,
  })
  expect(apiPatch).toHaveBeenCalledWith(
    "http://127.0.0.1:8040/incoming-calls/availability",
    { schoolId: 146, isAvailable: true },
    { silent: true }
  )
})

test("loads and versions the incoming supporter form in the active school", async () => {
  apiGet.mockResolvedValue({ data: { data: { form: null } } })
  apiPost.mockResolvedValue({ data: { data: { id: 8 } } })
  const controller = new AbortController()
  expect(await getIncomingSupportForm("94", controller.signal)).toEqual({ form: null })
  expect(apiGet.mock.calls[0][1].params).not.toHaveProperty("supportFormId")
  const details = { schoolId: 94, form: { id: 7, questions: [{ id: 51 }] } }
  apiGet.mockResolvedValueOnce({ data: { data: details } })
  expect(await getIncomingSupportForm("94", controller.signal, "7")).toEqual(details)
  expect(apiGet).toHaveBeenLastCalledWith("http://127.0.0.1:8040/incoming-calls/support-form", {
    params: { schoolId: 94, supportFormId: 7 }, signal: controller.signal, silent: true,
  })
  await saveIncomingSupportForm({ schoolId: "94", title: " فرم تماس ", questions: [{ question: "موضوع؟", type: 0 }] })
  expect(apiGet).toHaveBeenCalledWith("http://127.0.0.1:8040/incoming-calls/support-form", { params: { schoolId: 94 }, signal: controller.signal, silent: true })
  expect(apiPost).toHaveBeenCalledWith("http://127.0.0.1:8040/incoming-calls/support-form", { schoolId: 94, title: "فرم تماس", questions: [{ question: "موضوع؟", type: 0 }] }, { silent: true })
})

test("creates a student with callerPhone and atomically submits answers", async () => {
  apiPost.mockResolvedValue({ data: { data: { id: 12 } } })
  await createIncomingStudent({ schoolId: "94", name: "علی", phone: "0912", username: "0912", password: "1234567890", callerPhone: "021" })
  await submitIncomingSupportForm(71, { schoolId: "94", studentId: "12", supportFormId: "4", result: " پیگیری شد ", note: " توضیح ", answers: [{ questionId: 7, answer: "پاسخ", answerIds: [] }] })
  expect(apiPost.mock.calls[0][1]).toEqual(expect.objectContaining({ schoolId: 94, callerPhone: "021", password: "1234567890" }))
  expect(apiPost.mock.calls[1]).toEqual(["http://127.0.0.1:8040/incoming-calls/71/support-form-submissions", { schoolId: 94, studentId: 12, supportFormId: 4, result: "پیگیری شد", note: "توضیح", answers: [{ questionId: 7, answer: "پاسخ", answerIds: [] }] }, { silent: true }])
})

 test("prioritizes src and CDR and keeps unknown caller recordings explicit", () => {
  expect(normalizeIncomingCall({ src: "021123", callerNumber: "wrong", isUnknownCaller: true, disposition: "ANSWERED", durationSeconds: 8, cdr: { durationSeconds: 0 }, audioFiles: [] })).toEqual(expect.objectContaining({ callerNumber: "021123", isUnknownCaller: true, disposition: "ANSWERED", durationSeconds: 0, audioFiles: [] }))
  expect(normalizeIncomingCall({ durationSeconds: 8, cdr: {} }).durationSeconds).toBe(8)
 })
 test("preserves ISO exclusive boundaries and partial names for exports", () => {
  expect(buildIncomingCallParams({ schoolId: 146, adviserName: " علی ", supporterName: " رضا ", from: "2026-10-20T08:00:00Z", to: "2026-10-21T08:00:00Z" }, false)).toEqual(expect.objectContaining({ adviserName: "علی", supporterName: "رضا", from: "2026-10-20T08:00:00.000Z", to: "2026-10-21T08:00:00.000Z" }))
 })

 test.each(["ANSWERED", "NO ANSWER", "BUSY", "FAILED"])("sends CDR result %s with URLSearchParams encoding", async (disposition) => {
  apiGet.mockResolvedValue({ data: { data: { items: [] } } })
  await getIncomingCalls({ schoolId: 146, disposition, status: "answered" })
  const config = apiGet.mock.calls[0][1]
  expect(config.params).toEqual(expect.objectContaining({ disposition, schoolId: 146 }))
  expect(config.params).not.toHaveProperty("status")
  const encoded = config.paramsSerializer.serialize(config.params)
  expect(new URLSearchParams(encoded).get("disposition")).toBe(disposition)
  if (disposition === "NO ANSWER") expect(encoded).toContain("disposition=NO+ANSWER")
 })
 test.each(["ALL", undefined, "invalid"])("omits unfiltered or invalid disposition %s", (disposition) => {
  expect(buildIncomingCallParams({ schoolId: 146, disposition }).disposition).toBeUndefined()
 })
 test.each(["csv", "xlsx"])("exports %s with CDR disposition and blob response", async (format) => {
  apiGet.mockResolvedValue({ data: new Blob(["report"]) })
  await exportIncomingCalls(format, { schoolId: 146, disposition: "NO ANSWER", adviserName: "Ali", formId: 8 })
  const [url, config] = apiGet.mock.calls[0]
  expect(url).toContain(`/incoming-calls/export/${format}`)
  expect(config.responseType).toBe("blob")
  expect(config.params).toEqual(expect.objectContaining({ schoolId: 146, disposition: "NO ANSWER", adviserName: "Ali", formId: 8 }))
  expect(config.paramsSerializer.serialize(config.params)).toContain("disposition=NO+ANSWER")
 })

test.each(["csv", "xlsx"])("exports all schools only with explicit report scope (%s)", async (format) => {
  apiGet.mockResolvedValue({ data: new Blob(["report"]) })
  await exportIncomingCalls(format, { allSchools: true, disposition: "ANSWERED", search: "Ali" })
  const config = apiGet.mock.calls[0][1]
  expect(config.params).not.toHaveProperty("schoolId")
  expect(config.paramsSerializer.serialize(config.params)).not.toMatch(/schoolId|allSchools|all/)
  expect(config.params.disposition).toBe("ANSWERED")
})
test("requires a positive school outside the explicit all-schools report scope", () => {
  expect(() => buildIncomingCallParams({})).toThrow()
  expect(() => buildIncomingCallParams({ schoolId: "all" })).toThrow()
  expect(buildIncomingCallParams({ allSchools: true, schoolId: 146 }).schoolId).toBe(146)
  expect(buildIncomingCallParams({ allSchools: true })).not.toHaveProperty("schoolId")
})

test("lists only safe submission fields and preserves Persian date filters", async () => {
  apiGet.mockResolvedValue({ data: { data: { items: [{ answerSessionId: 9, incomingCallId: 71, studentId: 12, supportFormId: 4, studentName: "علی رضایی", supportFormTitle: "پیگیری آموزشی", submittedAt: "now", password: "secret" }], meta: { page: 2, limit: 20, total: 30 } } } })
  const result = await getMyIncomingSubmissions({ schoolId: 146, page: 2, callId: 71, from: "1405/09/23", to: "1405/09/24" })
  expect(result.items[0]).not.toHaveProperty("password")
  expect(result.items[0]).toEqual(expect.objectContaining({ studentId: 12, supportFormId: 4, studentName: "علی رضایی", supportFormTitle: "پیگیری آموزشی" }))
  expect(apiGet).toHaveBeenCalledTimes(1)
  expect(result.pagination.total).toBe(30)
  expect(apiGet.mock.calls[0][1].params).toEqual(expect.objectContaining({ schoolId: 146, callId: 71, from: "1405/09/23", to: "1405/09/24" }))
})
test("loads the answer array and patches only explicit answer changes", async () => {
  apiGet.mockResolvedValue({ data: { data: [{ question_id: 3, question: { id: 3, type: 0 }, answer: "text" }] } })
  const rows = await getMyIncomingSubmission(9, 146)
  expect(rows[0].questionId).toBe(3)
  apiPatch.mockResolvedValue({ data: { data: {} } })
  const changes = [{ questionId: 3, answer: "", answerIds: [] }]
  await updateMyIncomingSubmission(9, 146, changes)
  expect(apiPatch).toHaveBeenCalledWith(expect.stringContaining("/incoming-calls/support-form-submissions/9"), { schoolId: 146, answers: changes }, { silent: true })
})

test.each([null, ""])("keeps null or empty submission names (%s)", async (value) => {
  apiGet.mockResolvedValue({ data: { data: { items: [{ answerSessionId: 9, studentId: 12, supportFormId: 4, studentName: value, supportFormTitle: value }], meta: { page: 3, limit: 20, total: 44 } } } })
  const result = await getMyIncomingSubmissions({ schoolId: 146, page: 3 })
  expect(result.items[0]).toEqual(expect.objectContaining({ studentId: 12, supportFormId: 4, studentName: value, supportFormTitle: value }))
  expect(result.pagination).toEqual({ page: 3, limit: 20, total: 44 })
  expect(apiGet).toHaveBeenCalledTimes(1)
})

test("answered admin report uses the exact query and keeps sparse rows and submission metadata", async () => {
  const incomingSupportForm = { formId: 6, title: "پیگیری تماس", answerSessionId: "session", submittedAt: "2026-12-18T08:30:00Z", supporterId: 4 }
  const meta = { page: 1, limit: 20, total: 45, lastPage: 3 }
  apiGet.mockClear()
  apiGet.mockResolvedValueOnce({ data: { data: { items: [
    { id: 1, supportForm: { title: "مشاور" }, incomingSupportForm: null },
    { id: 2, incomingSupportForm, durationSeconds: 0, cdr: { waitSeconds: 0, record: "private.wav" } },
  ], meta } } })
  const result = await getIncomingCalls({ allSchools: true, disposition: "ANSWERED" })
  expect(apiGet).toHaveBeenCalledTimes(1)
  const [, config] = apiGet.mock.calls[0]
  expect(config.paramsSerializer.serialize(config.params)).toBe("page=1&limit=20&disposition=ANSWERED&sortBy=startedAt&sortOrder=DESC")
  expect(result.pagination).toEqual(meta)
  expect(result.items).toMatchObject([
    { id: 1, incomingSupportForm: null },
    { id: 2, incomingSupportForm, durationSeconds: 0, cdr: { waitSeconds: 0 }, audioFiles: [] },
  ])
})

test.each([
  ["profile", getIncomingStudentProfile, { student: { id: 27 }, incomingCalls: [] }],
  ["timeline", getIncomingStudentTimeline, { items: [] }],
  ["supporter-forms", getIncomingStudentSupporterForms, { items: [] }],
])("student %s scopes the GET, forwards cancellation and unwraps once", async (path, load, payload) => {
  const { signal } = new AbortController()
  apiGet.mockResolvedValueOnce({ data: { data: payload } })
  expect(await load("27", "14", signal)).toEqual(payload)
  expect(apiGet).toHaveBeenCalledWith(
    expect.stringContaining(`/incoming-calls/students/27/${path}`),
    expect.objectContaining({ params: { schoolId: 14 }, signal }),
  )
})

test("aggregate submissions omit schoolId, retain report fields and still require scope for detail", async () => {
  const row = {
    schoolId: 146, schoolName: "مجموعه", supporterId: 12, supporterName: "رضا", submittedByUserId: 91, canEdit: false,
    answerSessionId: "550e8400-e29b-41d4-a716-446655440000", incomingCallId: "71", studentId: "123", supportFormId: "6",
  }
  apiGet.mockResolvedValueOnce({ data: { data: { items: [row], meta: { total: 41 } } } })
  const data = await getMyIncomingSubmissions({ allSchools: true, supporterName: " رضا " })
  const { params } = apiGet.mock.calls[0][1]
  expect(params).not.toHaveProperty("schoolId")
  expect(params).not.toHaveProperty("supporterId")
  expect(params).toMatchObject({ page: 1, limit: 20, supporterName: "رضا" })
  expect(data.items[0]).toMatchObject(row)
  expect(data.pagination.total).toBe(41)
  await expect(getMyIncomingSubmission(row.answerSessionId)).rejects.toThrow()
  await expect(getMyIncomingSubmissions({})).rejects.toThrow()
  expect(apiGet).toHaveBeenCalledTimes(1)
})

test("filters scoped submissions by supporter id and composes filters", async () => {
  apiGet.mockResolvedValueOnce({ data: { data: { items: [] } } })
  await getMyIncomingSubmissions({ schoolId: "146", supporterId: "12", callId: "71", formId: "6", page: 2, limit: 10, search: " نام " })
  expect(apiGet.mock.calls[0][1].params).toMatchObject({ schoolId: 146, supporterId: 12, callId: "71", formId: "6", page: 2, limit: 10, search: "نام" })
})

test("incoming form management keeps list search and mutations school scoped", async () => {
  const data = { items: [], meta: { total: 0 } }
  apiGet.mockResolvedValue({ data: { data } })
  apiDelete.mockResolvedValue({ data: {} })
  await getIncomingSupportForms({ schoolId: 94, search: "  فرم  ", archived: true, page: 2 })
  expect(Object.fromEntries(apiGet.mock.calls[0][1].params)).toEqual({ schoolId: "94", search: "فرم", status: "archived", page: "2", limit: "20" })
  const url = expect.stringMatching(/\/incoming-calls\/support-forms\/7$/)
  await getIncomingFormDetails(7, "94")
  expect(apiGet).toHaveBeenLastCalledWith(url, expect.objectContaining({ params: { schoolId: 94 } }))
  const body = { schoolId: 94, title: "فرم", questions: [{ question: "نتیجه" }] }
  await updateIncomingForm(7, body)
  expect(apiPatch).toHaveBeenCalledWith(url, body, { silent: true })
  await archiveIncomingForm(7, 94)
  expect(apiPatch).toHaveBeenCalledWith(expect.stringMatching(/\/incoming-calls\/support-forms\/7\/archive$/), { schoolId: 94 }, { silent: true })
  await expect(deleteIncomingForm(7, 0)).rejects.toThrow()
  expect(apiDelete).not.toHaveBeenCalled()
  await deleteIncomingForm(7, 94)
  expect(apiDelete).toHaveBeenCalledWith(url, { params: { schoolId: 94 }, silent: true })
})

test("submission list preserves each form title and original identifier in one request", async () => {
  const items = [
    { schoolId: 31, answerSessionId: "s1", supportFormId: "7", supportFormTitle: "  فرم قدیمی  " },
    { schoolId: 32, answerSessionId: "s2", supportFormId: 12, supportFormTitle: "<b>فرم</b>" },
    { schoolId: 32, answerSessionId: "s3", supportFormId: null, supportFormTitle: null },
  ]
  const meta = { page: 1, limit: 20, total: 3, lastPage: 1 }
  apiGet.mockResolvedValueOnce({ data: { data: { items, meta } } })
  const result = await getMyIncomingSubmissions({ allSchools: true })
  expect(result.items).toMatchObject(items)
  expect(result.pagination).toEqual(meta)
  expect(apiGet).toHaveBeenCalledTimes(1)
})

test.each([true, false])("phone availability request %s uses one exact PATCH and maps both flags", async enabled => {
  const url = "http://127.0.0.1:8040/incoming-calls/availability"
  const data = { schoolId: 144, actorType: "supporter", isAvailable: false, isPhoneAvailable: enabled }
  apiGet.mockResolvedValueOnce({ data: { data } })
  expect(await getIncomingAvailability("144")).toEqual(data)
  expect(apiGet).toHaveBeenCalledWith(url, expect.objectContaining({ params: { schoolId: 144 } }))
  apiPatch.mockResolvedValueOnce({ data: { data } })
  expect(await setIncomingPhoneAvailability("144", enabled)).toEqual(data)
  expect(apiPatch).toHaveBeenCalledTimes(1)
  expect(apiPatch).toHaveBeenCalledWith(url, { schoolId: 144, mode: "phone", isAvailable: enabled }, { silent: true })
})

test("online PATCH retains custom config and maps snake case availability", async () => {
  const config = { signal: new AbortController().signal }
  apiPatch.mockResolvedValueOnce({ data: { data: { school_id: 144, actor_type: "supporter", is_available: 0, is_phone_available: 1 } } })
  expect(await setIncomingAvailability(144, false, config)).toMatchObject({ isAvailable: false, isPhoneAvailable: true })
  expect(apiPatch).toHaveBeenCalledWith(expect.any(String), { schoolId: 144, isAvailable: false }, config)
  expect(normalizeIncomingCall({ phoneOnly: true }).phoneOnly).toBe(true)
})

test("registration in progress takes precedence over generic conflict hints", () => {
  const error = { response: { status: 409, data: { code: "REGISTRATION_IN_PROGRESS" } } }
  expect(incomingCallErrorMessage(error, "duplicate")).toContain("جستجو")
  expect(incomingCallErrorMessage({ response: { status: 409 } }, "duplicate")).toBe("duplicate")
})
