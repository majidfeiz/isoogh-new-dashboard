export async function loadNextForms(fetchForms, schoolId, signal) {
  const forms = []
  if (!schoolId) return forms
  let page = 1
  while (!signal.aborted) {
    const { items, pagination } = await fetchForms({ page, limit: 100, schoolId, signal })
    if (signal.aborted) return []
    forms.push(...items.filter(item => String(item.school_id) === String(schoolId)))
    if (!items.length || !(page < pagination?.lastPage)) break
    page += 1
  }
  return forms
}
