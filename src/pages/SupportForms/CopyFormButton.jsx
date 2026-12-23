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
    : new Date(Number(t) * 1000).toLocaleDateString("fa-IR", {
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
    m.capacity == null ? 0 : Math.max(0, seats.length - m.capacity)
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
          close={() => setOpen(false)}
        />
      )}
    </Can>
  )
}
function CopyModal({ id, schoolId, title, close }) {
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
  useEffect(() => {
    if (legacy) return
    const controller = new AbortController()
    getSupportFormCopyPreview(id, schoolId, controller.signal)
      .then((p) => {
        if (controller.signal.aborted) return
        if (
          Number(p.sourceFormId) !== Number(id) ||
          Number(p.schoolId) !== schoolId ||
          !Array.isArray(p.months) ||
          !Array.isArray(p.advisers)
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
              msg +
              " انتخاب‌های نامعتبر — " +
              removed.map((a) => a.label + " (" + a.id + ")").join("، "),
          )
        setIds((old) =>
          old === null ? valid : old.filter((i) => valid.includes(i)),
        )
        setPreview(p)
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setFailure(e.response ? describe(e) : "دریافت پیش‌نمایش ممکن نشد.")
      })
    return () => controller.abort()
  }, [id, schoolId, legacy, revision])
  const rows = (preview?.advisers || []).map((a) => ({
    ...a,
    id: Number(a.adviserId),
    label: a.name?.trim() || "مشاور شماره " + a.adviserId,
  }))
  const name = (i) =>
    rows.find((a) => a.id === Number(i))?.label || "مشاور شماره " + i
  const selected = empty ? [] : ids || []
  const visible = rows.filter(
    (a) =>
      (!only || selected.includes(a.id)) &&
      digits(a.label + " " + a.id).includes(digits(query.trim())),
  )
  const months = (preview?.months || []).map((m) => assessMonth(m, selected))
  const blocked = months.find((m) => !m.allowed)
  const studentError =
    student && selected.includes(Number(student.adviserId))
      ? `${name(student.adviserId)} در ${student.period} دارای ${student.activeCount} دانش‌آموز یکتا با ظرفیت ${student.capacity} است. تیک این مشاور را بردارید.`
      : ""
  const reason =
    legacy || empty
      ? !confirmed
        ? "نوع کپی را تأیید کنید."
        : ""
      : !preview
        ? "پیش‌نمایش لازم است."
        : !selected.length
          ? "حداقل یک مشاور انتخاب کنید."
          : studentError ||
            (blocked
              ? "انتخاب ماه " + blocked.period + " از ظرفیت بیشتر است."
              : "")
  function change(next) {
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
        legacy ? {} : { schoolId, adviserIds: selected },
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
      const d = payload?.code ? payload : payload?.data || {}
      if (d.code === "MONTHLY_STUDENT_LIMIT") {
        setStudent(d)
        search("")
        setOnly(false)
      } else if (
        ["MONTHLY_ADVISER_LIMIT", "COPY_SELECTION_CHANGED"].includes(d.code)
      ) {
        setMessage(
          d.code === "COPY_SELECTION_CHANGED"
            ? "فرم یا عضویت تغییر کرده است. انتخاب‌ها را دوباره بررسی و تأیید کنید."
            : `ماه ${d.period}، مصرف ${d.requested}، ظرفیت ${d.capacity}، کسری کل ${d.additionalAdvisers}، تعداد لازم برای برداشتن تیک در درخواست قبلی ${d.selection?.removeCount ?? "نامشخص"}. انتخاب جدید را بررسی کنید.`,
        )
        prior.current = rows.filter((a) => selected.includes(a.id))
        setPreview(null)
        confirm(false)
        reload((v) => v + 1)
      } else
        setMessage(
          e.response
            ? describe(e)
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
          {legacy ? (
            <p>
              این فرم مجموعه ندارد. کپی کامل شامل همه ارتباط‌های فعال و غیرفعال
              است.
            </p>
          ) : failure ? (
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
                تاریخ نسخه جدید از فرم مبدأ است. شروع {date(preview.startAt)}،
                پایان {date(preview.endAt)}
              </p>
              <p>
                کل مشاوران {preview.sourceTotalCount} · فعال روی فرم{" "}
                {preview.formActiveCount} · فعال در فرم و مجموعه{" "}
                {preview.sourceActiveCount} · غیرقابل انتخاب{" "}
                {preview.inactiveCount}
              </p>
              {months.map((m) => (
                <div
                  key={m.period}
                  className={
                    "p-2 mb-2 rounded " +
                    (m.allowed ? "bg-light" : "alert-warning")
                  }
                >
                  <strong>{m.period}</strong> · ظرفیت پرداختی{" "}
                  {limit(m.paidCapacity)} · ظرفیت مؤثر {limit(m.capacity)} ·
                  مهلت دستی {m.hasGrace ? "دارد" : "ندارد"}
                  <div>
                    مصرف همین ماه پیش از کپی {m.usedBefore} · پس از کپی{" "}
                    {m.projected} · حداقل تیک لازم برای برداشتن {m.removeCount}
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
                  setEmpty(!empty)
                  confirm(false)
                  setMessage("")
                }}
              >
                فقط ساختار فرم، بدون مشاور و دانش‌آموز
              </CopyCheckbox>
              {!empty && (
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
                        .filter((m) => !m.allowed && m.added.includes(a.id))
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
          {(legacy || empty) && (
            <CopyCheckbox
              className="w-100 mt-2"
              checked={confirmed}
              onChange={confirm}
            >
              {legacy
                ? "کپی کامل را تأیید می‌کنم"
                : "کپی بدون مشاور و دانش‌آموز را تأیید می‌کنم"}
            </CopyCheckbox>
          )}
        </fieldset>
      </ModalBody>
      <ModalFooter>
        <div className="w-100" aria-live="polite">
          {preview && <strong>انتخاب‌شده {selected.length}</strong>}
          {message && <div role="alert">{message}</div>}
          {reason && <div className="text-danger">{reason}</div>}
          {studentError && (
            <Button
              disabled={busy}
              size="sm"
              onClick={() =>
                change(selected.filter((i) => i !== Number(student.adviserId)))
              }
            >
              حذف {name(student.adviserId)} از انتخاب
            </Button>
          )}
        </div>
        <Button disabled={busy} onClick={toggle}>
          انصراف
        </Button>
        <Button
          color="primary"
          disabled={busy || !!reason || (!legacy && !preview)}
          onClick={submit}
        >
          {busy
            ? "در حال ثبت…"
            : legacy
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
    school_id: formIdType,
    schoolId: formIdType,
    school: PropTypes.shape({ id: formIdType }),
    form_type: PropTypes.string,
    formType: PropTypes.string,
    title: PropTypes.string,
  }),
}
CopyModal.propTypes = {
  id: formIdType.isRequired,
  schoolId: PropTypes.number,
  title: PropTypes.string,
  close: PropTypes.func.isRequired,
}
