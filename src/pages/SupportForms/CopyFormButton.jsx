import { conflictMessage } from "./CapacityConflict"
import { isStudentConflict } from "./adviserCapacityErrorUtils"
import DatePicker from "react-multi-date-picker"
import persian from "react-date-object/calendars/persian"
import persianFa from "react-date-object/locales/persian_fa"
import {
  jalaliDateObject,
  normalizeJalaliDateOnly,
} from "../../helpers/jalaliDateOnly"
import { currentMonth, dayOf, targetDates } from "./copyDates"
import PropTypes from "prop-types"
import React, { useEffect, useRef, useState } from "react"
import {
  Button,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
} from "reactstrap"
import { useNavigate } from "react-router-dom"
import Can from "../../components/Access/Can"
import {
  copySupportForm,
  getSupportFormCopyPreview,
} from "../../services/supportFormService"

function CopyCheckbox({
  checked,
  disabled,
  onChange,
  children,
  className = "",
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      className={`btn d-inline-flex align-items-center gap-2 text-start ${className}`}
      onClick={() => onChange(!checked)}
    >
      <span
        aria-hidden="true"
        className={`rounded border d-inline-flex align-items-center justify-content-center flex-shrink-0 ${checked ? "bg-primary text-white" : "border-secondary"}`}
        style={{ width: 18, height: 18 }}
      >
        {checked ? "✓" : ""}
      </span>
      <span>{children}</span>
    </button>
  )
}
CopyCheckbox.propTypes = {
  checked: PropTypes.bool.isRequired,
  disabled: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
}

const unique = (ids) => [...new Set(ids.map(Number))]
const date = (t) =>
  t == null || t === ""
    ? "تعیین نشده"
    : new Date(Number(t) * 1000).toLocaleString("fa-IR", {
        hour12: false,
        timeZone: "Asia/Tehran",
      })
