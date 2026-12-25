import { apiGet } from "../helpers/httpClient.jsx"
import { exportStudentContactRecords, getStudentContactCallAnswers } from "./studentContactRecordService.jsx"

jest.mock("../helpers/httpClient.jsx", () => ({
  apiGet: jest.fn(),
}))

beforeEach(() => {
  apiGet.mockReset()
})

test("loads one call answer sheet from the dedicated endpoint and unwraps the envelope", async () => {
  const controller = new AbortController()
  apiGet.mockResolvedValue({
    data: {
      data: {
        call: { callId: 500, formTitle: "پیگیری هفتگی" },
        answers: [{ questionId: 41, answer: ["مناسب"] }],
      },
    },
  })

  const result = await getStudentContactCallAnswers(125, 500, controller.signal)

  expect(apiGet).toHaveBeenCalledWith(
    "http://127.0.0.1:8040/reports/student-contact-records/125/calls/500/answers",
    { signal: controller.signal, timeout: 30000 }
  )
  expect(result.answers).toEqual([{ questionId: 41, answer: ["مناسب"] }])
})

test("contact export keeps the selected school and cancellation signal without pagination", async () => {
  const { signal } = new AbortController()
  apiGet.mockResolvedValue({ data: "file" })
  await exportStudentContactRecords({ schoolId: "33", page: 4, limit: 10 }, signal)
  const options = apiGet.mock.calls[0][1]
  expect(options.signal).toBe(signal)
  expect(options.params.toString()).toBe("schoolId=33")
})
