import React from "react"
import PropTypes from "prop-types"
import { Card, CardBody, Col, Row } from "reactstrap"
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

const series = {
  incoming: ["ورودی", "#5263d5"], outgoing: ["خروجی", "#c56a16"],
  answered: ["پاسخ‌داده‌شده", "#09846d"], online: ["آنلاین", "#09846d"], onCall: ["دارای تماس", "#5263d5"],
}

function Chart({ title, rows, fields, hourly = false }) {
  const Plot = hourly ? LineChart : BarChart
  const Mark = hourly ? Line : Bar
  return <Card className="mb-0 h-100">
    <CardBody>
      <h5 className="mb-4">{title}</h5>
      {!rows.length ? <div className="text-muted py-4">داده‌ای برای نمایش نیست.</div> :
        <div dir="ltr">
          <ResponsiveContainer width="100%" height={265}>
            <Plot data={rows} margin={{ top: 6, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--bs-border-color, #e5e9f2)" />
              <XAxis dataKey="label" tickLine={false} tick={{ fontSize: 11 }} minTickGap={14}
                tickFormatter={value => value.length > 16 ? value.slice(0, 15) + "…" : value} />
              <YAxis allowDecimals={false} width={34} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ direction: "rtl", borderRadius: 8, background: "var(--bs-body-bg, white)" }} />
              <Legend wrapperStyle={{ paddingTop: 16, fontSize: 12 }} />
              {fields.map(key => <Mark key={key} dataKey={key} name={series[key][0]}
                stroke={series[key][1]} fill={series[key][1]} isAnimationActive={false}
                {...(hourly ? { strokeWidth: 3, dot: false, activeDot: { r: 4 } } : { radius: [4, 4, 0, 0], maxBarSize: 42 })} />)}
            </Plot>
          </ResponsiveContainer>
        </div>}
    </CardBody>
  </Card>
}
Chart.propTypes = { title: PropTypes.string, rows: PropTypes.array, fields: PropTypes.array, hourly: PropTypes.bool }

export default function LiveCharts({ data, roles }) {
  return <section className="mb-4">
    <Row className="g-3">
      <Col xs={12}>
        <Chart hourly title="تماس‌های امروز به تفکیک ساعت تهران" fields={["incoming", "outgoing", "answered"]}
          rows={data.hourly.map(row => ({ ...row, label: String(row.hour).padStart(2, "0") + ":00" }))} />
      </Col>
      <Col xs={12} xl={5}>
        <Chart title="کاربران آنلاین به تفکیک نقش" fields={["online"]}
          rows={data.byRole.map(row => ({ ...row, label: roles[row.role] || row.role }))} />
      </Col>
      <Col xs={12} xl={7}>
        <Chart title="مقایسه مجموعه‌ها" fields={["online", "onCall"]}
          rows={data.schools.filter(row => row.isActive === true).map(row => ({ ...row, label: row.name || "بدون نام" }))} />
      </Col>
    </Row>
    <p className="text-muted small mt-2">یک حساب ممکن است در چند نقش یا مجموعه دیده شود. در آمار کل، هر حساب فقط یک بار شمرده می‌شود.</p>
  </section>
}
LiveCharts.propTypes = { data: PropTypes.object.isRequired, roles: PropTypes.object.isRequired }