const limit = (n) => (n == null ? "بدون سقف" : n)
const digits = (s) => s.replace(/[۰-۹]/g, (c) => "۰۱۲۳۴۵۶۷۸۹".indexOf(c))
export function assessMonth(m, ids) {
  const named = unique(m.namedAdviserIds),
    fresh = new Set(unique(m.newAdviserIds))
  const seats = unique(ids).filter((id) => !named.includes(id))
  const added = seats.filter((id) => fresh.has(id))
  const projected = m.usedBefore + added.length
  const removeCount =
    m.capacity == null
      ? 0
      : Math.max(
          0,
          seats.length - m.capacity,
          Math.min(added.length, projected - m.capacity),
        )
  const allowed =
    m.capacity == null ||
    projected <= m.capacity ||
    (!added.length && !removeCount)
  return { ...m, named, added, projected, removeCount, allowed }
}
function describe(error) {
  const { status, data } = error.response || {}
  if (status === 403) return "اجازه کپی این فرم را ندارید."
  if (status === 404) return "فرم یا مجموعه پیدا نشد."
  return String(data?.message || "ارتباط با سرور برقرار نشد.")
}
export default function CopyFormButton({ form, id, compact, disabled }) {
  const [open, setOpen] = useState(false)
  const schoolId = form?.school_id ?? form?.schoolId ?? form?.school?.id
  if (!form || form.form_type === "incoming" || form.formType === "incoming")
    return null
  return (
    <Can permission="support-forms.create">
      <Button
        color="info"
        size={compact ? "sm" : undefined}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {compact ? "کپی" : "کپی فرم"}
      </Button>
      {open && (
        <CopyModal
          key={id + "-" + schoolId}
          id={id}
          schoolId={Number(schoolId)}
          title={form.title}
          sourceStart={form.start_at ?? form.startAt}
          sourceEnd={form.end_at ?? form.endAt}
          close={() => setOpen(false)}
        />
      )}
    </Can>
  )
}
function CopyModal({ id, schoolId, title, close, sourceStart, sourceEnd }) {
  const navigate = useNavigate()
  const [preview, setPreview] = useState(null),
    [ids, setIds] = useState(null)
  const [query, search] = useState(""),
    [only, setOnly] = useState(false)
  const [empty, setEmpty] = useState(false),
    [confirmed, confirm] = useState(false)
  const [revision, reload] = useState(0),
    [failure, setFailure] = useState(""),
    [message, setMessage] = useState("")
  const [student, setStudent] = useState(null)
  const [busy, setBusy] = useState(false),
    lock = useRef(false)
  const prior = useRef([])
  const legacy = !schoolId
  const [full, setFull] = useState(legacy)
  const [source, setSource] = useState({ start: sourceStart, end: sourceEnd })
  const [today] = useState(() => currentMonth())
  const [range, setRange] = useState(null)
  const dates = React.useMemo(() => targetDates(range), [range])
  const touched = useRef(false)
  const activeRequest = useRef(null)
  function chooseRange(next) {
    activeRequest.current?.abort()
    touched.current = true
    setRange(next)
    setFailure("")
    setStudent(null)
    setMessage("")
    confirm(false)
    setPreview(null)
    reload((v) => v + 1)
  }
  const fields = range || { start: dayOf(source.start), end: dayOf(source.end) }
  useEffect(() => {
    if (legacy || !dates) return
    const controller = new AbortController()
    activeRequest.current = controller
    getSupportFormCopyPreview(id, schoolId, controller.signal, dates)
      .then((p) => {
        if (controller.signal.aborted) return
        if (
          Number(p.sourceFormId) !== Number(id) ||
          Number(p.schoolId) !== schoolId ||
          !Array.isArray(p.months) ||
          !Array.isArray(p.advisers)
        )
          throw new Error()
        const original = { start: p.sourceStartAt, end: p.sourceEndAt }
        setSource(original)
        if (
          !touched.current &&
          dayOf(original.start ?? original.end).slice(0, 7) === today.previous
        ) {
          touched.current = true
          setRange(today.range)
          return
        }
        touched.current = true
        if (
          Number(p.startAt ?? 0) !==
            Number(dates.targetStartAt ?? original.start ?? 0) ||
          Number(p.endAt ?? 0) !==
            Number(dates.targetEndAt ?? original.end ?? 0)
        )
          throw new Error()
        const valid = unique(
          p.advisers
            .filter((a) => a.selectable === true)
            .map((a) => a.adviserId),
        )
        const removed = prior.current.filter((a) => !valid.includes(a.id))
        if (removed.length)
          setMessage(
            (msg) =>
              <> {msg}{" انتخاب‌های نامعتبر — " +
              removed.map((a) => a.label + " (" + a.id + ")").join("، ")}</>,
          )
        setIds((old) =>
          old === null ? valid : old.filter((i) => valid.includes(i)),
        )
        prior.current = []
        setPreview(p)
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setFailure(e.response ? describe(e) : "دریافت پیش‌نمایش ممکن نشد.")
      })
    return () => controller.abort()
  }, [id, schoolId, legacy, revision, dates, today])
  const rows = (preview?.advisers || []).map((a) => ({
    ...a,
    id: Number(a.adviserId),
    label: a.name?.trim() || "مشاور شماره " + a.adviserId,
  }))
  const name = (i) =>
    rows.find((a) => a.id === Number(i))?.label || "مشاور شماره " + i
  const selected = empty
    ? []
    : full
      ? unique(rows.filter((a) => a.selectable).map((a) => a.id))
      : ids || []
  const visible = rows.filter(
    (a) =>
      (!only || selected.includes(a.id)) &&
      digits(a.label + " " + a.id).includes(digits(query.trim())),
  )
  const initial =
    !empty &&
    rows.filter((a) => a.selectable).every((a) => selected.includes(a.id))
  const months = (preview?.months || []).map((m) => {
    const result = assessMonth(m, selected)
    if (initial) {
      result.allowed = m.canCopySelection ?? result.allowed
      result.removeCount = m.removeCount ?? result.removeCount
    }
    return result
  })
  const blocked = months.find((m) => !m.allowed)
  const studentError = student?.adviserId != null && (full || selected.includes(Number(student.adviserId)))
  const reason = !dates
    ? "هر دو تاریخ را انتخاب کنید. پایان باید بعد از شروع باشد."
    : !legacy && !preview
      ? "پیش‌نمایش منطبق با بازه لازم است."
      : full || empty
        ? !confirmed ? "نوع کپی را تأیید کنید." : ""
        : !selected.length ? "حداقل یک مشاور انتخاب کنید." : ""
  const exceedsPreview = !legacy && !empty && blocked
  function change(next) {
    setStudent(null)
    setIds(next)
    setMessage("")
  }
  async function submit() {
    if (lock.current || reason || (!legacy && !preview)) return
    lock.current = true
    setBusy(true)
    setMessage("")
    try {
      const result = await copySupportForm(
        id,
        legacy
          ? {}
          : { schoolId, ...dates, ...(full ? {} : { adviserIds: selected }) },
      )
      const newId = result?.data?.id ?? result?.id
      if (newId) {
        close()
        navigate("/support-forms/" + newId + "/edit")
      } else
        setMessage(
          "شناسه نسخه جدید دریافت نشد. پیش از تلاش مجدد فهرست را بررسی کنید.",
        )
    } catch (e) {
      const payload = e.response?.data
      const d = payload?.code || payload?.message ? payload : payload?.data || {}
      const conflict = conflictMessage(e, schoolId)
      if (isStudentConflict(d.code)) {
        setStudent(d)
        setMessage(conflict || describe(e))
      } else if (["MONTHLY_ADVISER_LIMIT", "COPY_SELECTION_CHANGED"].includes(d.code)) {
        setMessage(d.code === "COPY_SELECTION_CHANGED" && !d.message
          ? "فرم یا عضویت تغییر کرده است. انتخاب‌ها را دوباره بررسی و تأیید کنید."
          : conflict || describe(e))
        prior.current = rows.filter((a) => selected.includes(a.id))
        setPreview(null)
        confirm(false)
        reload((v) => v + 1)
      } else
        setMessage(
          e.response
            ? conflict || describe(e)
            : "نتیجه ثبت مشخص نیست. پیش از تلاش مجدد فهرست را بررسی کنید.",
        )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const toggle = () => {
    if (!lock.current) close()
  }
  return (
    <Modal isOpen size="lg" scrollable toggle={toggle} dir="rtl">
      <ModalHeader toggle={busy ? undefined : toggle}>
        کپی فرم تماس — {preview?.title || title}
      </ModalHeader>
      <ModalBody>
        <fieldset disabled={busy}>
          <p>
            بازه مبدأ (فقط خواندنی) — {date(source.start)} تا {date(source.end)}
          </p>
          {!legacy && (
            <>
              <div className="row g-2 mb-2">
                {["start", "end"].map((key) => {
                  const label = key === "start" ? "شروع مقصد" : "پایان مقصد"
                  return (
                    <div key={key} className="col-sm-6">
                      <label htmlFor={"copy-" + key}>{label}</label>
                      <div className="d-flex gap-1">
                        <DatePicker
                          id={"copy-" + key}
                          calendar={persian}
                          locale={persianFa}
                          format="YYYY/MM/DD"
                          editable={false}
                          inputClass="form-control"
                          containerStyle={{ width: "100%" }}
                          disabled={busy}
                          placeholder={label}
                          value={jalaliDateObject(fields[key])}
                          onChange={(value) =>
                            chooseRange({
                              ...fields,
                              [key]: normalizeJalaliDateOnly(value),
                            })
                          }
                        />
                        <Button
                          size="sm"
                          outline
                          aria-label={"پاک کردن " + label}
                          onClick={() => chooseRange({ ...fields, [key]: "" })}
                        >
                          ×
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="d-flex flex-wrap gap-2 mb-3">
                <Button
                  size="sm"
                  color="primary"
                  outline={!!range}
                  onClick={() => chooseRange(null)}
                >
                  حفظ بازه مبدأ
                </Button>
                <Button
                  size="sm"
                  color="primary"
                  outline={
                    range?.start !== today.range.start ||
                    range?.end !== today.range.end
                  }
                  onClick={() => chooseRange(today.range)}
                >
                  ماه جاری شمسی تهران
                </Button>
              </div>
            </>
          )}
          {legacy ? (
            <p>
              این فرم مجموعه ندارد و فقط با بازه مبدأ کپی می‌شود. کپی کامل شامل
              همه ارتباط‌های فعال و غیرفعال است.
            </p>
          ) : !dates ? null : failure ? (
            <div role="alert">
              {failure}{" "}
              <Button
                onClick={() => {
                  setFailure("")
                  reload((v) => v + 1)
                }}
              >
                تلاش مجدد
              </Button>
            </div>
          ) : !preview ? (
            "در حال دریافت پیش‌نمایش…"
          ) : (
            <>
              <p>
                کل مشاوران {preview.sourceTotalCount} · فعال روی فرم{" "}
                {preview.formActiveCount} · فعال در فرم و مجموعه{" "}
                {preview.sourceActiveCount} · غیرقابل انتخاب{" "}
                {preview.inactiveCount}
              </p>
              <p className="text-muted">
                برای برنامه‌ریزی در ماه‌های آینده‌ای که هنوز فاکتور ندارند، سامانه ظرفیت قرارداد فعال را
                لحاظ می‌کند. این قاعده فاکتور حذف‌شده را دوباره فعال نمی‌کند.
              </p>
              {months.map((m) => (
                <div
                  key={m.period}
                  className={
                    "p-2 mb-2 rounded " +
                    (m.allowed ? "bg-light" : "alert-warning")
                  }
                >
                  <strong>{m.period}</strong>
                  {m.paidCapacity != null && <> · ظرفیت پرداختی {m.paidCapacity}</>}
                  {" "}· ظرفیت مؤثر {limit(m.capacity)}
                  {m.hasGrace != null && <> · مهلت دستی {m.hasGrace ? "دارد" : "ندارد"}</>}
                  <div>
                    مصرف همین ماه پیش از کپی {m.usedBefore} · جدید{" "}
                    {m.added.length} · پس از کپی {m.projected} · حداقل تیک لازم
                    برای برداشتن {m.removeCount}
                  </div>
                  {m.capacity != null && m.usedBefore > m.capacity && (
                    <div>
                      مصرف از قبل بیش از سقف است. کپی انتخابی مشاوران فرم‌های
                      قبلی را حذف نمی‌کند و ظرفیت ماه را آزاد نمی‌کند.
                    </div>
                  )}
                  {!!m.named.length && (
                    <div>
                      اشتراک مستقل در این ماه — {m.named.map(name).join("، ")}.
                      برداشتن تیک این افراد مصرف قرارداد را کم نمی‌کند.
                    </div>
                  )}
                  {!m.allowed && !!m.added.length && (
                    <div>
                      برای کاهش مصرف جدید از این افراد تیک بردارید —{" "}
                      {m.added.map(name).join("، ")}
                    </div>
                  )}
                </div>
              ))}
              <p>
                سؤال‌ها و گزینه‌ها همراه با ارتباط‌های مشاوران انتخابی و
                دانش‌آموزان همان افراد کپی می‌شوند. تغییرات فقط روی نسخه جدید
                اعمال می‌شود.
              </p>
              <CopyCheckbox
                checked={empty}
                onChange={() => {
                  setFull(false)
                  setEmpty(!empty)
                  confirm(false)
                  setMessage("")
                }}
              >
                فقط ساختار فرم، بدون مشاور و دانش‌آموز
              </CopyCheckbox>
              <CopyCheckbox
                checked={full}
                onChange={(value) => {
                  setFull(value)
                  setEmpty(false)
                  confirm(false)
                  setMessage("")
                }}
              >
                کپی کامل با همه ارتباط‌های فعال و غیرفعال
              </CopyCheckbox>
              {!full && !empty && (
                <>
                  <Input
                    className="my-2"
                    placeholder="جست‌وجوی نام یا شناسه"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <div className="d-flex gap-2 align-items-center flex-wrap mb-2">
                    <CopyCheckbox checked={only} onChange={setOnly}>
                      فقط انتخاب‌شده‌ها
                    </CopyCheckbox>
                    <Button
                      size="sm"
                      onClick={() =>
                        change(
                          unique([
                            ...selected,
                            ...visible
                              .filter((a) => a.selectable)
                              .map((a) => a.id),
                          ]),
                        )
                      }
                    >
                      انتخاب همه موارد نمایش‌داده‌شده
                    </Button>
                    <Button
                      size="sm"
                      outline
                      onClick={() =>
                        change(
                          selected.filter(
                            (i) => !visible.some((a) => a.id === i),
                          ),
                        )
                      }
                    >
                      لغو انتخاب موارد نمایش‌داده‌شده
                    </Button>
                  </div>
                  {!visible.length && "مشاوری یافت نشد."}
                  {visible.map((a) => (
                    <CopyCheckbox
                      key={a.id}
                      className="w-100 border-bottom py-2"
                      disabled={!a.selectable}
                      checked={selected.includes(a.id)}
                      onChange={(next) =>
                        change(
                          next
                            ? [...selected, a.id]
                            : selected.filter((i) => i !== a.id),
                        )
                      }
                    >
                      {a.label} ({a.id})
                      {!a.selectable && (
                        <span className="text-muted">
                          {" "}
                          —{" "}
                          {[
                            !a.schoolLinked
                              ? "فاقد عضویت در مجموعه"
                              : !a.schoolActive && "غیرفعال در مجموعه",
                            !a.formActive && "غیرفعال در فرم",
                          ]
                            .filter(Boolean)
                            .join("، ") || "غیرقابل انتخاب"}
                        </span>
                      )}
                      {months
                        .filter((m) => m.added.includes(a.id))
                        .map((m) => (
                          <span className="text-danger" key={m.period}>
                            {" "}
                            مصرف جدید {m.period}
                          </span>
                        ))}
                    </CopyCheckbox>
                  ))}
                </>
              )}
            </>
          )}
          {(full || empty) && (
            <CopyCheckbox
              className="w-100 mt-2"
              checked={confirmed}
              onChange={confirm}
            >
              {full
                ? "کپی کامل را تأیید می‌کنم"
                : "کپی بدون مشاور و دانش‌آموز را تأیید می‌کنم"}
            </CopyCheckbox>
          )}
        </fieldset>
      </ModalBody>
      <ModalFooter>
        <div className="w-100" aria-live="polite">
          {(preview || legacy) && (
            <div>
              تأیید بازه مقصد به وقت تهران —{" "}
              {date(preview ? preview.startAt : source.start)} تا{" "}
              {date(preview ? preview.endAt : source.end)}{" "}
            </div>
          )}
          {preview && !full && <strong>انتخاب‌شده {selected.length}</strong>}
          {message && <div role="alert">{message}</div>}
          {!message && reason && <div className="text-danger">{reason}</div>}
          {studentError && !legacy && (
            <Button
              disabled={busy}
              size="sm"
              onClick={() => {
                setFull(false)
                confirm(false)
                change(selected.filter((i) => i !== Number(student.adviserId)))
              }}
            >
              حذف {name(student.adviserId)} از انتخاب
            </Button>
          )}
        </div>
        {exceedsPreview && !reason && <Button color="warning" disabled={busy} onClick={submit}>
          بررسی و ثبت درخواست با وجود مازاد
        </Button>}
        <Button disabled={busy} onClick={toggle}>
          انصراف
        </Button>
        <Button
          color="primary"
          disabled={busy || !!reason || Boolean(exceedsPreview) || (!legacy && !preview)}
          onClick={submit}
        >
          {busy
            ? "در حال ثبت…"
            : full
              ? "کپی کامل"
              : empty
                ? "کپی ساختار"
                : "ثبت انتخاب"}
        </Button>
      </ModalFooter>
    </Modal>
  )
}

const formIdType = PropTypes.oneOfType([PropTypes.number, PropTypes.string])
CopyFormButton.propTypes = {
  id: formIdType.isRequired,
  compact: PropTypes.bool,
  disabled: PropTypes.bool,
  form: PropTypes.shape({
    start_at: formIdType,
    end_at: formIdType,
    startAt: formIdType,
    endAt: formIdType,
    school_id: formIdType,
    schoolId: formIdType,
    school: PropTypes.shape({ id: formIdType }),
    form_type: PropTypes.string,
    formType: PropTypes.string,
    title: PropTypes.string,
  }),
}
CopyModal.propTypes = {
  sourceStart: formIdType,
  sourceEnd: formIdType,
  id: formIdType.isRequired,
  schoolId: PropTypes.number,
  title: PropTypes.string,
  close: PropTypes.func.isRequired,
}
