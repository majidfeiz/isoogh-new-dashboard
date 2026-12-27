/* eslint-env jest */
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AllStudentsTab, StudentsTab } from "./SupportFormDetail.jsx";
import { attachSupportFormAdviserStudentsByTag, getSupportForm, getSupportFormAdvisers, getSupportFormAdviserStudents, getSupportFormAllStudents, setSupportFormAdviserStudentArchive } from "../../services/supportFormService.jsx";
import { apiGet } from "../../helpers/httpClient.jsx";

jest.mock("../../helpers/httpClient.jsx", () => ({ apiGet: jest.fn(), apiPost: jest.fn(), apiPatch: jest.fn(), apiDelete: jest.fn() }));
jest.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({
  user: { roles: [{ name: "manager" }] }, hasPermission: (permission) => permission === "support-forms.update",
}) }));
jest.mock("../../services/supportFormService.jsx", () => ({
  getSupportForm: jest.fn(), getSupportFormAdvisers: jest.fn(), getSupportFormAdviserStudents: jest.fn(), getSupportFormAllStudents: jest.fn(),
  setSupportFormAdviserStudentArchive: jest.fn(), attachSupportFormAdviserStudentsByTag: jest.fn(),
}));
jest.mock("../../components/Common/TableContainer", () => ({ columns, data }) => <table><tbody>
  {data.map((item) => <tr key={item.id}>{columns.map((column) => <td key={column.id}>
    {column.cell ? column.cell({ row: { original: item } }) : null}
  </td>)}</tr>)}
</tbody></table>);
jest.mock("../../components/Common/Paginations.jsx", () => () => null);
jest.mock("../../components/Common/DeleteModal.jsx", () => () => null);
jest.mock("react-select", () => ({ inputId, options = [], value, onChange, onInputChange, isDisabled, isLoading, isSearchable, menuPosition, menuPlacement, onMenuScrollToBottom }) => <div>{isSearchable && <input aria-label={`${inputId}-search`} onChange={(event) => onInputChange?.(event.target.value, { action: "input-change" })} />}<select
  aria-label={inputId}
  data-searchable={String(Boolean(isSearchable))}
  data-menu-position={menuPosition}
  data-menu-placement={menuPlacement}
  disabled={isDisabled}
  value={value?.value || ""}
  onChange={(event) => onChange(options.find((option) => option.value === event.target.value) || null)}
><option value="">{isLoading ? "در حال دریافت..." : "انتخاب"}</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>{onMenuScrollToBottom && <button type="button" aria-label={`${inputId}-load-more`} onClick={onMenuScrollToBottom}>بیشتر</button>}</div>);

beforeEach(() => jest.clearAllMocks());

test("adviser selector is searchable and loads matching advisers from the server", async () => {
  getSupportFormAdvisers
    .mockResolvedValueOnce({ items: [{ adviser_id: 15, adviser: { user: { name: "مشاور اول" } } }], pagination: { page: 1, lastPage: 2, total: 51 } })
    .mockResolvedValueOnce({ items: [{ adviser_id: 18, adviser: { user: { name: "مریم احمدی" } } }], pagination: { page: 1, lastPage: 1, total: 1 } });

  render(<StudentsTab formId="10" schoolId={8} />);
  const selector = await screen.findByLabelText("support-form-adviser-select");
  expect(selector).toHaveAttribute("data-searchable", "true");
  expect(selector).toHaveAttribute("data-menu-position", "fixed");
  expect(selector).toHaveAttribute("data-menu-placement", "auto");
  fireEvent.change(screen.getByLabelText("support-form-adviser-select-search"), { target: { value: "مریم" } });

  await waitFor(() => expect(getSupportFormAdvisers).toHaveBeenLastCalledWith("10", expect.objectContaining({ page: 1, limit: 50, search: "مریم" })));
  await waitFor(() => expect(within(selector).getByRole("option", { name: "مریم احمدی" })).toBeInTheDocument());
});

