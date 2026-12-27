import PropTypes from "prop-types"
import React from "react"
import { NavLink } from "react-router-dom"
import { Nav, NavItem } from "reactstrap"
import { useAuth } from "../../context/AuthContext.jsx"

export default function BillingAccessTabs({ schoolId }) {
  const { hasPermission } = useAuth()
  const query = schoolId ? `?schoolId=${schoolId}` : ""
  return (
    <Nav tabs className="mb-3">
      {hasPermission("billing.call-access.index") && (
        <NavItem>
          <NavLink className="nav-link" to={"/billing/call-access" + query}>
            محدودیت تماس مالی
          </NavLink>
        </NavItem>
      )}
      {hasPermission("billing.auto-invoices.manage") && (
        <NavItem>
          <NavLink className="nav-link" to={"/billing/capacity-cases" + query}>
            خطاهای ظرفیت فرم
          </NavLink>
        </NavItem>
      )}
    </Nav>
  )
}

BillingAccessTabs.propTypes = {schoolId: PropTypes.oneOfType([PropTypes.number, PropTypes.string])}
