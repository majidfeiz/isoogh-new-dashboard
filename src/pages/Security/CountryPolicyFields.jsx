import React from "react"
import PropTypes from "prop-types"
import { Col, FormGroup, Input, Label, Row } from "reactstrap"

export const countryLabels = {
  iranInitial: "ایران، اولین مسدودی",
  iranRepeat: "ایران، مسدودی مجدد",
  foreignInitial: "خارج از ایران، اولین مسدودی",
  foreignRepeat: "خارج از ایران، مسدودی مجدد",
}

export function countrySummary(policy) {
  return policy.enabled
    ? `ایران: ${policy.iranInitial} / ${policy.iranRepeat}، خارج: ${policy.foreignInitial} / ${policy.foreignRepeat}`
    : "غیرفعال"
}

export function countryText(item) {
  return item?.countryCode ? [item.countryFlag, item.countryName || item.countryCode].filter(Boolean).join(" ") : "نامشخص"
}

export default function CountryPolicyFields({ policy, errors, onChange }) {
  return <section className="border rounded p-3 mb-4">
    <FormGroup switch>
      <Input type="switch" id="country-policy" checked={policy.enabled}
        onChange={event => onChange({ ...policy, enabled: event.target.checked })} />
      <Label for="country-policy">تفکیک تعداد خطا بر اساس کشور IP</Label>
    </FormGroup>
    <p className="text-muted small">کشور از روی IP تخمین زده می‌شود. برای IP خصوصی یا کشور نامشخص، مقادیر عمومی بالا اعمال می‌شوند. مدت مسدودی و سقف درخواست‌ها تغییری نمی‌کنند.</p>
    {policy.enabled && <>
      <Row>{Object.entries(countryLabels).map(([field, label]) => <Col md="6" key={field}>
        <FormGroup>
          <Label for={field}>{label}</Label>
          <Input id={field} type="number" min="1" max="20" step="1" value={policy[field]}
            invalid={Boolean(errors[field])} onChange={event => onChange({ ...policy, [field]: event.target.value })} />
          {errors[field] && <div className="invalid-feedback d-block">{errors[field]}</div>}
        </FormGroup>
      </Col>)}</Row>
      <small>مسدودی با رسیدن به تعداد خطای تعیین‌شده شروع می‌شود. در تأیید تغییرات، عدد اول برای بار اول و عدد دوم برای دفعات بعد است.</small>
    </>}
  </section>
}

CountryPolicyFields.propTypes = {
  policy: PropTypes.shape({ enabled: PropTypes.bool.isRequired }).isRequired,
  errors: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
}