test("the visible students tab opens confirmation and archives the assignment ID", async () => {
  getSupportFormAdvisers.mockResolvedValue({ items: [{ adviser_id: 15, adviser: { user: { name: "مشاور" } } }] });
  getSupportFormAdviserStudents.mockResolvedValue({ items: [{ id: 501, student_id: 99, status: 1,
    is_archived: false, student: { user: { name: "دانش‌آموز" } } }], pagination: { page: 1, limit: 10, total: 1 } });
  setSupportFormAdviserStudentArchive.mockResolvedValue({ id: 501, is_archived: true, status: 1 });

  render(<StudentsTab formId="10" schoolId={8} />);
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: "15" } });
  const row = (await screen.findByText("دانش‌آموز")).closest("tr");
  expect(within(row).getByText("تماس موفق")).toBeInTheDocument();
  fireEvent.click(within((await screen.findByText("دانش‌آموز")).closest("tr")).getByRole("button", { name: "آرشیو" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "آرشیو" }));

  await waitFor(() => expect(setSupportFormAdviserStudentArchive).toHaveBeenCalledWith("10", "15", 501, 8, false));
  expect(getSupportFormAdviserStudents.mock.calls.at(-1)[2]).toEqual(expect.objectContaining({ archive: "all", page: 1 }));
});

test("fetches the form school before archiving when the tab opens without it", async () => {
  getSupportFormAdvisers.mockResolvedValue({ items: [{ adviser_id: 15, adviser: { user: { name: "مشاور" } } }] });
  getSupportFormAdviserStudents.mockResolvedValue({ items: [{ id: 501, student_id: 99, status: 0, is_archived: false }],
    pagination: { page: 1, limit: 10, total: 1 } });
  getSupportForm.mockResolvedValue({ school_id: 8 });
  setSupportFormAdviserStudentArchive.mockResolvedValue({ id: 501, is_archived: true });

  render(<StudentsTab formId="10" />);
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: "15" } });
  const row = (await screen.findByText("بدون وضعیت")).closest("tr");
  fireEvent.click(within(row).getByRole("button", { name: "آرشیو" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "آرشیو" }));

  await waitFor(() => expect(getSupportForm).toHaveBeenCalledWith("10"));
  expect(setSupportFormAdviserStudentArchive).toHaveBeenCalledWith("10", "15", 501, 8, false);
});

test("all students tab shows current status labels, filters and archives the selected assignment", async () => {
  getSupportFormAllStudents.mockResolvedValue({ items: [{ id: 501, adviser_id: 15, student_id: 99,
    status: 2, is_archived: false, student: { user: { name: "دانش‌آموز" } } }],
    pagination: { page: 1, limit: 10, total: 1 } });
  setSupportFormAdviserStudentArchive.mockResolvedValue({ id: 501, is_archived: true, status: 2 });

  render(<AllStudentsTab formId="10" schoolId={8} />);
  const row = (await screen.findByText("دانش‌آموز")).closest("tr");
  expect(within(row).getByText("ناقص")).toBeInTheDocument();
  const filters = screen.getAllByRole("combobox");
  fireEvent.change(filters[0], { target: { value: "2" } });
  fireEvent.change(filters[1], { target: { value: "active" } });
  await waitFor(() => expect(getSupportFormAllStudents.mock.calls.at(-1)[1])
    .toEqual(expect.objectContaining({ page: 1, status: "2", archive: "active" })));

  fireEvent.click(within((await screen.findByText("دانش‌آموز")).closest("tr")).getByRole("button", { name: "آرشیو" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "آرشیو" }));
  await waitFor(() => expect(setSupportFormAdviserStudentArchive).toHaveBeenCalledWith("10", 15, 501, 8, false));
});

