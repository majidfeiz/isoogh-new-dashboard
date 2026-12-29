import PropTypes from "prop-types"
import CountryPolicyFields, { countrySummary, countryLabels } from "./CountryPolicyFields.jsx"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Alert, Button, Card, CardBody, Col, FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row, Spinner } from "reactstrap"
import { toast } from "react-toastify"
import { getIpBanSettings, updateIpBanSettings } from "../../services/ipBanService.jsx"
import { formatIpBanDate, ipBanErrorMessage } from "./ipBanUtils.js"
import { FLOW_INFO, TIME_LABELS, hydrateSettings, settingsPayload, validateSettings } from "./ipBanSettingsUtils.js"

const TIME_UNITS = ["second", "minute", "hour"]
const BAN_UNITS = ["minute", "hour", "day"]
const FieldError = ({ children }) => children ? <div className="invalid-feedback d-block">{children}</div> : null
const TimeField = ({ id, label, value, units, error, onChange }) => <FormGroup>
  <Label for={`${id}-value`}>{label}</Label><div className="d-flex gap-2">
    <Input id={`${id}-value`} type="number" step="1" min="0" value={value.value} invalid={Boolean(error)} onChange={(e) => onChange({ ...value, value: e.target.value })} />
    <Input aria-label={`${label} - واحد`} type="select" value={value.unit} onChange={(e) => onChange({ ...value, unit: e.target.value })}>{units.map((unit) => <option key={unit} value={unit}>{TIME_LABELS[unit]}</option>)}</Input>
  </div><FieldError>{error}</FieldError>
</FormGroup>

const backendErrors = (error) => {
  const messages = error?.response?.data?.message
  if (!Array.isArray(messages)) return {}
  const fields = [...Object.keys(countryLabels), "initialFailureThreshold", "repeatFailureThreshold", "initialBanSeconds", "repeatBanSeconds", "strikeResetDays", ...Object.keys(FLOW_INFO).flatMap((key) => [`${key}.limit`, `${key}.windowSeconds`])]
  return Object.fromEntries(fields.map((field) => [field, messages.find((message) => String(message).includes(field))]).filter(([, message]) => message))
}

