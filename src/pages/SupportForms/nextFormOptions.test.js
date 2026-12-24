import { loadNextForms } from "./nextFormOptions"

test("load all pages of the selected school only", async () => {
  const fetchForms = jest.fn()
    .mockResolvedValueOnce({ items: [{ school_id: 2 }], pagination: { lastPage: 2 } })
    .mockResolvedValueOnce({ items: [{ school_id: 3 }] })
  const { signal } = new AbortController()
  expect(await loadNextForms(fetchForms, "3", signal)).toEqual([{ school_id: 3 }])
  expect(fetchForms).toHaveBeenLastCalledWith({ page: 2, limit: 100, schoolId: "3", signal })
})

test("discard the previous school's response and stop pagination", async () => {
  const controller = new AbortController()
  const fetchForms = jest.fn(async () => {
    controller.abort()
    return { items: [{ school_id: 1 }], pagination: { lastPage: 2 } }
  })
  expect(await loadNextForms(fetchForms, 1, controller.signal)).toEqual([])
  expect(fetchForms).toHaveBeenCalledTimes(1)
})
