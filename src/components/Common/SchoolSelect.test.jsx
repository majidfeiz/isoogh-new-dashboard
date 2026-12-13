import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import SchoolSelect, { isActiveSchool } from "./SchoolSelect.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }));
jest.mock("../../services/schoolService.jsx", () => ({ getSchools: jest.fn(), getSchool: jest.fn() }));
jest.mock("react-select", () => (props) => <div>{props.options.map((option) => <span key={option.value}>{option.label}</span>)}</div>);
test("مجموعه غیرفعال را حذف و تنها مجموعه فعال مدیر را خودکار انتخاب می‌کند", async () => {
  useAuth.mockReturnValue({ user: { id: 1, roles: ["manager"], schools: [{ id: 2, name: "فعال", status: 1 }, { id: 3, name: "غیرفعال", status: 0 }] } });
  const onChange = jest.fn();
  render(<SchoolSelect value="" onChange={onChange}/>);
  expect(await screen.findByText("فعال")).toBeInTheDocument();
  expect(screen.queryByText("غیرفعال")).not.toBeInTheDocument();
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ target: expect.objectContaining({ value: "2" }) })));
});
test("برای مدیر چندمجموعه‌ای انتخاب خودکار انجام نمی‌شود", async () => {
  useAuth.mockReturnValue({ user: { id: 2, roles: ["manager"], schools: [{ id: 2, name: "اول", status: 1 }, { id: 3, name: "دوم", status: 1 }] } });
  const onChange = jest.fn(); render(<SchoolSelect value="" onChange={onChange}/>);
  await screen.findByText("دوم"); expect(onChange).not.toHaveBeenCalled();
});
test("وضعیت‌های غیرفعال عددی و boolean را می‌شناسد", () => {
  expect(isActiveSchool({ status: "0" })).toBe(false);
  expect(isActiveSchool({ isActive: false })).toBe(false);
  expect(isActiveSchool({ status: "1" })).toBe(true);
});

test.each([["admin", true, true], ["admin", false, false], ["super_manager", true, false], ["manager", true, false]])("all-schools option is report-only and admin-only (%s, %s)", (role, allowAll, visible) => {
  useAuth.mockReturnValue({ user: { id: 8, roles: [{ name: role }], schools: [{ id: 2, name: "فعال", status: 1 }] } });
  render(<SchoolSelect allowAll={allowAll} value="" onChange={() => {}} />);
  expect(Boolean(screen.queryByText("همه مجموعه‌ها"))).toBe(visible);
});