export default function IpBanSettings() {
  const [form, setForm] = useState(null); const [original, setOriginal] = useState(null); const [meta, setMeta] = useState({})
  const [loading, setLoading] = useState(true); const [loadError, setLoadError] = useState(""); const [errors, setErrors] = useState({})
  const [confirm, setConfirm] = useState(false); const [saving, setSaving] = useState(false); const lock = useRef(false)
  const load = useCallback(async () => { setLoading(true); setLoadError(""); try { const data = await getIpBanSettings(); const hydrated = hydrateSettings(data); setForm(hydrated); setOriginal(hydrated); setMeta({ updatedAt: data.updatedAt, updatedBy: data.updatedBy }) } catch (error) { setLoadError(ipBanErrorMessage(error, "دریافت تنظیمات امنیت ورود ناموفق بود.")) } finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const payload = useMemo(() => form ? settingsPayload(form) : null, [form])
  const originalPayload = useMemo(() => original ? settingsPayload(original) : null, [original])
  const dirty = Boolean(payload && JSON.stringify(payload) !== JSON.stringify(originalPayload))
  const setRoot = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const setRate = (key, field, value) => setForm((current) => ({ ...current, rateLimits: { ...current.rateLimits, [key]: { ...current.rateLimits[key], [field]: value } } }))
  const reset = () => { setForm(original); setErrors({}) }
  const requestSave = () => { const next = validateSettings(form); setErrors(next); if (Object.keys(next).length === 0 && dirty) setConfirm(true) }
  const save = async () => { if (lock.current) return; lock.current = true; setSaving(true); try { await updateIpBanSettings(payload); toast.success("تنظیمات امنیت ورود بروزرسانی شد"); setConfirm(false); await load() } catch (error) { const fieldErrors = backendErrors(error); setErrors(fieldErrors); setConfirm(false); toast.error(ipBanErrorMessage(error, "بروزرسانی تنظیمات امنیت ورود انجام نشد.")) } finally { lock.current = false; setSaving(false) } }
  if (loading) return <Card><CardBody className="text-center py-5"><Spinner /><div className="mt-2">در حال دریافت تنظیمات...</div></CardBody></Card>
  if (loadError) return <Alert color="danger" className="d-flex justify-content-between"><span>{loadError}</span><Button color="danger" outline size="sm" onClick={load}>تلاش مجدد</Button></Alert>
  if (!form) return null
  return <>
    <Card><CardBody>
      <h4 className="card-title mb-3">تنظیمات امنیت ورود</h4>
      <Alert color="warning">افزایش بیش از حد محدودیت‌ها می‌تواند سامانه را در برابر حملات Brute Force آسیب‌پذیر کند. کاهش بیش از حد نیز ممکن است کاربران واقعی را مسدود کند.</Alert>
      <h5 className="mt-4 mb-3">محدودیت جریان‌های احراز هویت</h5>
      {Object.entries(FLOW_INFO).map(([key, [title, description]]) => <div className="border rounded p-3 mb-3" key={key}><Row className="align-items-start"><Col lg="4"><strong>{title}</strong><div className="text-muted small mt-1">{description}</div></Col><Col lg="4"><FormGroup><Label for={`${key}-limit`}>تعداد درخواست مجاز</Label><Input id={`${key}-limit`} type="number" step="1" min="1" max="1000" value={form.rateLimits[key].limit} invalid={Boolean(errors[`${key}.limit`])} onChange={(e) => setRate(key, "limit", e.target.value)} /><FieldError>{errors[`${key}.limit`]}</FieldError></FormGroup></Col><Col lg="4"><TimeField id={`${key}-window`} label="بازه زمانی" value={form.rateLimits[key].window} units={TIME_UNITS} error={errors[`${key}.windowSeconds`]} onChange={(value) => setRate(key, "window", value)} /></Col></Row></div>)}
      <h5 className="mt-4 mb-3">سیاست مسدودی IP</h5><Row>
        <Col md="6"><FormGroup><Label for="initial-threshold">تعداد شکست برای اولین مسدودی</Label><Input id="initial-threshold" type="number" value={form.initialFailureThreshold} invalid={Boolean(errors.initialFailureThreshold)} onChange={(e) => setRoot("initialFailureThreshold", e.target.value)} /><FieldError>{errors.initialFailureThreshold}</FieldError></FormGroup></Col>
        <Col md="6"><FormGroup><Label for="repeat-threshold">تعداد شکست برای مسدودی مجدد</Label><Input id="repeat-threshold" type="number" value={form.repeatFailureThreshold} invalid={Boolean(errors.repeatFailureThreshold)} onChange={(e) => setRoot("repeatFailureThreshold", e.target.value)} /><small className="text-muted">اگر IP در بازه نگهداری strike قبلاً مسدود شده باشد، با این تعداد شکست دوباره مسدود می‌شود.</small><FieldError>{errors.repeatFailureThreshold}</FieldError></FormGroup></Col>
        <Col md="6"><TimeField id="initial-ban" label="مدت اولین مسدودی" value={form.initialBan} units={BAN_UNITS} error={errors.initialBanSeconds} onChange={(value) => setRoot("initialBan", value)} /></Col>
        <Col md="6"><TimeField id="repeat-ban" label="مدت مسدودی‌های بعدی" value={form.repeatBan} units={BAN_UNITS} error={errors.repeatBanSeconds} onChange={(value) => setRoot("repeatBan", value)} /></Col>
        <Col md="6"><FormGroup><Label for="strike-days">مدت نگهداری سابقه مسدودی (روز)</Label><Input id="strike-days" type="number" value={form.strikeResetDays} invalid={Boolean(errors.strikeResetDays)} onChange={(e) => setRoot("strikeResetDays", e.target.value)} /><small className="text-muted">پس از گذشت این تعداد روز از آخرین مسدودی، IP دوباره مانند اولین تخلف محاسبه می‌شود.</small><FieldError>{errors.strikeResetDays}</FieldError></FormGroup></Col>
      </Row>
      {form.countryPolicy && <CountryPolicyFields policy={form.countryPolicy} errors={errors}
        onChange={policy => setRoot("countryPolicy", policy.enabled ? policy : { ...original.countryPolicy, enabled: false })} />}
      <Alert color="info">تغییرات حداکثر طی پنج ثانیه روی تمام سرورها اعمال می‌شوند.</Alert>
      <div className="text-muted small mb-3">آخرین بروزرسانی: {formatIpBanDate(meta.updatedAt)} | بروزرسانی‌کننده: {meta.updatedBy ?? "—"}</div>
      <div className="d-flex flex-wrap gap-2"><Button color="primary" disabled={!dirty || saving} onClick={requestSave}>ذخیره تنظیمات</Button><Button color="secondary" outline disabled={!dirty || saving} onClick={reset}>بازگردانی فرم به آخرین مقادیر دریافتی</Button><Button color="light" disabled={!dirty || saving} onClick={reset}>لغو تغییرات</Button></div>
    </CardBody></Card>
    <Modal isOpen={confirm} toggle={() => !saving && setConfirm(false)} centered><ModalHeader toggle={() => !saving && setConfirm(false)}>تأیید تغییر تنظیمات امنیتی</ModalHeader><ModalBody><Alert color="warning">این تغییرات بر امنیت ورود تمام کاربران اثر می‌گذارد.</Alert><div className="table-responsive"><table className="table table-sm"><thead><tr><th>مقدار</th><th>قبلی</th><th>جدید</th></tr></thead><tbody>
      {payload.countryPolicy && JSON.stringify(payload.countryPolicy) !== JSON.stringify(originalPayload.countryPolicy) &&
        <tr><td>سیاست کشور (اول / مجدد)</td><td>{countrySummary(originalPayload.countryPolicy)}</td><td>{countrySummary(payload.countryPolicy)}</td></tr>}
      {Object.keys(payload || {}).filter((key) => key !== "rateLimits" && key !== "countryPolicy" && JSON.stringify(payload[key]) !== JSON.stringify(originalPayload[key])).map((key) => <tr key={key}><td>{key}</td><td>{originalPayload[key]}</td><td>{payload[key]}</td></tr>)}{Object.keys(FLOW_INFO).filter((key) => JSON.stringify(payload.rateLimits[key]) !== JSON.stringify(originalPayload.rateLimits[key])).map((key) => <tr key={key}><td>{FLOW_INFO[key][0]}</td><td>{`${originalPayload.rateLimits[key].limit} / ${originalPayload.rateLimits[key].windowSeconds}s`}</td><td>{`${payload.rateLimits[key].limit} / ${payload.rateLimits[key].windowSeconds}s`}</td></tr>)}</tbody></table></div></ModalBody><ModalFooter><Button color="light" disabled={saving} onClick={() => setConfirm(false)}>انصراف</Button><Button color="primary" disabled={saving} onClick={save}>{saving ? <><Spinner size="sm" className="me-1" />در حال ذخیره...</> : "تأیید و ذخیره"}</Button></ModalFooter></Modal>
  </>
}

FieldError.propTypes={children:PropTypes.node}
TimeField.propTypes={id:PropTypes.string,label:PropTypes.string,value:PropTypes.shape({value:PropTypes.oneOfType([PropTypes.number,PropTypes.string]),unit:PropTypes.string}),units:PropTypes.arrayOf(PropTypes.string),error:PropTypes.string,onChange:PropTypes.func}
