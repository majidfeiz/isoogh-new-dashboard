import React from "react"
import PropTypes from "prop-types"

export default function CandidateCheckbox({ label, checked, disabled, onChange }) {
  const toggle = () => {
    if (!disabled) onChange(!checked)
  }
  return (
    <div
      className="form-check d-inline-flex align-items-center justify-content-center p-2 support-form-question-check"
      role="checkbox"
      aria-label={label}
      aria-checked={checked}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return
        event.preventDefault()
        if (!event.repeat) toggle()
      }}
    >
      <input
        type="checkbox"
        className="form-check-input m-0"
        tabIndex={-1}
        aria-hidden="true"
        checked={checked}
        disabled={disabled}
        readOnly
      />
    </div>
  )
}

CandidateCheckbox.propTypes = {
  label: PropTypes.string.isRequired,
  checked: PropTypes.bool.isRequired,
  disabled: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
}
