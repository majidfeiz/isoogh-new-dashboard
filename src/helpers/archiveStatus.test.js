import { archiveWarning, archiveMismatch } from "./archiveStatus"

const data = { code: "ARCHIVE_STATE_UNCONFIRMED", message: "private details" }

test.each([data, { data }])("requires verification before retrying archive changes", body => {
  const error = { response: { status: 409, data: body } }
  expect(archiveWarning(error)).toContain("پیش از تکرار")
  expect(archiveWarning(error, true)).toContain("بخشی از فایل")
  expect(archiveWarning(error)).not.toContain(data.message)
})

test("keeps other conflicts and permission errors separate", () => {
  expect(archiveWarning({ response: { status: 409, data: { code: "ACCOUNT_UPDATE_CONFLICT" } } })).toBeNull()
  expect(archiveWarning({ response: { status: 403, data } })).toBeNull()
  expect(archiveWarning(new Error())).toBeNull()
})

test.each([
  ["account_archived_only", "حساب کاربر آرشیو است"],
  ["student_archived_only", "پرونده دانش‌آموز آرشیو است"],
  ["missing_account", "پیدا نشد"],
  ["multiple_students", "چند پرونده"],
])("explains %s", (status, text) => {
  expect(archiveMismatch(status)).toContain(text)
})

test.each(["matched", undefined, "unknown"])("no warning for %s", status => {
  expect(archiveMismatch(status)).toBeNull()
})