test("incomplete calls tab requests status 2 and archives without changing call status", async () => {
  getSupportFormAllStudents.mockResolvedValue({ items: [{ id: 503, adviser_id: 17, status: 2,
    is_archived: false, student: { user: { name: "تماس ناقص" } } }],
    pagination: { page: 1, limit: 10, total: 1 } });
  setSupportFormAdviserStudentArchive.mockResolvedValue({ id: 503, status: 2, is_archived: true });

  render(<AllStudentsTab formId="10" schoolId={8} incompleteOnly />);
  const row = (await screen.findByText("تماس ناقص")).closest("tr");
  expect(within(row).getByText("ناقص")).toBeInTheDocument();
  expect(screen.queryByText("همه وضعیت‌ها")).not.toBeInTheDocument();
  expect(getSupportFormAllStudents.mock.calls[0][1]).toEqual(expect.objectContaining({ status: 2, archive: "all" }));

  fireEvent.click(within(row).getByRole("button", { name: "آرشیو" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "آرشیو" }));
  await waitFor(() => expect(setSupportFormAdviserStudentArchive).toHaveBeenCalledWith("10", 17, 503, 8, false));
  expect(getSupportFormAllStudents.mock.calls.at(-1)[1].status).toBe(2);
});

test("loads scoped root tags once and renders a searchable selector", async () => {
  getSupportFormAdvisers.mockResolvedValue({ items: [{ adviser_id: 15, adviser: { user: { name: "مشاور" } } }] });
  getSupportFormAdviserStudents.mockResolvedValue({ items: [], pagination: { page: 1, limit: 10, total: 0 } });
  apiGet.mockResolvedValue({ data: { data: { items: [{ id: 71, name: "پیگیری ویژه" }], meta: { page: 1, limit: 200, total: 1, lastPage: 1 } } } });

  render(<StudentsTab formId="10" schoolId={8} />);
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: "15" } });
  fireEvent.click(await screen.findByRole("button", { name: "افزودن با تگ" }));

  const tagSelect = await screen.findByLabelText("support-form-parent-tag");
  await waitFor(() => expect(tagSelect).not.toBeDisabled());
  expect(tagSelect).toHaveAttribute("data-searchable", "true");
  expect(within(tagSelect).getByRole("option", { name: "پیگیری ویژه" })).toBeInTheDocument();
  expect(apiGet).toHaveBeenCalledWith(expect.stringMatching(/\/parent-tags$/), { params: expect.objectContaining({ page: 1, limit: 200, schoolId: 8, rootOnly: 1 }) });
});

test("appends the next tag page when the selector reaches its end", async () => {
  getSupportFormAdvisers.mockResolvedValue({ items: [{ adviser_id: 15, adviser: { user: { name: "مشاور" } } }] });
  getSupportFormAdviserStudents.mockResolvedValue({ items: [], pagination: { page: 1, limit: 10, total: 0 } });
  apiGet
    .mockResolvedValueOnce({ data: { data: { items: [{ id: 71, name: "تگ صفحه اول" }], meta: { page: 1, limit: 200, total: 201, lastPage: 2 } } } })
    .mockResolvedValueOnce({ data: { data: { items: [{ id: 72, name: "تگ صفحه دوم" }], meta: { page: 2, limit: 200, total: 201, lastPage: 2 } } } });

  render(<StudentsTab formId="10" schoolId={8} />);
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: "15" } });
  fireEvent.click(await screen.findByRole("button", { name: "افزودن با تگ" }));
  const tagSelect = await screen.findByLabelText("support-form-parent-tag");
  await waitFor(() => expect(within(tagSelect).getByRole("option", { name: "تگ صفحه اول" })).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "support-form-parent-tag-load-more" }));

  await waitFor(() => expect(within(tagSelect).getByRole("option", { name: "تگ صفحه دوم" })).toBeInTheDocument());
  expect(apiGet).toHaveBeenLastCalledWith(expect.stringMatching(/\/parent-tags$/), { params: expect.objectContaining({ page: 2, limit: 200, schoolId: 8, rootOnly: 1 }) });
});

