import { buildAnswerPayload, createAnswerCallContext, getAnswerDisplayText, getAnswerRequestError, getAnswerSubmitMessage, getFlowVoipCallId, getRequiredQuestionIdsFromError, getSessionForVoipCall, getUnansweredQuestions, getUnansweredRequiredQuestions, hasQuestionAnswer, hydrateAnswers } from "./answerFormUtils.js";

const questions = [
  { id: 10, type: 0 },
  { id: 11, type: 1, options: [{ id: 51 }] },
  { id: 12, type: 2, multiChoice: true, options: [{ id: 61 }, { id: 62 }] },
];

test("type 4 requires an ISO value with timezone and submits it as text", () => {
  const question = { id: 44, type: 4, required: true, options: [] };
  expect(hasQuestionAnswer(question, "2026-12-01T14:30:00")).toBe(false);
  expect(hasQuestionAnswer(question, "2026-12-01T14:30:00+03:30")).toBe(true);
  expect(buildAnswerPayload([question], { 44: "2026-12-01T14:30:00+03:30" })).toEqual([{ questionId: 44, answer: "2026-12-01T14:30:00+03:30" }]);
});

test("validates text, single choice and multi choice answers", () => {
  expect(hasQuestionAnswer(questions[0], "   ")).toBe(false);
  expect(hasQuestionAnswer(questions[1], 0)).toBe(false);
  expect(hasQuestionAnswer(questions[1], "51")).toBe(true);
  expect(hasQuestionAnswer(questions[2], [])).toBe(false);
  expect(hasQuestionAnswer(questions[2], [0, "", 61])).toBe(true);
  expect(hasQuestionAnswer(questions[1], 999)).toBe(false);
  expect(hasQuestionAnswer(questions[2], [999])).toBe(false);
});

test("rejects empty and zero numeric answers", () => {
  const numericQuestion = { id: 13, type: 3, required: true, options: [] };
  expect(hasQuestionAnswer(numericQuestion, " ")).toBe(false);
  expect(hasQuestionAnswer(numericQuestion, 0)).toBe(false);
  expect(hasQuestionAnswer(numericQuestion, "0")).toBe(false);
  expect(hasQuestionAnswer(numericQuestion, "12")).toBe(true);
});

test("only reports unanswered required questions", () => {
  const requiredQuestions = [
    { ...questions[0], required: true },
    { ...questions[1], required: false },
    { ...questions[2], required: true },
  ];
  expect(getUnansweredRequiredQuestions(requiredQuestions, { 10: "  ", 11: "", 12: [] }))
    .toEqual([requiredQuestions[0], requiredQuestions[2]]);
  expect(getUnansweredRequiredQuestions(requiredQuestions, { 10: "متن", 12: [61] })).toEqual([]);
});

test("extracts required question ids only from 400/422 validation errors", () => {
  const requiredQuestions = [
    { ...questions[0], required: true },
    { ...questions[1], required: false },
    { ...questions[2], required: true },
  ];
  const error = { response: { status: 422, data: { message: "required", errors: [{ questionId: 10 }], missingQuestionIds: [11, 12] } } };
  expect(getRequiredQuestionIdsFromError(error, requiredQuestions)).toEqual([10, 12]);
  expect(getRequiredQuestionIdsFromError({ response: { status: 500, data: { questionIds: [10] } } }, requiredQuestions)).toEqual([]);
});

test("builds the API payload only from the current question list", () => {
  const answers = { 10: "  پاسخ  ", 11: "51", 12: [0, 61, "62"], 99: 777 };
  expect(getUnansweredQuestions(questions, answers)).toEqual([]);
  expect(buildAnswerPayload(questions, answers)).toEqual([
    { questionId: 10, answer: "پاسخ" },
    { questionId: 11, answerId: 51 },
    { questionId: 12, answerId: [61, 62] },
  ]);
});

test("serializes one multi-choice selection under answerId and never answerIds", () => {
  const payload = buildAnswerPayload(questions, { 10: "", 11: 51, 12: ["61"] });

  expect(payload).toEqual([
    { questionId: 10 },
    { questionId: 11, answerId: 51 },
    { questionId: 12, answerId: [61] },
  ]);
  expect(payload.some((answer) => Object.prototype.hasOwnProperty.call(answer, "answerIds"))).toBe(false);
});

test("serializes a type-2 single-choice value as a numeric answerId", () => {
  const question = { id: 7168, type: 2, multiChoice: false, options: [{ id: 123 }, { id: 124 }] };

  expect(buildAnswerPayload([question], { 7168: 124 })).toEqual([
    { questionId: 7168, answerId: 124 },
  ]);
});

test("sends a unique full snapshot including unanswered questions", () => {
  expect(buildAnswerPayload([...questions, questions[0]], { 10: "", 11: 999, 12: [] })).toEqual([
    { questionId: 10 },
    { questionId: 11 },
    { questionId: 12 },
  ]);
});

