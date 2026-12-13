import { SearchableSchoolSelect } from "../../components/Common/SchoolSelect.jsx";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactSelect from "react-select";
import { Alert, Button, Card, CardBody, CardHeader, Col, Label, Row } from "reactstrap";
import { useNavigate } from "react-router-dom";
import Breadcrumbs from "../../components/Common/Breadcrumb";
import TableContainer from "../../components/Common/TableContainer";
import Paginations from "../../components/Common/Paginations.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { deleteDataManager, getDataManagers } from "../../services/dataManagerService.jsx";
import { getSchools } from "../../services/schoolService.jsx";

const userSchools = (user) => {
  const candidates = [user?.schools, user?.managedSchools, user?.manager?.schools, user?.dataManager?.schools].find(Array.isArray) || [];
  if (candidates.length) return candidates;
  const school = user?.school || user?.manager?.school || user?.dataManager?.school;
  const schoolId = user?.schoolId ?? user?.school_id ?? school?.id;
  return schoolId ? [{ ...(school || {}), id: schoolId, name: school?.name || user?.schoolName || user?.school_name || "مجموعه من" }] : [];
};

const Select = (props) => (
  <ReactSelect
    {...props}
    menuPosition="fixed"
    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
    styles={{
      ...props.styles,
      menuPortal: (base) => ({ ...base, zIndex: 1055 }),
      menu: (base) => ({ ...base, zIndex: 1055 }),
    }}
  />
);

const errorMessage = (error, fallback) => {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.join("، ");
  return message || error?.response?.data?.error || error?.message || fallback;
};

