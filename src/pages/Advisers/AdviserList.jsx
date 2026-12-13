import SchoolSelect from "../../components/Common/SchoolSelect.jsx";
// src/pages/Advisers/AdviserList.jsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { useListState } from "../../hooks/useListState";
import {
  Badge,
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Form,
  Input,
  InputGroup,
  InputGroupText,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Progress,
  Row,
  Spinner,
} from "reactstrap";
import Breadcrumbs from "../../components/Common/Breadcrumb";
import TableContainer from "../../components/Common/TableContainer";
import Paginations from "../../components/Common/Paginations.jsx";
import { getAdvisers, syncAdviserGrades, updateAdviserAccountStatus } from "../../services/adviserService.jsx";
import { updateAdviserSuperStatus } from "../../services/adviserService.jsx";
import { getGrades } from "../../services/gradeService.jsx";
import { getSchools } from "../../services/schoolService.jsx";
import { API_ROUTES, getApiUrl } from "../../helpers/apiRoutes.jsx";
import { getAccessToken } from "../../helpers/authStorage.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { toast } from "react-toastify";
import AdviserRowActions from "./AdviserRowActions.jsx";
import AdviserSubordinatesModal from "./AdviserSubordinatesModal.jsx";
import AdviserCreateImportModal from "./AdviserCreateImportModal.jsx";
import { adviserAccountActive, adviserAccountErrorMessage, INACTIVE_CONFIRMATION, withAdviserAccountStatus } from "./adviserAccountStatusUtils.js";

/**
 * @typedef {Object} AdviserListItem
 * @property {string|null} created_at
 * @property {string|null} created_at_jalali
 */

/** @param {AdviserListItem} adviser */
export const renderAdviserCreatedAt = (adviser) => adviser?.created_at_jalali?.trim() || "—";

