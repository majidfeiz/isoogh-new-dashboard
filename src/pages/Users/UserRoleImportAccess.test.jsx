import React from "react";
import { render, screen } from "@testing-library/react";
import { useAuth } from "../../context/AuthContext.jsx";
import UserRoleImportAccess from "./UserRoleImportAccess.jsx";

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }));

test.each([
  [[], false],
  [["users.roles.import"], false],
  [["authorization.manage"], false],
  [["users.roles.import", "authorization.manage"], true],
])("role import requires both permissions: %j", (permissions, allowed) => {
  useAuth.mockReturnValue({ hasPermission: key => permissions.includes(key) })
  render(<UserRoleImportAccess><button>تخصیص گروهی نقش با اکسل</button></UserRoleImportAccess>)
  expect(Boolean(screen.queryByRole("button"))).toBe(allowed)
})
