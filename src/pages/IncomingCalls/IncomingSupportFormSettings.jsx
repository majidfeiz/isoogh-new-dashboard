import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import Select from "react-select"
import { Alert, Badge, Button, Card, CardBody, Col, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row, Table } from "reactstrap"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import AccessibleSwitch from "../../components/Common/AccessibleSwitch.jsx"
import Paginations from "../../components/Common/Paginations.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import {
  archiveIncomingForm, deleteIncomingForm, getIncomingFormDetails, getIncomingSupportForms,
  incomingCallErrorMessage, saveIncomingSupportForm, setDefaultIncomingSupportForm, updateIncomingForm,
} from "../../services/incomingCallService.jsx"
import { SchoolPicker, RequestState, formatDateTime } from "./IncomingCallsCommon.jsx"

const types = ["تشریحی", "چند گزینه‌ای", "فهرست کشویی", null, "تاریخ و ساعت تماس بعدی"]
  .map((label, value) => ({ label, value })).filter(item => item.label)
const emptyQuestion = () => ({ question: "", title: "", type: 0, required: true, multi_choice: false, rtl: true, options: [] })
const choices = type => [1, 2].includes(type)
const actions = { create: "ساخت فرم جدید", edit: "ویرایش فرم", remove: "حذف فرم", archive: "آرشیو فرم", makeDefault: "تعیین فرم پیش‌فرض" }
const messages = { create: "فرم جدید ساخته و پیش‌فرض شد.", edit: "تغییرات ذخیره شد.", remove: "فرم حذف شد.", archive: "فرم آرشیو شد.", makeDefault: "فرم پیش‌فرض تغییر کرد." }

function questionData(q) {
  return {
    ...(q.id ? { id: q.id } : {}),
    question: q.question.trim(), title: q.title.trim(), type: q.type,
    required: Boolean(q.required), rtl: Boolean(q.rtl), multi_choice: choices(q.type) && Boolean(q.multi_choice),
    options: choices(q.type) ? q.options.filter(o => o.answer.trim()).map(o => ({
      ...(o.id ? { id: o.id } : {}), answer: o.answer.trim(),
    })) : [],
  }
}

export default function IncomingSupportFormSettings() {
  const { selectedSchoolId } = useAuth()
  const [schoolId, setSchoolId] = useState(String(selectedSchoolId || ""))
  const ready = Number.isSafeInteger(+schoolId) && +schoolId > 0
  return <div className="page-content" dir="rtl"><div className="container-fluid">
    <Breadcrumbs title="تماس‌های ورودی" breadcrumbItem="فرم تماس پشتیبان" />
    <Card><CardBody>
      <Row className="align-items-end g-3 mb-4">
        <Col md={8}><h4>فرم‌های تماس ورودی</h4>
          <div className="text-muted">پشتیبان هنگام تماس، فرم پیش‌فرض مجموعه را می‌بیند و می‌تواند فرم دیگری انتخاب کند.</div>
        </Col>
        <Col md={4}><SchoolPicker value={schoolId} onChange={setSchoolId} /></Col>
      </Row>
      {ready ? <FormList schoolId={Number(schoolId)} key={schoolId} /> :
        <Alert color="info">برای مدیریت فرم‌ها یک مجموعه انتخاب کنید.</Alert>}
    </CardBody></Card>
  </div></div>
}