const AdviserList = () => {
  document.title = "مشاوران | داشبورد آیسوق";
  const navigate = useNavigate();
  const auth = useAuth?.();

  const { saved, saveState } = useListState("advisers");

  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    total: 0,
    lastPage: 1,
  });
  const [filters, setFilters] = useState(
    { code: "", name: "", username: "", phone: "", schoolId: "", parentId: "", isSuper: "", gradeId: "", ...(saved?.filters ?? {}) }
  );

  const [allGrades, setAllGrades] = useState([]);
  const [schools, setSchools] = useState([]);
  const [schoolsLoading, setSchoolsLoading] = useState(false);
  const [gradeModal, setGradeModal] = useState(false);
  const [modalAdviser, setModalAdviser] = useState(null);
  const [modalSelectedIds, setModalSelectedIds] = useState([]);
  const [modalSaving, setModalSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportProgress, setExportProgress] = useState(null);
  const [sorting, setSorting] = useState(saved?.sorting ?? [{ id: "id", desc: true }]);
  const [sort, setSort] = useState(saved?.sort ?? { by: "id", order: "DESC" });
  const initialPageRef = useRef(saved?.page ?? 1);
  const approxTotalRef = useRef(null);
  const superMutationRef = useRef(new Set());
  const [superMutationIds, setSuperMutationIds] = useState({});
  const [accountMutationIds, setAccountMutationIds] = useState({});
  const [mutationError, setMutationError] = useState("");
  const [subordinatesAdviser, setSubordinatesAdviser] = useState(null);
  const [createImportModal, setCreateImportModal] = useState(false);
  const [createImportMode, setCreateImportMode] = useState("register");
  const canCreate = auth?.hasPermission?.("advisers.create") === true;
  const canShow = auth?.hasPermission?.("advisers.show") === true;
  const canUpdate = auth?.hasPermission?.("advisers.update") === true;
  const isAdminLike = useMemo(() => (auth?.user?.roles || []).some((role) => {
    const name = (typeof role === "string" ? role : role?.name || role?.label || "").toLowerCase();
    return ["admin", "super_admin", "super-admin", "super admin"].includes(name);
  }), [auth?.user?.roles]);
  const managerAutoSchool = !isAdminLike && schools.length === 1 ? schools[0] : null;
  const selectedSchool = useMemo(
    () => schools.find((school) => String(school.id) === String(filters.schoolId)),
    [schools, filters.schoolId]
  );

  const openCreateImport = (mode) => {
    setCreateImportMode(mode);
    setCreateImportModal(true);
  };

  const buildSearchQuery = useCallback((currentFilters) => {
    return [currentFilters.code, currentFilters.name, currentFilters.username, currentFilters.phone]
      .filter(Boolean)
      .map((v) => v.toString().trim())
      .filter(Boolean)
      .join(" ");
  }, []);

  const parseParentId = useCallback((value) => {
    if (value === null || value === undefined || value === "") return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
  }, []);

  const parseIsSuper = useCallback((value) => {
    if (value === "" || value === null || value === undefined) return undefined;
    return value === "1" || value === true || value === "true";
  }, []);

  const fetchData = useCallback(
    async (page = 1, currentFilters = {}, currentSort = sort) => {
      setLoading(true);
      try {
        const searchQuery = buildSearchQuery(currentFilters);
        const res = await getAdvisers({
          page,
          limit: meta.limit,
          search: searchQuery,
          sortBy: currentSort?.by,
          sortOrder: currentSort?.order,
          parentId: parseParentId(currentFilters.parentId),
          isSuper: parseIsSuper(currentFilters.isSuper),
          gradeId: currentFilters.gradeId ? Number(currentFilters.gradeId) : undefined,
          schoolId: currentFilters.schoolId || undefined,
        });

        setData(res.items || []);
        setMeta(
          res.pagination || {
            page,
            limit: meta.limit,
            total: 0,
            lastPage: 1,
          }
        );
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error("خطا در دریافت مشاوران", e);
        setData([]);
        setMeta((prev) => ({ ...prev, total: 0 }));
      } finally {
        setLoading(false);
      }
    },
    [meta.limit, buildSearchQuery, sort, parseParentId, parseIsSuper]
  );

  useEffect(() => {
    const page = initialPageRef.current;
    initialPageRef.current = 1;
    fetchData(page, filters, sort);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchData, sort]);

  useEffect(() => {
    getGrades({ page: 1, limit: 200 })
      .then((res) => setAllGrades(res.items || []))
      .catch(() => setAllGrades([]));
  }, []);

  useEffect(() => {
    if (!auth?.user) return undefined;
    let active = true;
    setSchoolsLoading(true);
    getSchools(isAdminLike ? { limit: 500, sortBy: "name", sortOrder: "ASC" } : { managerId: auth.user.id, limit: 200, sortBy: "name", sortOrder: "ASC" })
      .then((result) => {
        if (!active) return;
        const nextSchools = result.items || [];
        setSchools(nextSchools);
      })
      .catch(() => { if (active) setSchools([]); })
      .finally(() => { if (active) setSchoolsLoading(false); });
    return () => { active = false; };
  }, [auth?.user?.id, isAdminLike]);

  useEffect(() => {
    if (!managerAutoSchool || filters.schoolId) return;
    const nextFilters = { ...filters, schoolId: String(managerAutoSchool.id) };
    setFilters(nextFilters);
    saveState({ page: 1, filters: nextFilters, sort, sorting });
    fetchData(1, nextFilters, sort);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [managerAutoSchool?.id]);

  const openGradeModal = useCallback((adviser) => {
    setModalAdviser(adviser);
    setModalSelectedIds((adviser.grades || []).map((g) => Number(g.id)));
    setGradeModal(true);
  }, []);

  const toggleGradeSelection = useCallback((gradeId) => {
    setModalSelectedIds((prev) =>
      prev.includes(gradeId) ? prev.filter((id) => id !== gradeId) : [...prev, gradeId]
    );
  }, []);

  const handleSaveGrades = useCallback(async () => {
    if (!modalAdviser) return;
    setModalSaving(true);
    try {
      await syncAdviserGrades(modalAdviser.id, modalSelectedIds);
      setData((prev) =>
        prev.map((row) =>
          row.id === modalAdviser.id
            ? { ...row, grades: allGrades.filter((g) => modalSelectedIds.includes(Number(g.id))) }
            : row
        )
      );
      setGradeModal(false);
    } finally {
      setModalSaving(false);
    }
  }, [modalAdviser, modalSelectedIds, allGrades]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (name === "schoolId") {
      setSubordinatesAdviser(null);
      setMeta((current) => ({ ...current, page: 1 }));
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    saveState({ page: 1, filters, sort, sorting });
    fetchData(1, filters, sort);
  };

  const handleResetFilters = () => {
    const reset = {
      code: "",
      name: "",
      username: "",
      phone: "",
      schoolId: managerAutoSchool ? String(managerAutoSchool.id) : "",
      parentId: "",
      isSuper: "",
      gradeId: "",
    };
    setFilters(reset);
    saveState({ page: 1, filters: reset, sort, sorting });
    fetchData(1, reset, sort);
  };

  const handleSuperStatus = useCallback(async (adviser, nextIsSuper) => {
    if (!filters.schoolId || superMutationRef.current.has(adviser.id)) return;
    const confirmed = window.confirm(nextIsSuper ? "این مشاور به سرمشاور تبدیل شود؟" : "سرمشاوری این مشاور لغو شود؟");
    if (!confirmed) return;
    superMutationRef.current.add(adviser.id);
    setSuperMutationIds((current) => ({ ...current, [adviser.id]: true }));
    setMutationError("");
    try {
      await updateAdviserSuperStatus(adviser.id, { schoolId: filters.schoolId, isSuper: nextIsSuper });
      toast.success(nextIsSuper ? "مشاور به سرمشاور تبدیل شد" : "سرمشاوری لغو شد");
      await fetchData(meta.page, filters, sort);
    } catch (error) {
      const message = error?.response?.data?.message || error?.response?.data?.error || "تغییر وضعیت سرمشاور انجام نشد.";
      const normalized = Array.isArray(message) ? message.join("، ") : message;
      setMutationError(!nextIsSuper && error?.response?.status === 400 ? `${normalized} ابتدا از بخش «زیرمجموعه‌ها» همه مشاوران متصل را جدا کنید.` : normalized);
    } finally {
      superMutationRef.current.delete(adviser.id);
      setSuperMutationIds((current) => ({ ...current, [adviser.id]: false }));
    }
  }, [filters, meta.page, sort, fetchData]);

  const handleAccountStatus = useCallback(async (adviser, nextIsActive) => {
    if (!filters.schoolId || accountMutationIds[adviser.id]) return;
    if (!nextIsActive && !window.confirm(INACTIVE_CONFIRMATION)) return;
    const previous = adviser;
    setAccountMutationIds((current) => ({ ...current, [adviser.id]: true }));
    setMutationError("");
    setData((current) => current.map((item) => item.id === adviser.id ? withAdviserAccountStatus(item, filters.schoolId, nextIsActive) : item));
    try {
      await updateAdviserAccountStatus(adviser.id, { schoolId: filters.schoolId, isActive: nextIsActive });
      toast.success(nextIsActive ? "حساب مشاور در این مجموعه فعال شد." : "حساب مشاور در این مجموعه غیرفعال شد.");
    } catch (error) {
      setData((current) => current.map((item) => item.id === adviser.id ? previous : item));
      setMutationError(adviserAccountErrorMessage(error));
    } finally {
      setAccountMutationIds((current) => ({ ...current, [adviser.id]: false }));
    }
  }, [accountMutationIds, filters.schoolId]);

  const handlePageChange = (page) => {
    saveState({ page, filters, sort, sorting });
    fetchData(page, filters, sort);
  };

  const handleExport = async () => {
    const searchQuery = buildSearchQuery(filters);
    const parentId = parseParentId(filters.parentId);
    const isSuper = parseIsSuper(filters.isSuper);
    const gradeId = filters.gradeId ? Number(filters.gradeId) : undefined;
    const limit =
      meta?.total && meta.total > 0
        ? Math.min(meta.total, 300000)
        : meta.limit || 1000;

    setExportLoading(true);
    setExportProgress(0);
    approxTotalRef.current = null;
    try {
      const params = new URLSearchParams();
      params.append("page", "1");
      params.append("limit", String(limit));
      if (sort?.by) params.append("sortBy", sort.by);
      if (sort?.order) params.append("sortOrder", sort.order);
      if (searchQuery) params.append("search", searchQuery);
      if (parentId !== undefined) params.append("parentId", String(parentId));
      if (isSuper !== undefined) params.append("isSuper", isSuper ? "true" : "false");
      if (gradeId !== undefined) params.append("gradeId", String(gradeId));
      if (filters.schoolId) params.append("schoolId", String(filters.schoolId));

      const url = `${getApiUrl(API_ROUTES.advisers.export)}?${params.toString()}`;
      const token = getAccessToken();
      const res = await fetch(url, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok || !res.body) {
        const txt = await res.text();
        throw new Error(txt || "خطا در خروجی گرفتن مشاوران");
      }

      const approxHeader =
        res.headers.get("X-Approx-Content-Length") ||
        res.headers.get("x-approx-content-length") ||
        res.headers.get("Content-Length");
      const approxTotal = approxHeader ? Number(approxHeader) : 0;
      if (approxTotal > 0) {
        approxTotalRef.current = approxTotal;
        setExportProgress(1);
      }

      const reader = res.body.getReader();
      const chunks = [];
      let loaded = 0;
      let headerBytes = 0;
      let rowsSeen = 0;
      const decoder = new TextDecoder("utf-8");
      let carry = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkSize = value?.byteLength ?? value?.length ?? 0;
        if (chunkSize > 0) {
          chunks.push(value);
          loaded += chunkSize;

          const chunkText = carry + decoder.decode(value, { stream: true });
          const parts = chunkText.split("\n");
          carry = parts.pop() || "";

          parts.forEach((line) => {
            const trimmed = line.trim();
            if (!trimmed) return;
            if (headerBytes === 0) {
              headerBytes = line.length + 1;
            } else {
              rowsSeen += 1;
            }
          });

          const approx =
            approxTotalRef.current ||
            (rowsSeen > 0
              ? Math.round(
                  headerBytes +
                    ((loaded - headerBytes) / Math.max(rowsSeen, 1)) * limit
                )
              : 0);

          if (approx > 0) {
            const percent = Math.min(99, Math.round((loaded / approx) * 100));
            setExportProgress(percent);
          } else {
            setExportProgress(null);
          }
        }
      }

      const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
      const csvBlob = new Blob([bom, ...chunks], {
        type: "text/csv;charset=utf-8;",
      });

      const urlObject = window.URL.createObjectURL(csvBlob);
      const link = document.createElement("a");
      link.href = urlObject;
      const stamp = new Date()
        .toISOString()
        .replace(/[-:]/g, "")
        .slice(0, 15);
      link.setAttribute("download", `advisers-${stamp}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(urlObject);
      setExportProgress(100);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("خطا در خروجی گرفتن مشاوران", e);
    } finally {
      setTimeout(() => {
        setExportProgress(null);
        approxTotalRef.current = null;
      }, 1000);
      setExportLoading(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: "id",
        header: "ID",
        accessorKey: "id",
        enableColumnFilter: false,
        enableSorting: true,
        cell: (info) => info.getValue(),
      },
      {
        id: "code",
        header: "کد مشاور",
        accessorKey: "code",
        enableColumnFilter: false,
        enableSorting: true,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "name",
        header: "نام",
        accessorFn: (row) => row?.user?.name || row?.name,
        enableColumnFilter: false,
        enableSorting: true,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "username",
        header: "نام کاربری",
        accessorFn: (row) => row?.user?.username || row?.username,
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "phone",
        header: "موبایل",
        accessorFn: (row) => row?.user?.phone || row?.phone,
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "is_super",
        header: "نوع مشاور",
        accessorKey: "is_super",
        enableColumnFilter: false,
        enableSorting: true,
        cell: (info) => {
          const value = info.getValue();
          const isSuper = value === true || value === 1 || value === "1" || value === "true";
          return (
            <Badge color={isSuper ? "primary" : "secondary"}>
              {isSuper ? "سرمشاور" : "مشاور"}
            </Badge>
          );
        },
      },
      {
        id: "parent_id",
        header: "سر مشاور مرتبط",
        accessorFn: (row) => row?.parent ?? row?.parent_id ?? row?.parentId,
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => {
          const value = info.getValue();
          if (!value) return "-";
          if (typeof value === "object") {
            const name = value.name || value?.user?.name;
            const code = value.code;
            const id = value.id;
            const parts = [name, code ? `(${code})` : null].filter(Boolean);
            if (parts.length) return parts.join(" ");
            return id ?? "-";
          }
          return value || "-";
        },
      },
      {
        id: "user_id",
        header: "شناسه کاربر",
        accessorFn: (row) => row?.user_id ?? row?.userId ?? row?.user?.id,
        enableColumnFilter: false,
        enableSorting: true,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "schools",
        header: "مجموعه‌ها",
        accessorFn: (row) =>
          (row?.schools || [])
            .map((s) => s?.name || s?.code || "")
            .filter(Boolean)
            .join("، "),
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "grades",
        header: "پایه‌ها",
        accessorFn: (row) => row?.grades || [],
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => {
          const grades = info.getValue();
          if (!grades || grades.length === 0) return <span className="text-muted">-</span>;
          return (
            <div className="d-flex flex-wrap gap-1">
              {grades.map((g) => (
                <Badge key={g.id} color="info" className="font-size-11">
                  {g.name}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        id: "account_status",
        header: "وضعیت حساب در مجموعه",
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          if (!filters.schoolId) return <span className="text-muted">مجموعه را انتخاب کنید</span>;
          const active = adviserAccountActive(row.original, filters.schoolId);
          return active == null ? <Badge color="secondary">فاقد اتصال</Badge> : <Badge color={active ? "success" : "danger"}>{active ? "فعال" : "غیرفعال"}</Badge>;
        },
      },
      {
        id: "created_at",
        header: "تاریخ ایجاد",
        accessorKey: "created_at",
        enableColumnFilter: false,
        enableSorting: true,
        cell: ({ row }) => renderAdviserCreatedAt(row.original),
      },
      {
        id: "actions",
        header: "عملیات",
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const adviser = row.original;
          return <AdviserRowActions adviser={adviser} canShow={canShow} canUpdate={canUpdate} schoolId={filters.schoolId} busy={Boolean(superMutationIds[adviser.id])} accountBusy={Boolean(accountMutationIds[adviser.id])} onStudents={(item) => navigate(`/advisers/${item.id}/students`, { state: { adviser: item, schoolId: filters.schoolId } })} onGrades={openGradeModal} onSuperStatus={handleSuperStatus} onAccountStatus={handleAccountStatus} onSubordinates={setSubordinatesAdviser} />;
        },
      },
    ],
    [navigate, openGradeModal, canShow, canUpdate, filters.schoolId, superMutationIds, accountMutationIds, handleSuperStatus, handleAccountStatus]
  );

  const handleSortingChange = useCallback(
    (nextSorting) => {
      const allowed = ["id", "code", "created_at", "updated_at", "user_id", "name", "is_super"];
      const first = nextSorting?.[0];

      if (first && !allowed.includes(first.id)) {
        return;
      }

      setSorting(nextSorting);

      if (!first) {
        const resetSort = { by: undefined, order: undefined };
        setSort(resetSort);
        saveState({ page: 1, filters, sort: resetSort, sorting: nextSorting });
        fetchData(1, filters, resetSort);
        return;
      }

      const nextSort = {
        by: first.id,
        order: first.desc ? "DESC" : "ASC",
      };
      setSort(nextSort);
      saveState({ page: 1, filters, sort: nextSort, sorting: nextSorting });
      fetchData(1, filters, nextSort);
    },
    [fetchData, filters, saveState]
  );

  return (
    <>
    <div className="page-content">
      <div className="container-fluid">
        <Breadcrumbs title="مدیریت مشاوران" breadcrumbItem="مشاوران" />

        <Row>
          <Col lg={12}>
            <Card>
              <CardHeader className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div>
                  <h4 className="card-title mb-1">مشاوران</h4>
                  <p className="text-muted mb-0">
                    جستجو، صفحه‌بندی و خروجی CSV لیست مشاوران
                  </p>
                </div>

                <div className="d-flex align-items-center gap-2">
                  {loading && <Spinner size="sm" color="primary" />}
                  {canCreate && <Button color="primary" onClick={() => openCreateImport("register")}>افزودن مشاور</Button>}
                  {canCreate && <Button color="info" outline onClick={() => openCreateImport("import")}>ورود گروهی مشاوران</Button>}
                  <Button
                    color="success"
                    outline
                    onClick={handleExport}
                    disabled={exportLoading}
                    style={{ whiteSpace: "nowrap" }}
                  >
                    {exportLoading ? "در حال دریافت..." : "خروجی CSV"}
                  </Button>
                </div>
              </CardHeader>

              <CardBody>
                <Form className="mb-4" onSubmit={handleSearchSubmit}>
                  <Row className="g-3 align-items-end">
                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="code">
                        کد مشاور
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-id-card" />
                        </InputGroupText>
                        <Input
                          id="code"
                          name="code"
                          value={filters.code}
                          onChange={handleFilterChange}
                          placeholder="مثلاً ADV-1001"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="name">
                        نام
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-user" />
                        </InputGroupText>
                        <Input
                          id="name"
                          name="name"
                          value={filters.name}
                          onChange={handleFilterChange}
                          placeholder="مثلاً علی رضایی"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="username">
                        نام کاربری
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-user-circle" />
                        </InputGroupText>
                        <Input
                          id="username"
                          name="username"
                          value={filters.username}
                          onChange={handleFilterChange}
                          placeholder="مثلاً adviser1"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="phone">
                        موبایل
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-phone" />
                        </InputGroupText>
                        <Input
                          id="phone"
                          name="phone"
                          value={filters.phone}
                          onChange={handleFilterChange}
                          placeholder="مثلاً 0912..."
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="schoolId">
                        مجموعه فعال
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-building-house" />
                        </InputGroupText>
                        <SchoolSelect
                          
                          id="schoolId"
                          name="schoolId"
                          value={filters.schoolId}
                          onChange={handleFilterChange}
                          disabled={schoolsLoading || Boolean(managerAutoSchool)}
                        >
                          <option value="">انتخاب مجموعه</option>
                          {schools.map((school) => (
                            <option key={school.id} value={school.id}>
                              {school.name || school.title || school.code}
                            </option>
                          ))}
                        </SchoolSelect>
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="parentId">
                        سر مشاور (ID)
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-link" />
                        </InputGroupText>
                        <Input
                          id="parentId"
                          name="parentId"
                          value={filters.parentId}
                          onChange={handleFilterChange}
                          placeholder="مثلاً 12"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="isSuper">
                        نوع مشاور
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-select-multiple" />
                        </InputGroupText>
                        <Input
                          type="select"
                          id="isSuper"
                          name="isSuper"
                          value={filters.isSuper}
                          onChange={handleFilterChange}
                        >
                          <option value="">همه</option>
                          <option value="1">سر مشاور</option>
                          <option value="0">مشاور</option>
                        </Input>
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="gradeId">
                        پایه
                      </Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-book" />
                        </InputGroupText>
                        <Input
                          type="select"
                          id="gradeId"
                          name="gradeId"
                          value={filters.gradeId}
                          onChange={handleFilterChange}
                        >
                          <option value="">همه پایه‌ها</option>
                          {allGrades.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </Input>
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6" className="d-flex gap-2">
                      <Button
                        color="primary"
                        type="submit"
                        className="w-100"
                        disabled={loading}
                      >
                        جستجو
                      </Button>
                      <Button
                        color="light"
                        type="button"
                        className="w-100"
                        onClick={handleResetFilters}
                        disabled={loading}
                      >
                        ریست
                      </Button>
                    </Col>
                  </Row>
                </Form>

                {!filters.schoolId && (canShow || canUpdate) && (
                  <Alert color="info">
                    برای مدیریت سرمشاور و مشاهده زیرمجموعه‌ها، ابتدا مجموعه فعال را انتخاب کنید.
                  </Alert>
                )}
                {mutationError && (
                  <Alert color="danger" toggle={() => setMutationError("")}>
                    {mutationError}
                  </Alert>
                )}

                {(exportLoading || exportProgress !== null) && (
                  <div className="mb-3">
                    <Label className="form-label d-flex justify-content-between">
                      <span>در حال دانلود خروجی</span>
                      {exportProgress != null ? <span>%{exportProgress}</span> : null}
                    </Label>
                    <Progress
                      animated={exportProgress === null}
                      striped
                      color="success"
                      value={exportProgress ?? 30}
                    />
                  </div>
                )}

                <TableContainer
                  columns={columns}
                  data={data || []}
                  isGlobalFilter={false}
                  isPagination={false}
                  isLoading={loading}
                  manualSorting
                  sortingState={sorting}
                  onSortingChange={handleSortingChange}
                  tableClass="table-bordered table-nowrap dt-responsive nowrap w-100 dataTable no-footer dtr-inline"
                />

                <Paginations
                  perPageData={meta.limit}
                  data={data}
                  totalRecords={meta.total}
                  currentPage={meta.page}
                  setCurrentPage={handlePageChange}
                  isShowingPageLength={true}
                  paginationDiv="col-sm-auto"
                  paginationClass="pagination pagination-sm mb-0"
                />
              </CardBody>
            </Card>
          </Col>
        </Row>
      </div>
    </div>

    <AdviserSubordinatesModal
      isOpen={Boolean(subordinatesAdviser)}
      adviser={subordinatesAdviser}
      schoolId={filters.schoolId}
      grades={allGrades}
      canUpdate={canUpdate}
      onClose={() => setSubordinatesAdviser(null)}
      onChanged={() => fetchData(meta.page, filters, sort)}
    />
    <AdviserCreateImportModal
      isOpen={createImportModal}
      toggle={() => setCreateImportModal(false)}
      mode={createImportMode}
      schoolId={filters.schoolId}
      schoolName={selectedSchool?.name || selectedSchool?.title || selectedSchool?.code}
      grades={allGrades}
      onSuccess={() => fetchData(meta.page, filters, sort)}
    />

    <Modal isOpen={gradeModal} toggle={() => !modalSaving && setGradeModal(false)} size="lg">
      <ModalHeader toggle={() => !modalSaving && setGradeModal(false)}>
        پایه‌های مشاور:{" "}
        <strong>{modalAdviser?.user?.name || modalAdviser?.name || modalAdviser?.code || ""}</strong>
      </ModalHeader>
      <ModalBody>
        {allGrades.length === 0 ? (
          <p className="text-muted text-center py-3">پایه‌ای در سیستم ثبت نشده است</p>
        ) : (
          <Row className="g-2">
            {allGrades.map((grade) => {
              const gradeId = Number(grade.id);
              const checked = modalSelectedIds.includes(gradeId);
              const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
              return (
                <Col key={grade.id} xs="6" md="4" lg="3">
                  <div
                    className={`border rounded p-2 d-flex align-items-center gap-2${checked ? " border-primary bg-soft-primary" : ""}`}
                    style={{ cursor: modalSaving ? "default" : "pointer" }}
                    onClick={(e) => { stop(e); if (!modalSaving) toggleGradeSelection(gradeId); }}
                  >
                    <input
                      type="checkbox"
                      className="form-check-input mt-0 flex-shrink-0"
                      checked={checked}
                      readOnly
                      onClick={stop}
                      onChange={stop}
                      style={{ pointerEvents: "none" }}
                    />
                    <span className="mb-0" style={{ pointerEvents: "none", fontSize: "0.85rem" }}>
                      {grade.name}
                    </span>
                  </div>
                </Col>
              );
            })}
          </Row>
        )}
        {modalSelectedIds.length > 0 && (
          <div className="mt-3 pt-3 border-top">
            <small className="text-muted">انتخاب شده:</small>
            <div className="d-flex flex-wrap gap-1 mt-1">
              {allGrades
                .filter((g) => modalSelectedIds.includes(Number(g.id)))
                .map((g) => (
                  <Badge key={g.id} color="info" className="font-size-12 px-2 py-1">
                    {g.name}
                  </Badge>
                ))}
            </div>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button color="primary" onClick={handleSaveGrades} disabled={modalSaving}>
          {modalSaving ? <Spinner size="sm" className="me-1" /> : null}
          ذخیره
        </Button>
        <Button color="light" onClick={() => setGradeModal(false)} disabled={modalSaving}>
          انصراف
        </Button>
      </ModalFooter>
    </Modal>
    </>
  );
};

export default AdviserList;
