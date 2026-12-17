export const submissionScope = user => {
  const roles = (user?.roles || []).map(role => typeof role === "string" ? role : role?.name)
  const admin = roles.includes("admin")
  const report = admin || roles.includes("manager")
  return { admin, report, title: report ? "گزارش پاسخ‌نامه‌های تماس ورودی" : "پاسخ‌نامه‌های من" }
}

export const answerIds = (value) => {
  let parsed = value
  if (typeof value === "string") {
    try { parsed = JSON.parse(value) } catch (_) { parsed = value.split(",") }
  }
  return [...new Set((Array.isArray(parsed) ? parsed : parsed == null ? [] : [parsed]).map(Number).filter((id) => Number.isInteger(id) && id > 0))].sort((a, b) => a - b)
}
export const normalizeSubmissionAnswers = (rows) => (Array.isArray(rows) ? rows : []).map((row) => ({
  questionId: Number(row.question?.id ?? row.support_form_question_id ?? row.question_id),
  question: { id: Number(row.question?.id ?? row.support_form_question_id ?? row.question_id), title: row.question?.title || row.question?.question || "", type: Number(row.question?.type), required: [true, 1, "1"].includes(row.question?.required), rtl: [true, 1, "1"].includes(row.question?.rtl), multiChoice: [true, 1, "1"].includes(row.question?.multi_choice), options: (row.question?.options || []).map((option) => ({ id: Number(option.id), label: option.answer || option.title || option.text || "" })) },
  answer: row.answer == null ? "" : String(row.answer), answerIds: answerIds(row.answer_ids),
}))
export const changedSubmissionAnswers = (original, edited) => edited.filter((row) => {
  const previous = original.find((item) => item.questionId === row.questionId)
  return !previous || previous.answer !== row.answer || JSON.stringify(answerIds(previous.answerIds)) !== JSON.stringify(answerIds(row.answerIds))
}).map((row) => ({ questionId: row.questionId, answer: row.answer, answerIds: answerIds(row.answerIds) }))
export const validateSubmissionAnswers = (rows) => {
  for (const row of rows) {
    const choice = [1, 2].includes(row.question.type)
    if (row.question.required && (choice ? !row.answerIds.length : !row.answer.trim())) return `پاسخ سؤال «${row.question.title}» الزامی است.`
    if (new Set(row.answerIds).size !== row.answerIds.length) return "گزینه تکراری مجاز نیست."
    if (row.answerIds.some((id) => !row.question.options.some((option) => option.id === id))) return `گزینه انتخاب‌شده برای «${row.question.title}» معتبر نیست.`
    if (choice && !row.question.multiChoice && row.answerIds.length > 1) return `برای «${row.question.title}» فقط یک گزینه انتخاب کنید.`
  }
  return ""
}
