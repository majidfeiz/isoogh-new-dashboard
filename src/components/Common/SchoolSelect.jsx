import PropTypes from "prop-types"
import React, { useEffect, useMemo, useState } from "react"
import Select from "react-select"
import { useAuth } from "../../context/AuthContext.jsx"
import { getSchool, getSchools } from "../../services/schoolService.jsx"

export const isActiveSchool = (school) => school?.status != null
  ? [1, "1", true].includes(school.status)
  : ![false, 0, "0", "false"].includes(school?.isActive ?? school?.is_active)

const schoolSelectStyles = {
  menuPortal: (base) => ({ ...base, zIndex: 11000 }),
  menu: (base) => ({ ...base, backgroundColor: "var(--bs-body-bg, #fff)", opacity: 1, zIndex: 11000, boxShadow: "0 6px 20px rgba(0,0,0,0.16)" }),
  menuList: (base) => ({ ...base, backgroundColor: "var(--bs-body-bg, #fff)", opacity: 1 }),
  option: (base, state) => ({ ...base, backgroundColor: state.isSelected ? "#556ee6" : state.isFocused ? "#e9edf9" : "var(--bs-body-bg, #fff)", color: state.isSelected ? "#fff" : state.isFocused ? "#343a40" : "var(--bs-body-color, #343a40)", opacity: 1 }),
}

export default function SchoolSelect({ value, onChange, disabled, id, multiple, required, name, allowAll = false, preserveSelection = false, suppliedOptions, ...rest }) {
  const { user } = useAuth()
  const [schools, setSchools] = useState([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState("")
  const [error, setError] = useState("")
  const admin = (user?.roles || []).some((role) => ["admin", "super_manager"].includes(typeof role === "string" ? role : role?.name))
  useEffect(() => { setSchools([]) }, [user?.id])
  useEffect(() => {
    if (suppliedOptions) return undefined
    setError("")
    if (!admin) {
      const scoped = [user?.managedSchools, user?.manager?.schools, user?.dataManager?.schools, user?.schools].find((items) => Array.isArray(items) && items.length) || (user?.school ? [user.school] : [])
      setSchools(scoped.filter(isActiveSchool))
      if (scoped.length) return undefined
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const ownId = user?.schoolId ?? user?.school_id
        const result = !admin && ownId ? { items: [await getSchool(ownId)] } : await getSchools({ page: 1, limit: 100, search, signal: controller.signal })
        if (!controller.signal.aborted) setSchools((current) => [...current, ...result.items.filter(isActiveSchool)].filter((school, index, list) => list.findIndex((other) => String(other.id) === String(school.id)) === index))
      } catch (_) { if (!controller.signal.aborted) setError("دریافت مجموعه‌ها ناموفق بود.") }
      finally { if (!controller.signal.aborted) setLoading(false) }
    }, 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [suppliedOptions, user?.id, JSON.stringify(user?.schools), JSON.stringify(user?.managedSchools), JSON.stringify(user?.school), admin, search])
  const canSelectAll = allowAll && (user?.roles || []).some((role) => (typeof role === "string" ? role : role?.name) === "admin")
  const options = useMemo(() => suppliedOptions ?? [...(canSelectAll ? [{ value: "all", label: "همه مجموعه‌ها" }] : []), ...schools.map((school) => ({ value: String(school.id), label: school.name || school.title || school.code || `مجموعه ${school.id}` }))], [schools, canSelectAll, suppliedOptions])
  const emit = (next) => {
    const values = multiple ? (next || []).map((option) => option.value) : next?.value || ""
    const target = { name, id, value: values, options: options.map((option) => ({ value: option.value, selected: multiple ? values.includes(option.value) : values === option.value })), selectedOptions: (next ? (Array.isArray(next) ? next : [next]) : []).map((option) => ({ value: option.value, label: option.label })) }
    onChange?.({ target, currentTarget: target })
  }
  useEffect(() => {
    if (!suppliedOptions && !admin && (!preserveSelection || !value) && options.length === 1 && (multiple ? !(value || []).length : String(value || "") !== options[0].value)) emit(multiple ? options : options[0])
  }, [options, admin, value, preserveSelection, suppliedOptions])
  const selected = multiple ? options.filter((option) => (value || []).map(String).includes(option.value)) : options.find((option) => option.value === String(value)) || null
  return <div><Select inputId={id} isRtl isSearchable isMulti={multiple} isClearable={!required} isDisabled={disabled} isLoading={loading} options={options} value={selected} onChange={emit} onInputChange={(text, action) => { if (action.action === "input-change") setSearch(text) }} placeholder="جست‌وجو و انتخاب مجموعه" noOptionsMessage={() => error || "مجموعه فعالی یافت نشد"} menuPortalTarget={typeof document !== "undefined" ? document.body : null} menuPosition="fixed" styles={schoolSelectStyles} aria-label={rest["aria-label"] || "انتخاب مجموعه"}/></div>
}

export function SearchableSchoolSelect({ value, onChange, isDisabled, isMulti, inputId, ...props }) {
  return <SchoolSelect id={inputId} disabled={isDisabled} multiple={isMulti} required={!props.isClearable} value={isMulti ? (value || []).map((option) => option.value) : value?.value || ""} onChange={(event) => onChange?.(isMulti ? event.target.selectedOptions.map((option) => ({ value: option.value })) : event.target.value ? { value: event.target.value } : null)} />
}

SchoolSelect.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.array]),
  onChange: PropTypes.func, disabled: PropTypes.bool, id: PropTypes.string,
  multiple: PropTypes.bool, required: PropTypes.bool, name: PropTypes.string,
  suppliedOptions: PropTypes.arrayOf(PropTypes.object),
  allowAll: PropTypes.bool, preserveSelection: PropTypes.bool,
}
SearchableSchoolSelect.propTypes = {
  value: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  onChange: PropTypes.func, isDisabled: PropTypes.bool, isMulti: PropTypes.bool,
  inputId: PropTypes.string, isClearable: PropTypes.bool,
}
