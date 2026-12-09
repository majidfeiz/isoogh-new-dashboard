import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedRoute from "../../components/Access/ProtectedRoute.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }));

const renderRoute = () => render(<MemoryRouter initialEntries={["/admin/sessions"]}><Routes><Route path="/admin/sessions" element={<ProtectedRoute permission="auth.sessions.index" roles={["admin"]}><div>مدیریت نشست‌ها</div></ProtectedRoute>}/><Route path="/403" element={<div>دسترسی غیرمجاز</div>}/></Routes></MemoryRouter>);

test("manager حتی با permission نشست‌ها صفحه را نمی‌بیند", () => {
  useAuth.mockReturnValue({ user: { roles: ["manager"] }, hasPermission: () => true, hasAnyPermission: () => true });
  renderRoute();
  expect(screen.getByText("دسترسی غیرمجاز")).toBeInTheDocument();
  expect(screen.queryByText("مدیریت نشست‌ها")).not.toBeInTheDocument();
});

test("admin دارای permission صفحه نشست‌ها را می‌بیند", () => {
  useAuth.mockReturnValue({ user: { roles: [{ name: "admin" }] }, hasPermission: () => true, hasAnyPermission: () => true });
  renderRoute();
  expect(screen.getByText("مدیریت نشست‌ها")).toBeInTheDocument();
});