export default function DataManagerList() {
  const navigate = useNavigate();
  const { user, selectedSchoolId, setSelectedSchoolId, hasPermission } = useAuth();
  const [result, setResult] = useState({ items: [], pagination: { page: 1, limit: 10, total: 0, lastPage: 1 } });
  const [loading, setLoading] = useState(false);
  const [schools, setSchools] = useState([]);
  const [schoolsLoading, setSchoolsLoading] = useState(false);
  const [error, setError] = useState("");
  const searchTimer = useRef(null);
  const listRequest = useRef(null);
  const canListSchools = hasPermission("schools.index");
  const loadSchools = useCallback(async (search = "") => {
    setSchoolsLoading(true); setError("");
    try {
      const items = canListSchools ? (await getSchools({ page: 1, limit: 100, search, sortBy: "name", sortOrder: "ASC" })).items : userSchools(user);
      setSchools((current) => [...current, ...items].filter((item, index, list) => item?.id != null && list.findIndex((candidate) => String(candidate.id) === String(item.id)) === index));
      if (!selectedSchoolId && items.length === 1) setSelectedSchoolId(String(items[0].id));
    } catch (caught) { setError(caught?.response?.data?.message || "دریافت مجموعه‌ها ناموفق بود."); }
    finally { setSchoolsLoading(false); }
  }, [canListSchools, selectedSchoolId, setSelectedSchoolId, user]);
  useEffect(() => { loadSchools(); return () => clearTimeout(searchTimer.current); }, [loadSchools]);
  const load = useCallback(async (page = 1) => {
    listRequest.current?.abort();
    if (!selectedSchoolId) { setResult({ items: [], pagination: { page: 1, limit: 10, total: 0, lastPage: 1 } }); return; }
    const controller = new AbortController();
    listRequest.current = controller;
    setLoading(true); setError("");
    try { setResult(await getDataManagers({ schoolId: selectedSchoolId, page, limit: 10, signal: controller.signal })); }
    catch (caught) {
      if (caught?.name === "CanceledError" || caught?.name === "AbortError" || controller.signal.aborted) return;
      setError(errorMessage(caught, "دریافت مدیران داده ناموفق بود."));
      setResult({ items: [], pagination: { page: 1, limit: 10, total: 0, lastPage: 1 } });
    } finally { if (listRequest.current === controller) { listRequest.current = null; setLoading(false); } }
  }, [selectedSchoolId]);
  useEffect(() => { load(1); return () => listRequest.current?.abort(); }, [load]);
  const changeSchool = (option) => {
    listRequest.current?.abort();
    setError("");
    setResult({ items: [], pagination: { page: 1, limit: 10, total: 0, lastPage: 1 } });
    setSelectedSchoolId(option?.value || "");
  };
  const remove = useCallback(async (id) => { if (!window.confirm("آیا از حذف این مدیر داده مطمئن هستید؟")) return; await deleteDataManager(id, selectedSchoolId); await load(result.pagination.page); }, [load, result.pagination.page, selectedSchoolId]);
  const columns = useMemo(() => [
    { header: "شناسه", accessorKey: "id" },
    { header: "کاربر", accessorFn: (row) => row.user?.name || row.user?.fullName || row.user?.username || row.userName || row.user_name || row.userId || row.user_id || "—" },
    { header: "مجموعه", accessorFn: (row) => row.school?.name || row.schoolName || row.schoolId || row.school_id || "—" },
    { id: "actions", header: "عملیات", cell: ({ row }) => <div className="d-flex gap-2">{hasPermission("data-managers.show") && <Button size="sm" onClick={() => navigate(`/data-managers/${row.original.id}`)}>جزئیات</Button>}{hasPermission("data-managers.update") && <Button size="sm" color="warning" onClick={() => navigate(`/data-managers/${row.original.id}/edit`)}>ویرایش</Button>}{hasPermission("data-managers.delete") && <Button size="sm" color="danger" onClick={() => remove(row.original.id)}>حذف</Button>}</div> },
  ], [hasPermission, navigate, remove]);
  const schoolOptions = schools.map((school) => ({ value: String(school.id), label: school.name || school.title || school.code || `مجموعه ${school.id}` }));
  const searchSchools = (value, action) => { if (action.action !== "input-change" || !canListSchools) return value; clearTimeout(searchTimer.current); searchTimer.current = setTimeout(() => loadSchools(value.trim()), 350); return value; };
  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="مدیریت مجموعه" breadcrumbItem="مدیران داده"/><Row><Col><Card><CardHeader className="d-flex flex-wrap justify-content-between gap-2"><h4 className="mb-0">مدیران داده</h4>{hasPermission("data-managers.create") && <Button color="primary" onClick={() => navigate("/data-managers/create")}>افزودن مدیر داده</Button>}</CardHeader><CardBody>{error && <Alert color="danger">{error}</Alert>}<Row className="mb-4"><Col lg={5}><Label htmlFor="data-managers-school">مجموعه فعال</Label><SearchableSchoolSelect inputId="data-managers-school" isRtl isSearchable isClearable isLoading={schoolsLoading} options={schoolOptions} value={schoolOptions.find((option) => option.value === String(selectedSchoolId)) || null} placeholder="نام یا شناسه مجموعه را جستجو و انتخاب کنید" noOptionsMessage={() => "مجموعه‌ای در دسترس نیست"} loadingMessage={() => "در حال دریافت مجموعه‌ها…"} filterOption={canListSchools ? () => true : undefined} onInputChange={searchSchools} onChange={changeSchool}/></Col></Row>{!selectedSchoolId ? <Alert color="info" className="mb-0">برای مشاهده کاربران و مدیران داده، یک مجموعه را انتخاب کنید.</Alert> : <><TableContainer columns={columns} data={result.items} isGlobalFilter={false} isPagination={false} isLoading={loading}/>{!loading && !result.items.length && <div className="text-center text-muted py-4">برای این مجموعه مدیر داده‌ای ثبت نشده است.</div>}<Paginations perPageData={result.pagination.limit} data={result.items} totalRecords={result.pagination.total} currentPage={result.pagination.page} setCurrentPage={load}/></>}</CardBody></Card></Col></Row></div></div>;
}