test("hydrates text, single and multi-choice values from one VoIP session", () => {
  expect(hydrateAnswers(questions, { answers: [
    { questionId: 10, answerText: "متن قبلی" },
    { questionId: 11, answerId: 51 },
    { questionId: 12, answerIds: [61, 62] },
  ] })).toEqual({ 10: "متن قبلی", 11: 51, 12: [61, 62] });
});

test("hydrates a legacy multi-choice answerId as a one-item numeric array", () => {
  expect(hydrateAnswers(questions, { answers: [
    { questionId: 12, answerId: "61" },
  ] })).toEqual({ 12: [61] });
});

test("hydrates choice ids from answer and resolves their labels for display", () => {
  const labeledQuestions = [
    { ...questions[1], options: [{ id: "51", label: "بله" }] },
    { ...questions[2], options: [{ id: "61", label: "الف" }, { id: 62, label: "ب" }] },
  ];
  const session = { answers: [
    { questionId: 11, answer: "51" },
    { questionId: 12, answer: [{ id: 61 }, { answerId: "62" }] },
  ] };

  expect(hydrateAnswers(labeledQuestions, session)).toEqual({ 11: 51, 12: [61, 62] });
  expect(getAnswerDisplayText(labeledQuestions[0], session.answers[0])).toBe("بله");
  expect(getAnswerDisplayText(labeledQuestions[1], session.answers[1])).toBe("الف، ب");
  expect(getAnswerDisplayText(labeledQuestions[0], { answerId: null })).toBe("—");
});

test("hydrates selected options from their returned text when choice ids are null", () => {
  const labeledQuestions = [
    { ...questions[1], options: [{ id: 51, label: "انجام شد" }, { id: 52, label: "انجام نشد" }] },
    { ...questions[2], options: [{ id: 61, label: "گزینه اول" }, { id: 62, label: "گزینه دوم" }] },
  ];

  expect(hydrateAnswers(labeledQuestions, { answers: [
    { questionId: 11, answerId: null, answerText: " انجام شد " },
    { questionId: 12, answerIds: null, answerText: "گزینه اول، گزینه دوم" },
  ] })).toEqual({ 11: 51, 12: [61, 62] });
});

test("treats a numeric answer as an option label when it is not an option id", () => {
  const numericQuestion = { id: 11, type: 1, options: [
    { id: 501, label: "1" },
    { id: 502, label: "۲" },
  ] };

  expect(hydrateAnswers([numericQuestion], { answers: [
    { questionId: 11, answerId: null, answer: "2" },
  ] })).toEqual({ 11: 502 });
});

test("selects a session only by its exact voipCallId", () => {
  const sessions = [{ voipCallId: 900, answers: [] }, { voipCallId: 901, answers: [] }];
  expect(getSessionForVoipCall(sessions, 901)).toBe(sessions[1]);
  expect(() => getSessionForVoipCall(sessions, 902)).toThrow("متعلق به تماس انتخاب‌شده نیست");
});

test("reuses a new call id only for the same student and form flow", () => {
  const context = { currentVoipCallId: 777, currentStudentId: 20, targetStudentId: 20, currentFormId: 10, targetFormId: 10 };
  expect(getFlowVoipCallId(context)).toBe(777);
  expect(getFlowVoipCallId({ ...context, targetStudentId: 21 })).toBeNull();
  expect(getFlowVoipCallId({ ...context, targetFormId: 11 })).toBeNull();
});

test("creates one numeric immutable snapshot from the queued call response ids", () => {
  const student = { studentId: 20 };
  expect(createAnswerCallContext({ formId: "10", studentId: "20", voipCallId: "3521346", student, isNewCall: true })).toEqual({
    formId: 10,
    studentId: 20,
    voipCallId: 3521346,
    student,
    isNewCall: true,
  });
  expect(createAnswerCallContext({ formId: 10, studentId: 20, voipCallId: null })).toBeNull();
});

test("uses the returned status and completeness for the success message", () => {
  expect(getAnswerSubmitMessage({ status: 1, isComplete: false })).toBe("تماس با تأیید مشاور موفق ثبت شد");
  expect(getAnswerSubmitMessage({ status: 2, isComplete: false })).toBe("تماس ناموفق/ناقص ثبت شد");
});

test("maps authorization and missing-call errors to actionable messages", () => {
  expect(getAnswerRequestError({ response: { status: 404 } })).toBe("تماس معتبر پیدا نشد");
  expect(getAnswerRequestError({ response: { status: 403 } })).toBe("این دانش‌آموز در این فرم به شما تخصیص داده نشده است");
  expect(getAnswerRequestError({ response: { status: 400, data: { message: ["questionId تکراری است"] } } })).toBe("questionId تکراری است");
});
