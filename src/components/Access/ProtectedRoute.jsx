// src/components/Access/ProtectedRoute.jsx
import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const ProtectedRoute = ({ permission, permissionAny, roles, excludeRoles, children }) => {
  const { user, hasPermission, hasAnyPermission } = useAuth();

  const roleNames = (user?.roles || []).map((role) => typeof role === "string" ? role.trim().toLowerCase() : role?.name?.trim().toLowerCase()).filter(Boolean)
  const roleAllowed = (!roles?.length || roles.some((role) => roleNames.includes(role))) && !excludeRoles?.some((role) => roleNames.includes(role));
  const permissionAllowed = (!permission || hasPermission(permission)) && (!permissionAny?.length || hasAnyPermission(permissionAny));
  return roleAllowed && permissionAllowed ? children : <Navigate to="/403" replace />;
};

export default ProtectedRoute;
