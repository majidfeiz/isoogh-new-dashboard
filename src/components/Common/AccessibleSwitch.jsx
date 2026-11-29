import React from "react";

const AccessibleSwitch = ({ checked = false, disabled = false, onChange, label, activeLabel = "فعال", inactiveLabel = "غیرفعال", className = "" }) => (
  <button
    type="button"
    role="switch"
    aria-checked={Boolean(checked)}
    disabled={disabled}
    onClick={() => onChange?.(!checked)}
    className={`btn border-0 bg-transparent p-0 d-flex align-items-center gap-2 text-start ${className}`}
  >
    <span
      aria-hidden="true"
      className={`d-inline-flex align-items-center rounded-pill p-1 flex-shrink-0 ${checked ? "bg-success justify-content-end" : "bg-secondary justify-content-start"}`}
      style={{ width: 38, height: 22, transition: "background-color 150ms ease" }}
    >
      <span className="d-block bg-white rounded-circle shadow-sm" style={{ width: 14, height: 14 }} />
    </span>
    <span className="fw-semibold">{label}</span>
    <span className={`badge me-auto ${checked ? "bg-success" : "bg-secondary"}`}>
      {checked ? activeLabel : inactiveLabel}
    </span>
  </button>
);

export default AccessibleSwitch;
