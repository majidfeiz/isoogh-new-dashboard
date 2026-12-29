import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import BillingCallAccess from "./BillingCallAccess";
import { apiGet, apiPost, apiPatch } from "../../helpers/httpClient.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: jest.fn() }));
jest.mock("../../helpers/httpClient.jsx", () => ({
  apiGet: jest.fn(),
  apiPost: jest.fn(),
  apiPatch: jest.fn(),
}));
jest.mock("../../services/schoolService.jsx", () => ({
  getSchools: async () => ({ items: [{ id: 151, name: "تغییر مجموعه" }] }),
}));
jest.mock("../../components/Common/Breadcrumb.jsx", () => () => null);
jest.mock("react-multi-date-picker", () => ({ onChange }) => (
  <button onClick={() => onChange({ toDate: () => new Date(2090, 0, 5, 23, 59, 59) })}>انتخاب تاریخ</button>
));
const response = (data) => Promise.resolve({ data: { data } });
const list = (items = []) => response({ items, meta: { total: items.length } });
const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/?schoolId=150"]}>
      <Routes>
        <Route path="/" element={<BillingCallAccess />} />
        <Route path="/403" element={<div>عدم دسترسی</div>} />
      </Routes>
    </MemoryRouter>,
  );
const calls = (path) => apiGet.mock.calls.filter(([url]) => url.endsWith(path));
const get = (url) => {
  if (url.endsWith("form-grace")) return response([]);
  if (url.endsWith("preview"))
    return response({
      period: {},
      advisers: [],
      paidAdviserCount: 0,
      hasFormGrace: false,
      effectiveAdviserCount: 50,
    });
  if (url.endsWith("invoices"))
    return list([{ id: 1, invoice_number: "INV-1", status: "unpaid", auto_period_start: "2026-12-22" }]);
  return list();
};
beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(window, "confirm").mockReturnValue(true);
  useAuth.mockReturnValue({ user: { roles: ["admin"] }, hasPermission: () => true });
  apiGet.mockImplementation(get);
  apiPost.mockResolvedValue({ data: {} });
  apiPatch.mockResolvedValue({ data: {} });
});
afterEach(() => jest.restoreAllMocks());