function FormList({ schoolId }) {
  const [search, setSearch] = useState("")
  const [archived, setArchived] = useState(false)
  const [supportsArchive, setSupportsArchive] = useState(false)
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [list, setList] = useState(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [dialog, setDialog] = useState(null)
  const reload = () => setRevision(n => n + 1)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setList(null)
    setError("")
    const timer = setTimeout(async () => {
      try {
        const data = await getIncomingSupportForms({ schoolId, search, archived, page, limit: 20, signal })
        if (signal.aborted) return
        if (page > 1 && !data.items.length) { setPage(page - 1); return }
        const items = data.items.filter(item => item.formType !== "outgoing" && item.form_type !== "outgoing" &&
          item.type !== "outgoing" && Number(item.schoolId ?? item.school_id ?? schoolId) === schoolId)
        if (items.some(item => typeof item.hasIncomingCalls === "boolean") || data.pagination?.supportsArchive) setSupportsArchive(true)
        setList({ ...data, items })
      } catch (e) { if (!signal.aborted) setError(incomingCallErrorMessage(e)) }
    }, search ? 300 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [schoolId, search, page, archived, revision])

  const open = (action, row) => { setNotice(""); setDialog({ action, row }) }
  const done = () => {
    setNotice(messages[dialog.action])
    if (dialog.action === "create") { setSearch(""); setPage(1); setArchived(false) }
    setDialog(null)
    reload()
  }
  return <>
    <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
      <Input type="search" className="flex-grow-1 w-auto" aria-label="جست‌وجوی فرم" placeholder="جست‌وجوی عنوان یا شناسه فرم"
        value={search} maxLength={255} onChange={e => { setPage(1); setSearch(e.target.value) }} />
      {supportsArchive && <div className="btn-group">
        {[false, true].map(flag => <Button key={String(flag)} color="primary" outline={archived !== flag}
          aria-pressed={archived === flag} onClick={() => { setPage(1); setArchived(flag) }}>{flag ? "آرشیو" : "فعال"}</Button>)}
      </div>}
      <Button color="primary" onClick={() => open("create")}><i className="bx bx-plus ms-1" />ساخت فرم جدید</Button>
    </div>
    {notice && <Alert color="success" toggle={() => setNotice("")}>{notice}</Alert>}
    <RequestState loading={!list && !error} error={error} onRetry={reload} empty={list?.items.length === 0}
      emptyText={search ? "فرمی با این عنوان یا شناسه پیدا نشد." : archived ? "آرشیو خالی است." : "هنوز فرم فعالی ندارید."} />
    {!!list?.items.length && <>
      <div className="table-responsive"><Table hover className="align-middle">
        <thead className="table-light"><tr><th>شناسه</th><th>عنوان فرم</th><th>وضعیت</th><th>آخرین تغییر</th><th>عملیات</th></tr></thead>
        <tbody>{list.items.map(row => {
          const used = row.hasIncomingCalls === true
          const unused = row.hasIncomingCalls === false
          const inactive = archived || row.archivedAt || row.archived_at
          return <tr key={row.id}>
            <td>{row.id}</td><td className="text-break fw-semibold">{row.title}</td>
            <td><Badge color={inactive ? "secondary" : row.isDefault ? "success" : "info"}>
              {inactive ? "آرشیوشده" : row.isDefault ? "پیش‌فرض" : "فعال"}</Badge>
            {used && <small className="d-block text-muted mt-1">دارای سابقه تماس</small>}</td>
            <td className="text-nowrap">{formatDateTime(row.updatedAt ?? row.updated_at ?? row.created_at, "Asia/Tehran")}</td>
            <td>{inactive ? "—" : <div className="d-flex flex-wrap gap-2">
              {!row.isDefault && <Button outline size="sm" color="primary" onClick={() => open("makeDefault", row)}>انتخاب به‌عنوان پیش‌فرض</Button>}
              {unused && row.canEdit === true && <Button size="sm" outline color="secondary" onClick={() => open("edit", row)}>ویرایش</Button>}
              {!row.isDefault && unused && row.canDelete === true && <Button size="sm" outline color="danger" onClick={() => open("remove", row)}>حذف</Button>}
              {!row.isDefault && used && row.canArchive === true && <Button size="sm" outline color="warning" onClick={() => open("archive", row)}>آرشیو فرم</Button>}
              {row.isDefault && (used || unused) && <small className="text-muted">برای حذف یا آرشیو، ابتدا پیش‌فرض دیگری انتخاب کنید.</small>}
            </div>}</td>
          </tr>
        })}</tbody>
      </Table></div>
      {list.pagination?.total > 20 && <Paginations data={list.items} totalRecords={list.pagination.total} perPageData={20} currentPage={page} setCurrentPage={setPage} />}
    </>}
    {dialog && <FormDialog {...dialog} schoolId={schoolId} close={() => setDialog(null)} done={done} reload={reload} />}
  </>
}
FormList.propTypes = { schoolId: PropTypes.number.isRequired }

function FormDialog({ action, row, schoolId, done, close, reload }) {
  const editing = action === "edit"
  const creating = action === "create"
  const [form, setForm] = useState(creating ? { title: "", questions: [emptyQuestion()] } : null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!editing) return
    const controller = new AbortController()
    setError("")
    getIncomingFormDetails(row.id, schoolId, controller.signal).then(data => {
      if (controller.signal.aborted) return
      if (+data.id !== +row.id || +data.schoolId !== schoolId || data.hasIncomingCalls !== false ||
        data.canEdit !== true || !data.questions?.length) throw new Error("این فرم قابل ویرایش نیست.")
      setForm({ title: data.title, questions: data.questions.map(q => ({
        ...q, title: q.title ?? "", type: Number(q.type), options: q.options || [],
      })) })
    }).catch(e => { if (!controller.signal.aborted) setError(incomingCallErrorMessage(e)) })
    return () => controller.abort()
  }, [editing, row, schoolId, retry])

  const updateQuestion = (index, values) => setForm(current => ({
    ...current, questions: current.questions.map((q, i) => i === index ? { ...q, ...values } : q),
  }))
  const submit = async () => {
    if (saving || conflict || (editing && !form)) return
    let body
    if (form) {
      body = { schoolId, title: form.title.trim(), questions: form.questions.map(questionData) }
      if (!body.title || body.questions.some(q => !q.question)) return setError("عنوان فرم و متن همه سؤال‌ها الزامی است.")
      const missing = body.questions.findIndex(q => choices(q.type) && !q.options.length)
      if (missing >= 0) return setError(`برای سؤال ${missing + 1} حداقل یک گزینه وارد کنید.`)
    }
    setSaving(true)
    setError("")
    try {
      if (creating) await saveIncomingSupportForm(body)
      else if (editing) await updateIncomingForm(row.id, body)
      else if (action === "makeDefault") await setDefaultIncomingSupportForm(schoolId, row.id)
      else if (action === "archive") await archiveIncomingForm(row.id, schoolId)
      else if (action === "remove") await deleteIncomingForm(row.id, schoolId)
      done()
    } catch (e) {
      setError(incomingCallErrorMessage(e))
      if ([404, 409].includes(e.response?.status)) { setConflict(true); reload() }
    } finally { setSaving(false) }
  }
  return <Modal isOpen size={creating || editing ? "xl" : "md"} scrollable centered dir="rtl"
    backdrop="static" toggle={saving ? undefined : close}>
    <ModalHeader toggle={saving ? undefined : close}>{actions[action]}</ModalHeader>
    <ModalBody>
      {editing && !form && <RequestState loading={!error} error={error} onRetry={() => setRetry(n => n + 1)} />}
      {form && <fieldset disabled={saving || conflict}>
        <Label for="incoming-support-form-title">عنوان فرم</Label>
        <Input id="incoming-support-form-title" maxLength={255} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} />
        {creating && <div className="form-text">با ساخت این فرم، پیش‌فرض مجموعه تغییر می‌کند.</div>}
        {form.questions.map((question, index) => <Card className="border mt-3" key={index}>
          <CardBody><div className="d-flex justify-content-between mb-3"><h5>سؤال {index + 1}</h5>
          <Button color="danger" size="sm" disabled={form.questions.length === 1} onClick={() => setForm({ ...form, questions: form.questions.filter((_, itemIndex) => itemIndex !== index) })}>حذف سؤال</Button></div>
          <Row className="g-3">
          <Col md={8}>
          <Label>متن سؤال</Label><Input aria-label="متن سؤال" value={question.question} onChange={(event) => updateQuestion(index, { question: event.target.value })}/></Col>
          <Col md={4}>
          <Label>عنوان کوتاه</Label><Input aria-label="عنوان کوتاه" value={question.title} onChange={(event) => updateQuestion(index, { title: event.target.value })}/></Col>
          <Col md={4}>
          <Label>نوع پاسخ</Label><Select aria-label="نوع پاسخ" isRtl isSearchable options={types} value={types.find((option) => option.value === question.type)} onChange={(option) => updateQuestion(index, { type: option.value, multi_choice: choices(option.value) && question.multi_choice, options: [1, 2].includes(option.value) ? (question.options.length ? question.options : [{ answer: "" }]) : [] })}/></Col>
          <Col md={8} className="d-flex flex-wrap gap-3 align-items-end">
          <AccessibleSwitch checked={question.required} onChange={(checked) => updateQuestion(index, { required: checked })} label="پاسخ اجباری"/>
          <AccessibleSwitch checked={question.rtl} onChange={(checked) => updateQuestion(index, { rtl: checked })} label="راست‌به‌چپ"/>
          {choices(question.type) &&
          <AccessibleSwitch checked={question.multi_choice} onChange={(checked) => updateQuestion(index, { multi_choice: checked })} label="چند انتخابی"/>}</Col>{[1, 2].includes(question.type) &&
          <Col xs={12}>
          <Label>گزینه‌ها <span className="text-danger">*</span></Label>
          {question.options.map((option, optionIndex) => <div className="d-flex gap-2 mb-2" key={optionIndex}><Input placeholder={`گزینه ${optionIndex + 1}`} value={option.answer} onChange={(event) => updateQuestion(index, { options: question.options.map((item, itemIndex) => itemIndex === optionIndex ? { ...item, answer: event.target.value } : item) })}/>
          <Button color="danger" outline onClick={() => updateQuestion(index, { options: question.options.filter((_, itemIndex) => itemIndex !== optionIndex) })}>حذف</Button></div>)}
          <Button outline onClick={() => updateQuestion(index, { options: [...question.options, { answer: "" }] })}>افزودن گزینه</Button><div className="form-text">برای سؤال گزینه‌ای، وارد کردن حداقل یک گزینه الزامی است.</div></Col>}
          </Row>
          </CardBody></Card>)}
        <Button outline color="primary" onClick={() => setForm({ ...form, questions: [...form.questions, emptyQuestion()] })}>افزودن سؤال</Button>
      </fieldset>}
      {!editing && !creating && <>
        <strong className="text-break">{row.title} (شناسه {row.id})</strong>
        <p className="mt-2">
          {action === "remove" && "این فرم برای همیشه حذف می‌شود. از حذف آن مطمئن هستید؟"}
          {action === "archive" && "فرم برای تماس‌های جدید قابل انتخاب نخواهد بود. سوابق و پاسخ‌های قبلی حفظ می‌شوند."}
          {action === "makeDefault" && "این فرم جایگزین فرم پیش‌فرض تماس‌های ورودی این مجموعه شود؟"}
        </p>
      </>}
    </ModalBody>
    <ModalFooter>
      {error && (!editing || form) && <Alert color="danger" className="w-100 mb-1">{error}</Alert>}
      <Button outline disabled={saving} onClick={close}>انصراف</Button>
      <Button color={action === "remove" ? "danger" : "primary"} disabled={saving || conflict || (editing && !form)} onClick={submit}>
        {saving ? "در حال ثبت…" : creating ? "ساخت و انتخاب به‌عنوان پیش‌فرض" : editing ? "ذخیره تغییرات" : "تأیید"}
      </Button>
    </ModalFooter>
  </Modal>
}
FormDialog.propTypes = {
  action: PropTypes.oneOf(Object.keys(actions)).isRequired,
  row: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), title: PropTypes.string }),
  schoolId: PropTypes.number.isRequired, done: PropTypes.func.isRequired, close: PropTypes.func.isRequired, reload: PropTypes.func.isRequired,
}
