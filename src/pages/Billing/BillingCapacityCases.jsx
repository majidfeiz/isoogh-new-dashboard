import PropTypes from "prop-types"
import React, { useEffect, useRef, useState } from "react"
import { Navigate, useNavigate, useSearchParams } from "react-router-dom"
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Spinner,
  Table,
} from "reactstrap"
import DatePicker from "react-multi-date-picker"
import TimePicker from "react-multi-date-picker/plugins/time_picker"
import persian from "react-date-object/calendars/persian"
import persianFa from "react-date-object/locales/persian_fa"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import Paginations from "../../components/Common/Paginations.jsx"
import SchoolSelect from "../../components/Common/SchoolSelect.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { getCapacityCases, approveCapacityCase, revokeCapacityCase } from "../../services/billingService.jsx"
import { BILLING_ADMIN_ROLES, hasBillingRole, billingErrorMessage } from "./billingUtils.js"
import { toTehranOffsetIso } from "../CallReminders/callReminderUtils.js"
import { formatCallAccessDate } from "./billingCallAccessUtils.js"
import BillingAccessTabs from "./BillingAccessTabs.jsx"

const statuses = {
  pending: ["در انتظار بررسی", "warning"],
  approved: ["مجاز", "success"],
  used: ["مصرف‌شده", "info"],
  expired: ["منقضی", "secondary"],
  revoked: ["لغوشده", "danger"],
}
function Summary({ row }) {
  const d = row.details || {}
  const extra = d.additionalAdvisers ?? d.overCapacityBy
  return (
    <div>
      مجموعه {row.school_id} · فرم {row.form_id ?? "—"} · ماه {d.period ?? "—"} · مازاد {extra ?? "—"}
    </div>
  )
}

