import PropTypes from "prop-types"
import React from "react"
import { Button, FormGroup, Input, Label } from "reactstrap"
export default function IncomingAnswerFields({
  questions,
  answers,
  setAnswers,
  questionErrors = new Set(),
  allowClear = false,
  readOnly = false,
}) {
  const setChoice = (question, optionId, checked) => {
    const current = answers[question.id]?.answerIds || []
    setAnswers({
      ...answers,
      [question.id]: {
        answerIds: question.multi_choice
          ? checked
            ? [...new Set([...current, optionId])]
            : current.filter((id) => id !== optionId)
          : [optionId],
      },
    })
  }
  return (
    <>
      {questions.map((question) => (
        <FormGroup
          key={question.id}
          className={
            questionErrors.has(Number(question.id))
              ? "border border-danger rounded p-2"
              : ""
          }
        >
          <Label htmlFor={`incoming-answer-${question.id}`}>
            {question.title || question.question}
            {question.required && <span className="text-danger"> *</span>}
          </Label>
          {[1, 2].includes(Number(question.type)) ? (
            <div>
              {(question.options || []).map((option) => (
                <div
                  className="form-check py-2"
                  key={option.id}
                  role={question.multi_choice ? "checkbox" : "radio"}
                  aria-disabled={readOnly}
                  tabIndex={readOnly ? -1 : 0}
                  aria-checked={(
                    answers[question.id]?.answerIds || []
                  ).includes(Number(option.id))}
                  onClick={readOnly ? undefined : () =>
                    setChoice(
                      question,
                      Number(option.id),
                      !(answers[question.id]?.answerIds || []).includes(
                        Number(option.id),
                      ),
                    )
                  }
                  onKeyDown={readOnly ? undefined : (event) => {
                    if (event.key === " " || event.key === "Enter") {
                      event.preventDefault()
                      setChoice(
                        question,
                        Number(option.id),
                        !(answers[question.id]?.answerIds || []).includes(
                          Number(option.id),
                        ),
                      )
                    }
                  }}
                  style={{ cursor: readOnly ? "default" : "pointer" }}
                >
                  <Input
                    className="form-check-input"
                    type={question.multi_choice ? "checkbox" : "radio"}
                    name={`question-${question.id}`}
                    checked={(answers[question.id]?.answerIds || []).includes(
                      Number(option.id),
                    )}
                    readOnly
                    disabled={readOnly}
                    tabIndex={-1}
                    aria-hidden="true"
                    style={{ pointerEvents: "none" }}
                  />
                  <Label
                    className="form-check-label"
                    style={{ pointerEvents: "none" }}
                  >
                    {option.answer || option.title}
                  </Label>
                </div>
              ))}
            </div>
          ) : (
            <Input
              id={`incoming-answer-${question.id}`}
              type={Number(question.type) === 4 ? "datetime-local" : "textarea"}
              dir={question.rtl ? "rtl" : "ltr"}
              value={answers[question.id]?.answer || ""}
              readOnly={readOnly}
              onChange={readOnly ? undefined : (event) =>
                setAnswers({
                  ...answers,
                  [question.id]: { answer: event.target.value, answerIds: [] },
                })
              }
            />
          )}{" "}
          {questionErrors.has(Number(question.id)) && (
            <small className="text-danger">پاسخ این سؤال الزامی است.</small>
          )}
          {!readOnly && allowClear && !question.required && (
            <Button
              size="sm"
              color="link"
              onClick={() =>
                setAnswers({
                  ...answers,
                  [question.id]: { answer: "", answerIds: [] },
                })
              }
            >
              پاک‌کردن پاسخ
            </Button>
          )}
        </FormGroup>
      ))}
    </>
  )
}

IncomingAnswerFields.propTypes = {
  questions: PropTypes.arrayOf(PropTypes.object).isRequired,
  answers: PropTypes.object.isRequired,
  setAnswers: PropTypes.func.isRequired,
  questionErrors: PropTypes.instanceOf(Set),
  allowClear: PropTypes.bool,
  readOnly: PropTypes.bool,
}