test("empty restrictions allow selecting an unpaid invoice month and refreshing effective capacity", async () => {
  renderPage();
  await screen.findByText(/سابقه محدودیت تماس/);
  fireEvent.click(await screen.findByText("انتخاب دی 1405"));
  expect(await screen.findByText(/50 مشاور/)).toBeInTheDocument();
  expect(calls("invoices")[0][1].params).toMatchObject({ schoolId: 150, page: 1, limit: 20 });
  const before = calls("preview").length;
  fireEvent.click(screen.getByText("انتخاب تاریخ"));
  fireEvent.change(screen.getByLabelText("دلیل مهلت فرم"), { target: { value: "  تمدید فرم " } });
  fireEvent.click(screen.getByText("اعطای مهلت فرم"));
  expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/150.*دی 1405/));
  expect(apiPost).toHaveBeenCalledWith(expect.stringMatching(/billing\/form-grace$/), {
    schoolId: 150,
    jalaliYear: 1405,
    jalaliMonth: 10,
    expiresAt: "2090-01-05T23:59:59+03:30",
    reason: "تمدید فرم",
  });
  await waitFor(() => expect(calls("preview").length).toBeGreaterThan(before));
  expect(calls("form-grace")).toHaveLength(2);
});
test("permissions prevent invoice, preview and management actions", async () => {
  useAuth.mockReturnValue({
    user: { roles: ["super_manager"] },
    hasPermission: (p) => p === "billing.call-access.index",
  });
  apiGet.mockImplementation(() => list([{ school_id: 150, is_restricted: true }]));
  renderPage();
  await screen.findByText("تماس مسدود");
  expect(screen.queryByText(/اعطای مهلت$/)).toBeNull();
  expect(screen.queryByText("ظرفیت و مهلت فرم تماس")).toBeNull();
  expect(apiGet).toHaveBeenCalledTimes(1);
});
test("late invoice data is discarded and failure leaves manual grant available", async () => {
  let resolve;
  apiGet.mockImplementation((url, config) =>
    url.endsWith("invoices")
      ? config.params.schoolId === 150
        ? new Promise((r) => {
            resolve = r;
          })
        : Promise.reject(new Error("offline"))
      : get(url),
  );
  renderPage();
  fireEvent.keyDown(screen.getByLabelText("مجموعه"), { key: "ArrowDown" });
  fireEvent.click(await screen.findByText("تغییر مجموعه"));
  await screen.findByText(/ماه را دستی/);
  expect(calls("invoices")[0][1].signal.aborted).toBe(true);
  await act(async () => resolve(await get("invoices")));
  expect(screen.queryByText("INV-1")).toBeNull();
  expect(screen.getByText("اعطای مهلت فرم")).toBeEnabled();
});
test("form revoke refreshes grace and preview independently", async () => {
  apiGet.mockImplementation((url) =>
    url.endsWith("form-grace") && !apiPost.mock.calls.length
      ? response([{ id: 12, period_start: "2026-12-22", expires_at: "2090-01-01" }])
      : get(url),
  );
  renderPage();
  fireEvent.click(await screen.findByText("لغو مهلت فرم"));
  await screen.findByText("مهلت فعالی وجود ندارد.");
  expect(apiPost).toHaveBeenCalledWith(expect.stringMatching(/form-grace\/12\/revoke$/), { schoolId: 150 });
  expect(calls("preview")).toHaveLength(2);
  expect(calls("call-access")).toHaveLength(1);
});
test("confirmed call revoke refetches backend status and retains revoked and expired history", async () => {
  const active = { id: 7, expires_at: "2090-01-01" };
  apiGet.mockImplementation((url) =>
    url.endsWith("call-access")
      ? list([
          {
            school_id: 150,
            is_restricted: true,
            callingAllowed: !apiPatch.mock.calls.length,
            activeOverride: apiPatch.mock.calls.length ? null : active,
            overrideHistory: [
              { ...active, revoked_at: "2026-01-01" },
              { id: 6, expires_at: "2020-01-01" },
            ],
          },
        ])
      : get(url),
  );
  renderPage();
  await screen.findByText(/مجاز تا/);
  window.confirm.mockReturnValueOnce(false);
  fireEvent.click(screen.getByText("لغو مهلت"));
  expect(apiPatch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("لغو مهلت"));
  await screen.findByText("تماس مسدود");
  fireEvent.click(screen.getByText("سوابق"));
  await screen.findByText("لغوشده");
  expect(screen.getByText("منقضی‌شده")).toBeInTheDocument();
});
test("403 redirects", async () => {
  apiGet.mockImplementation((url) =>
    url.endsWith("form-grace") ? Promise.reject({ response: { status: 403 } }) : get(url),
  );
  renderPage();
  await screen.findByText("عدم دسترسی");
});
test("invoice mismatch stays inline and successful grant refreshes the restriction", async () => {
  apiGet.mockImplementation((url) =>
    url.endsWith("call-access")
      ? list([
          {
            school_id: 150,
            invoice_id: 321,
            is_restricted: true,
            callingAllowed: apiPost.mock.calls.length === 2,
            activeOverride: apiPost.mock.calls.length === 2 ? { id: 91, expires_at: "2090-01-05" } : null,
          },
        ])
      : get(url),
  );
  apiPost.mockRejectedValueOnce({
    response: { status: 400, data: { message: "فاکتور متعلق به این مجموعه نیست" } },
  });
  renderPage();
  fireEvent.click(await screen.findByText("اعطای مهلت"));
  await screen.findByText(/اعطای مهلت تماس/);
  fireEvent.click(screen.getAllByText("انتخاب تاریخ").pop());
  fireEvent.change(document.querySelector("textarea"), { target: { value: "درخواست تمدید" } });
  fireEvent.click(screen.getAllByText("اعطای مهلت").pop());
  expect(await screen.findByText("فاکتور متعلق به این مجموعه نیست")).toHaveClass("invalid-feedback");
  fireEvent.change(screen.getByDisplayValue("321"), { target: { value: "322" } });
  fireEvent.click(screen.getAllByText("اعطای مهلت").pop());
  await screen.findByText(/مجاز تا/);
  expect(calls("call-access")).toHaveLength(2);
  expect(apiPost.mock.calls[1][1]).toMatchObject({ invoiceId: 322, schoolId: 150 });
});

test("manual form grace needs neither invoice permission and validates the trimmed reason", async () => {
  useAuth.mockReturnValue({
    user: { roles: ["super_manager"] },
    hasPermission: (p) => ["billing.call-access.index", "billing.auto-invoices.manage"].includes(p),
  });
  renderPage();
  await screen.findByText("مهلت فعالی وجود ندارد.");
  expect(calls("invoices")).toHaveLength(0);
  expect(calls("preview")).toHaveLength(0);
  fireEvent.change(screen.getByLabelText("ماه قرارداد"), { target: { value: "7" } });
  fireEvent.click(screen.getByText("انتخاب تاریخ"));
  const reason = screen.getByLabelText("دلیل مهلت فرم");
  fireEvent.change(reason, { target: { value: "  کم  " } });
  fireEvent.click(screen.getByText("اعطای مهلت فرم"));
  expect(apiPost).not.toHaveBeenCalled();
  expect(screen.getByText(/بین ۳ تا ۵۰۰/)).toBeInTheDocument();
  fireEvent.change(reason, { target: { value: "تمدید فرم" } });
  fireEvent.click(screen.getByText("اعطای مهلت فرم"));
  await waitFor(() => expect(calls("form-grace")).toHaveLength(2));
  expect(apiPost.mock.calls[0][1].jalaliMonth).toBe(7);
});