function CaseTable({ schoolId, page, onPage }) {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [revision, refresh] = useState(0)
  const [error, setError] = useState("")
  const [selected, select] = useState(null)
  const [reason, setReason] = useState("")
  const [end, setEnd] = useState(null)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const mounted = useRef(false)
  const assignment = selected?.details?.assignment
  const expiresAt = toTehranOffsetIso(end, true)
  const reload = () => {
    setData(null)
    refresh((n) => n + 1)
  }
  useEffect(() => {
    mounted.current = true
    const controller = new AbortController()
    getCapacityCases({ schoolId, page, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return
        setData(result)
        select((current) =>
          current
            ? (result.items.find((item) => item.id === current.id && item.status === "pending") ?? null)
            : null,
        )
      })
      .catch((e) => {
        if (controller.signal.aborted) return
        if (e.response?.status === 403) navigate("/403", { replace: true })
        else {
          select(null)
          setError(billingErrorMessage(e))
        }
      })
    return () => {
      mounted.current = false
      controller.abort()
    }
  }, [schoolId, page, revision, navigate])
  useEffect(() => {
    const now = Date.now()
    const next = Math.min(
      ...(data?.items || [])
        .filter((r) => r.status === "approved")
        .map((r) => Date.parse(r.expires_at))
        .filter((t) => t > now),
    )
    if (!Number.isFinite(next)) return
    const timer = setTimeout(
      () => {
        if (!locked.current) reload()
      },
      Math.min(next - now + 500, 2147483647),
    )
    return () => clearTimeout(timer)
  }, [data, busy])
  const close = () => {
    select(null)
    setReason("")
    setEnd(null)
  }
  async function decide(row) {
    if (locked.current || !data?.items.includes(row)) return
    const approve = row.status === "pending"
    if (approve) {
      if (row !== selected) return
      if (reason.trim().length < 3 || reason.trim().length > 500)
        return setError("دلیل باید بین ۳ تا ۵۰۰ کاراکتر باشد.")
      if (!(Date.parse(expiresAt) > Date.now())) return setError("زمان پایان باید در آینده باشد.")
    } else if (
      row.status !== "approved" ||
      !window.confirm(`مجوز پرونده ${row.id} مجموعه ${row.school_id} لغو شود؟`)
    )
      return
    locked.current = true
    setBusy(true)
    setError("")
    try {
      if (approve)
        await approveCapacityCase(row.id, {
          schoolId: Number(row.school_id),
          reason: reason.trim(),
          expiresAt,
        })
      else await revokeCapacityCase(row.id, Number(row.school_id))
      if (mounted.current) {
        close()
        reload()
      }
    } catch (e) {
      if (!mounted.current) return
      if (e.response?.status === 403) return navigate("/403", { replace: true })
      if (e.response?.status === 409) {
        close()
        reload()
      }
      setError(billingErrorMessage(e))
    } finally {
      locked.current = false
      setBusy(false)
    }
  }
  return (
    <>
      {!selected && error && (
        <Alert color="danger">
          {error}{" "}
          {!data && (
            <Button
              size="sm"
              onClick={() => {
                setError("")
                reload()
              }}
            >
              تلاش مجدد
            </Button>
          )}
        </Alert>
      )}
      {!data ? (
        !error && <Spinner />
      ) : (
        <>
          <Button
            size="sm"
            color="secondary"
            outline
            className="mb-2"
            disabled={busy}
            onClick={() => {
              setError("")
              reload()
            }}
          >
            به‌روزرسانی پرونده‌ها
          </Button>
          <Table responsive hover className="align-middle">
            <thead>
              <tr>
                <th>کد پیگیری و تلاش‌ها</th>
                <th>درخواست</th>
                <th>جزئیات خطا</th>
                <th>وضعیت و سابقه</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => {
                const d = row.details || {}
                const [label, color] = statuses[row.status] || [row.status, "secondary"]
                return (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.id}</strong>
                      <div>تعداد تلاش‌ها {d.attemptCount ?? 1}</div>
                      <div className="text-muted">
                        آخرین تلاش {formatCallAccessDate(d.lastAttemptAt ?? row.created_at)}
                      </div>
                    </td>
                    <td>
                      <Summary row={row} />
                      <div>
                        کاربر {row.actor_id} · {formatCallAccessDate(row.created_at)}
                      </div>
                      <bdi dir="ltr">{row.operation}</bdi>
                    </td>
                    <td>
                      {d.message}
                      <div>
                        {d.adviserId != null && `مشاور ${d.adviserId} `}
                        {d.tagId != null && `تگ ${d.tagId} `}
                        {d.subTagId != null && `زیرتگ ${d.subTagId}`}
                      </div>
                    </td>
                    <td>
                      <Badge color={color}>{label}</Badge>
                      <div>{row.reason}</div>
                      {row.approved_by != null && <div>تأییدکننده {row.approved_by}</div>}
                      {row.expires_at && <div>انقضا {formatCallAccessDate(row.expires_at)}</div>}
                      {row.revoked_by != null && <div>لغوکننده {row.revoked_by}</div>}
                      {row.revoked_at && <div>زمان لغو {formatCallAccessDate(row.revoked_at)}</div>}
                      {row.used_at && <div>زمان مصرف {formatCallAccessDate(row.used_at)}</div>}
                    </td>
                    <td>
                      {row.status === "pending" && (
                        <Button
                          color="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            setError("")
                            setReason("")
                            setEnd(null)
                            select(row)
                          }}
                        >
                          اجازه یک بار تکرار
                        </Button>
                      )}
                      {row.status === "approved" && (
                        <Button color="danger" outline size="sm" disabled={busy} onClick={() => decide(row)}>
                          لغو مجوز
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
          {!data.items.length && <p>پرونده‌ای یافت نشد.</p>}
          <Paginations
            perPageData={20}
            currentPage={page}
            setCurrentPage={onPage}
            totalRecords={Number(data.meta.total)}
            totalPages={data.meta.lastPage}
            data={data.items}
          />
        </>
      )}
      <Modal
        centered
        isOpen={!!selected}
        toggle={() => {
          if (!busy) {
            close()
            setError("")
          }
        }}
      >
        <ModalHeader>تأیید مجوز یک‌بار مصرف</ModalHeader>
        <ModalBody>
          {selected && <Summary row={selected} />}
          <p>{selected?.details?.message}</p>
          {Array.isArray(assignment?.periods) && assignment.periods.length > 0 && (
            <Alert color="info">
              <strong>
                این اجازه برای یک بار ثبت همین دانش‌آموزان نزد همین مشاور در همه ماه‌های نمایش‌داده‌شده است.
              </strong>
              <div className="my-2">
                مشاور {assignment.adviserId ?? "—"} · تعداد دانش‌آموزان {assignment.studentCount ?? "—"}
              </div>
              <div className="d-flex flex-wrap gap-1 mb-2">
                {assignment.periods.map((period) => (
                  <Badge key={period} color="primary">
                    {period}
                  </Badge>
                ))}
              </div>
              تغییر مصرف ماه یا ترتیب افراد مجوز را باطل نمی‌کند. تغییر اعضای درخواست، فرم، بازه، کاربر یا تگ
              ممکن است به تأیید جدید نیاز داشته باشد.
            </Alert>
          )}
          <p>
            با تأیید، فرم تغییر نمی‌کند. کاربر {selected?.actor_id} باید همین درخواست را پیش از انقضا دوباره
            ثبت کند.
          </p>
          <Label for="case-reason">دلیل تأیید</Label>
          <Input
            type="textarea"
            id="case-reason"
            value={reason}
            disabled={busy}
            onChange={(e) => setReason(e.target.value)}
          />
          <Label className="d-block mt-3">پایان مجوز به وقت تهران</Label>
          <DatePicker
            disabled={busy}
            calendar={persian}
            locale={persianFa}
            format="YYYY/MM/DD HH:mm:ss"
            plugins={[<TimePicker key="time" position="bottom" />]}
            value={end}
            onChange={(v) => setEnd(v)}
            inputClass="form-control"
            portal
            zIndex={11000}
          />
          {selected && error && <Alert color="danger">{error}</Alert>}
        </ModalBody>
        <ModalFooter>
          <Button
            disabled={busy}
            onClick={() => {
              close()
              setError("")
            }}
          >
            انصراف
          </Button>
          <Button color="primary" disabled={busy || !data} onClick={() => decide(selected)}>
            تأیید نهایی
          </Button>
        </ModalFooter>
      </Modal>
    </>
  )
}

export default function BillingCapacityCases() {
  const { user, hasPermission } = useAuth()
  const [params, setParams] = useSearchParams()
  if (!hasBillingRole(user, BILLING_ADMIN_ROLES) || !hasPermission("billing.auto-invoices.manage"))
    return <Navigate to="/403" replace />
  const positive = (value) =>
    Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : undefined
  const schoolId = positive(params.get("schoolId"))
  const page = positive(params.get("page")) || 1
  return (
    <div className="page-content" dir="rtl">
      <div className="container-fluid">
        <Breadcrumbs title="مدیریت مالی" breadcrumbItem="خطاهای ظرفیت فرم" />
        <BillingAccessTabs schoolId={schoolId} />
        <Alert color="info">
          تأیید مجوز فرم را تغییر نمی‌دهد. همان کاربر باید پیش از انقضا همان درخواست را تکرار کند. تکرار
          درخواست در انتظار بررسی، همان کد پیگیری را برمی‌گرداند. مجوز با ثبت موفق مصرف می‌شود و وضعیت فاکتور
          و سقف دائمی تغییر نمی‌کند.
        </Alert>
        <Card>
          <CardBody>
            <div className="col-md-5 mb-3">
              <Label for="case-school">مجموعه</Label>
              <SchoolSelect
                id="case-school"
                value={schoolId ? String(schoolId) : ""}
                onChange={(e) => setParams(e.target.value ? { schoolId: e.target.value } : {})}
              />
            </div>
            <CaseTable
              key={`${schoolId}-${page}`}
              schoolId={schoolId}
              page={page}
              onPage={(next) => setParams({ ...(schoolId && { schoolId }), page: next })}
            />
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

Summary.propTypes = { row: PropTypes.object.isRequired }
CaseTable.propTypes = {
  schoolId: PropTypes.number,
  page: PropTypes.number.isRequired,
  onPage: PropTypes.func.isRequired,
}
