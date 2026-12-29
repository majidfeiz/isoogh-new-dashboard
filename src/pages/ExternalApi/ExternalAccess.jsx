import React from "react"
import PropTypes from "prop-types"
import { useParams } from "react-router-dom"
import ProtectedRoute from "../../components/Access/ProtectedRoute"
import { useAuth } from "../../context/AuthContext"

export default function ExternalAccess({ permission, children }) {
  const { user, selectedSchoolId, permissions } = useAuth()
  const { id } = useParams()
  const grants = (permissions || []).filter(value => value.startsWith("external-api.")).sort()
  const scope = JSON.stringify([user?.id, selectedSchoolId, id, grants])
  return <ProtectedRoute key={scope} permission={permission}>{children}</ProtectedRoute>
}

ExternalAccess.propTypes = {
  permission: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
}
