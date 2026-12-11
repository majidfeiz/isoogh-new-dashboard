import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedRoute from "../../components/Access/ProtectedRoute.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }));
const renderRoute = () => render(<MemoryRouter initialEntries={["/billing/call-access"]}><Routes><Route path="/billing/call-access" element={<ProtectedRoute permission="billing.call-access.index" roles={["admin", "super_manager"]}><div>مدیریت محدودیت تماس مالی</div></ProtectedRoute>}/><Route path="/403" element={<div>عدم دسترسی</div>}/></Routes></MemoryRouter>);

test("manager حتی با permission صفحه را نمی‌بیند", () => {
  useAuth.mockReturnValue({ user: { roles: ["manager"] }, hasPermission: () => true, hasAnyPermission: () => true }); renderRoute(); expect(screen.getByText("عدم دسترسی")).toBeInTheDocument();
});

test.each(["admin", "super_manager"])("نقش %s با permission صفحه را می‌بیند", (role) => {
  useAuth.mockReturnValue({ user: { roles: [role] }, hasPermission: () => true, hasAnyPermission: () => true }); renderRoute(); expect(screen.getByText("مدیریت محدودیت تماس مالی")).toBeInTheDocument();
});