test("requires a child tag when the selected root has children and sends the exact tag payload", async () => {
  getSupportFormAdvisers.mockResolvedValue({ items: [{ adviser_id: 18, adviser: { user: { name: "مشاور" } } }] });
  getSupportFormAdviserStudents.mockResolvedValue({ items: [], pagination: { page: 1, limit: 10, total: 0 } });
  attachSupportFormAdviserStudentsByTag.mockResolvedValue({ data: { added: 2, skipped: 0, matched: 2 } });
  apiGet
    .mockResolvedValueOnce({ data: { data: { items: [{ id: 71, name: "سرتگ" }], meta: { page: 1, lastPage: 1 } } } })
    .mockResolvedValueOnce({ data: { data: { items: [{ id: 72, name: "زیرتگ" }], meta: { page: 1, lastPage: 1 } } } });

  render(<StudentsTab formId="2844" schoolId={8} />);
  fireEvent.change(await screen.findByLabelText("support-form-adviser-select"), { target: { value: "18" } });
  fireEvent.click(await screen.findByRole("button", { name: "افزودن با تگ" }));
  fireEvent.change(await screen.findByLabelText("support-form-parent-tag"), { target: { value: "71" } });
  await waitFor(() => expect(within(screen.getByLabelText("support-form-child-tag")).getByRole("option", { name: "زیرتگ" })).toBeInTheDocument());
  expect(screen.getByRole("button", { name: "افزودن" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("support-form-child-tag"), { target: { value: "72" } });
  fireEvent.click(screen.getByRole("button", { name: "افزودن" }));

  await waitFor(() => expect(attachSupportFormAdviserStudentsByTag).toHaveBeenCalledWith("2844", "18", { tagId: 71, subTagId: 72 }));
  expect(await screen.findByText(/۲ دانش‌آموز اضافه شد/)).toBeInTheDocument();
});

test.each([
  [
    {
      code: "MONTHLY_STUDENT_LIMIT",
      capacity: 200,
      activeCount: 190,
      requested: 32,
      existingStudents: 2,
      newStudents: 30,
      remainingCapacity: 10,
      projected: 220,
      overCapacityBy: 20,
    },
    /مصرف یکتا 190.*آزاد 10.*32.*ماه 2.*جدید 30.*220.*مازاد 20/,
  ],
  [{ code: "MONTHLY_ADVISER_LIMIT", requested: 52, additionalAdvisers: 2 }, /مشاوران یکتای.*52.*کسری کل 2/],
])("tag conflict keeps selection and renders once for %j", async (details, expected) => {
  getSupportFormAdvisers.mockResolvedValue({
    items: [{ adviser_id: 18, adviser: { user: { name: "مشاور" } } }],
  })
  getSupportFormAdviserStudents.mockResolvedValue({ items: [], pagination: { page: 1, limit: 10, total: 0 } })
  apiGet
    .mockResolvedValueOnce({
      data: { data: { items: [{ id: 71, name: "تگ بزرگ" }], meta: { page: 1, lastPage: 1 } } },
    })
    .mockResolvedValueOnce({ data: { data: { items: [], meta: { page: 1, lastPage: 1 } } } })
  attachSupportFormAdviserStudentsByTag.mockRejectedValueOnce({
    response: {
      status: 409,
      data: { ...details, caseId: 35, period: "دی ۱۴۰۵", message: "هیچ‌کس اضافه نشد." },
    },
  })
  render(<StudentsTab formId="2844" schoolId={8} />)
  fireEvent.change(await screen.findByLabelText("support-form-adviser-select"), { target: { value: "18" } })
  fireEvent.click(await screen.findByRole("button", { name: "افزودن با تگ" }))
  await screen.findByText("تگ بزرگ")
  const field = screen.getByLabelText("support-form-parent-tag")
  fireEvent.change(field, { target: { value: "71" } })
  await waitFor(() => expect(screen.getByRole("button", { name: "افزودن" })).toBeEnabled())
  fireEvent.click(screen.getByRole("button", { name: "افزودن" }))
  const result = await screen.findByText(/هیچ‌کس اضافه نشد.*دی ۱۴۰۵.*کد پیگیری 35/)
  expect(result.textContent).toMatch(expected)
  expect(result.textContent).not.toMatch(/undefined|NaN/)
  expect(field).toHaveValue("71")
  expect(attachSupportFormAdviserStudentsByTag).toHaveBeenCalledTimes(1)
})
