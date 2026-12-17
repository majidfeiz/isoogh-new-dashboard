import { answerIds, normalizeSubmissionAnswers, changedSubmissionAnswers, validateSubmissionAnswers } from "./incomingSubmissionUtils.js"

test("preserves session order and resolves JSON and CSV option identifiers", () => {
  const rows = normalizeSubmissionAnswers([{ question_id: 8, answer_ids: "[12,11,12]", question: { id: 8, type: 1, options: [{ id: 11, answer: "گزینه اول" }] } }, { question_id: 3, answer: "متن", question: { id: 3, type: 0 } }])
  expect(rows.map((row) => row.questionId)).toEqual([8, 3])
  expect(rows[0].answerIds).toEqual([11, 12])
  expect(rows[0].question.options[0].label).toBe("گزینه اول")
  expect(answerIds("11,12")).toEqual([11, 12])
})
test("sends only modified answers and explicitly clears optional responses", () => {
  const rows = normalizeSubmissionAnswers([{ question: { id: 3, type: 0 }, answer: "متن" }, { question: { id: 8, type: 1 }, answer_ids: [11] }])
  expect(changedSubmissionAnswers(rows, rows)).toEqual([])
  expect(changedSubmissionAnswers(rows, [{ ...rows[0], answer: "" }, rows[1]])).toEqual([{ questionId: 3, answer: "", answerIds: [] }])
})
test("rejects missing required answers and options owned by a different question", () => {
  const rows = normalizeSubmissionAnswers([{ question: { id: 8, title: "سؤال", required: true, type: 1, options: [{ id: 11, answer: "اول" }] }, answer_ids: [] }])
  expect(validateSubmissionAnswers(rows)).toMatch(/الزامی/)
  expect(validateSubmissionAnswers([{ ...rows[0], answerIds: [12] }])).toMatch(/معتبر نیست/)
  expect(validateSubmissionAnswers([{ ...rows[0], answerIds: [11] }])).toBe("")
})

test("rejects duplicate choices and multiple radio values", () => {
  const [row] = normalizeSubmissionAnswers([{ question: { id: 1, type: 2, options: [{ id: 1 }, { id: 2 }] } }])
  expect(validateSubmissionAnswers([{ ...row, answerIds: [1, 1] }])).toMatch(/تکراری/)
  expect(validateSubmissionAnswers([{ ...row, answerIds: [1, 2] }])).toMatch(/فقط یک/)
})
