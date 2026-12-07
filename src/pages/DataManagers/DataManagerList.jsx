import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, CardBody, CardHeader, Col, Row } from "reactstrap";
import { useNavigate } from "react-router-dom";
import Breadcrumbs from "../../components/Common/Breadcrumb";
import TableContainer from "../../components/Common/TableContainer";
import Paginations from "../../components/Common/Paginations.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { deleteDataManager, getDataManagers } from "../../services/dataManagerService.jsx";

export default function DataManagerList() {
  const navigate = useNavigate();
  const { selectedSchoolId, hasPermission } = useAuth();
  const [result, setResult] = useState({ items: [], pagination: { page: 1, limit: 10, total: 0, lastPage: 1 } });
  const [loading, setLoading] = useState(false);
  const load = useCallback(async (page = 1) => { if (!selectedSchoolId) return; setLoading(true); try { setResult(await getDataManagers({ schoolId: selectedSchoolId, page, limit: 10 })); } finally { setLoading(false); } }, [selectedSchoolId]);
  useEffect(() => { load(); }, [load]);
  const remove = useCallback(async (id) => { if (!window.confirm("آیا از حذف این مدیر داده مطمئن هستید؟")) return; await deleteDataManager(id, selectedSchoolId); await load(result.pagination.page); }, [load, result.pagination.page, selectedSchoolId]);
  const columns = useMemo(() => [
    { header: "شناسه", accessorKey: "id" },
    { header: "کاربر", accessorFn: (row) => row.user?.name || row.user?.fullName || row.userId || row.user_id || "—" },
    { header: "مجموعه", accessorFn: (row) => row.school?.name || row.schoolName || row.schoolId || row.school_id || "—" },
    { id: "actions", header: "عملیات", cell: ({ row }) => <div className="d-flex gap-2">{hasPermission("data-managers.show") && <Button size="sm" onClick={() => navigate(`/data-managers/${row.original.id}`)}>جزئیات</Button>}{hasPermission("data-managers.update") && <Button size="sm" color="warning" onClick={() => navigate(`/data-managers/${row.original.id}/edit`)}>ویرایش</Button>}{hasPermission("data-managers.delete") && <Button size="sm" color="danger" onClick={() => remove(row.original.id)}>حذف</Button>}</div> },
  ], [hasPermission, navigate, remove]);
  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="مدیریت مجموعه" breadcrumbItem="مدیران داده"/><Row><Col><Card><CardHeader className="d-flex justify-content-between"><h4 className="mb-0">مدیران داده</h4>{hasPermission("data-managers.create") && <Button color="primary" onClick={() => navigate("/data-managers/create")}>افزودن مدیر داده</Button>}</CardHeader><CardBody>{!selectedSchoolId ? <div className="text-warning">ابتدا مجموعه فعال را انتخاب کنید.</div> : <><TableContainer columns={columns} data={result.items} isGlobalFilter={false} isPagination={false} isLoading={loading}/><Paginations perPageData={result.pagination.limit} data={result.items} totalRecords={result.pagination.total} currentPage={result.pagination.page} setCurrentPage={load}/></>}</CardBody></Card></Col></Row></div></div>;
}
