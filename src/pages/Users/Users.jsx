import { archiveWarning, archiveMismatch } from "../../helpers/archiveStatus"
import { panelFetch } from "../../helpers/panelRequest"
// src/pages/Users/UserList.jsx
import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  Modal, ModalBody, ModalFooter, ModalHeader,
  Card,
  CardBody,
  CardHeader,
  Col,
  Row,
  Input,
  Button,
  Form,
  Label,
  InputGroup,
  InputGroupText,
  Progress,
} from "reactstrap";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useListState } from "../../hooks/useListState";

import SchoolSelect from "../../components/Common/SchoolSelect.jsx"
import { getUserApiErrors } from "./userFormUtils.js"
import Breadcrumbs from "../../components/Common/Breadcrumb";
import TableContainer from "../../components/Common/TableContainer";
import Paginations from "../../components/Common/Paginations.jsx";
import { API_ROUTES, getApiUrl } from "../../helpers/apiRoutes.jsx";
import { getAccessToken } from "../../helpers/authStorage.jsx";

import {
  getUsers,
  archiveUser, unarchiveUser, deleteUser,
} from "../../services/userService.jsx";
import { getRoles } from "../../services/roleService.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import SwitchUserButton from "../../components/Common/SwitchUserButton.jsx";
import UserRoleImportModal from "./UserRoleImportModal.jsx";
import UserRoleImportAccess from "./UserRoleImportAccess.jsx";

const UserList = () => {
  const { user, hasPermission } = useAuth()
  if (!user?.id || !hasPermission("users.index")) return <Navigate to="/403" replace />
  return <ScopedUsers key={JSON.stringify([user.id, user.roles?.map(role => role?.name ?? role), hasPermission("authorization.manage")])} />
}

const ScopedUsers = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission, user } = useAuth();

  const isAdmin = useMemo(() => {
    const roles = user?.roles || [];
    return roles.some((r) => {
      const name = (r?.name || r?.label || "").toLowerCase();
      return ["admin", "super_admin", "super-admin", "super admin"].includes(name);
    });
  }, [user]);
  document.title = "کاربران | داشبورد آیسوق";

  const canLoadRoles = hasPermission("authorization.manage")
  const canManageAccess = globalAdmin && canLoadRoles && hasPermission("users.show")
  const { saved, saveState } = useListState("users:" + user.id)
  const download = useRef(null)
  useEffect(() => () => {
    request.current++
    download.current?.abort()
  }, [])

  const globalAdmin = (user?.roles || []).some(role => (role?.name || "").toLowerCase() === "admin")
  const manager = (user?.roles || []).some(role => (role?.name || "").toLowerCase() === "manager")
  const canRestore = globalAdmin && hasPermission("users.unarchive")
  const [showArchive, setShowArchive] = useState(false)
  const archived = canRestore && showArchive
  const [pending, setPending] = useState(null)
  const [schoolId, setSchoolId] = useState("")
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const request = useRef(0)
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    total: 0,
    lastPage: 1,
  });
  const [filters, setFilters] = useState(
    saved?.filters ?? { name: "", username: "", ssn: "", phone: "" }
  );
  const initialRoleId = canLoadRoles ? searchParams.get("roleId") || saved?.roleId || "" : ""
  const [roleId, setRoleId] = useState(initialRoleId);
  const [roles, setRoles] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesLoadFailed, setRolesLoadFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportProgress, setExportProgress] = useState(null);
  const [roleImportOpen, setRoleImportOpen] = useState(false);
  const [sorting, setSorting] = useState(saved?.sorting ?? [{ id: "id", desc: true }]);
  const [sort, setSort] = useState(saved?.sort ?? { by: "id", order: "DESC" });
  const initialPageRef = useRef(saved?.page ?? 1);
  const approxTotalRef = useRef(null);

  const syncRoleQuery = useCallback(
    (nextRoleId) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (nextRoleId) {
          next.set("roleId", nextRoleId);
        } else {
          next.delete("roleId");
        }
        return next;
      }, { replace: true });
    },
    [setSearchParams]
  );

  const buildSearchQuery = useCallback((currentFilters) => {
    const values = Object.values(currentFilters || {}).filter(Boolean);
    return values.join(" ").trim();
  }, []);

  const fetchData = useCallback(
    async (
      page = 1,
      currentFilters = {},
      currentSort = sort,
      currentRoleId = ""
    ) => {
      const sequence = ++request.current
      setLoading(true);
      try {
        const searchQuery = buildSearchQuery(currentFilters);
        const res = await getUsers({
          archiveStatus: archived ? "archived" : "active",
          page,
          limit: meta.limit,
          search: searchQuery,
          roleId: currentRoleId,
          sortBy: currentSort?.by,
          sortOrder: currentSort?.order,
        });

        if (sequence !== request.current) return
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
        if (sequence !== request.current) return
        setData([]);
        setMeta((prev) => ({ ...prev, total: 0 }));
      } finally {
        if (sequence === request.current) setLoading(false)
      }
    },
    [meta.limit, buildSearchQuery, sort, archived]
  );

  useEffect(() => {
    const page = initialPageRef.current;
    initialPageRef.current = 1;
    fetchData(page, filters, sort, roleId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchData, sort]);

  useEffect(() => {
    let mounted = true;

    const loadRoles = async () => {
      setRolesLoading(true);
      setRolesLoadFailed(false);
      try {
        const res = await getRoles({ page: 1, limit: 100, search: "" });
        if (!mounted) return;
        setRoles(res.items || []);
      } catch (e) {
        if (!mounted) return;
        console.error("خطا در دریافت نقش‌ها", e);
        setRoles([]);
        setRolesLoadFailed(true);
      } finally {
        if (mounted) {
          setRolesLoading(false);
        }
      }
    };

    if (canLoadRoles) loadRoles()

    return () => {
      mounted = false;
    };
  }, [canLoadRoles])

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    saveState({ page: 1, filters, roleId, sort, sorting });
    fetchData(1, filters, sort, roleId);
  };

  const handleResetFilters = () => {
    const reset = { name: "", username: "", ssn: "", phone: "" };
    const resetRoleId = "";
    setFilters(reset);
    setRoleId(resetRoleId);
    syncRoleQuery(resetRoleId);
    saveState({ page: 1, filters: reset, roleId: resetRoleId, sort, sorting });
    fetchData(1, reset, sort, resetRoleId);
  };

  const handlePageChange = (page) => {
    saveState({ page, filters, roleId, sort, sorting });
    fetchData(page, filters, sort, roleId);
  };

  const handleRoleChange = (e) => {
    const nextRoleId = e.target.value;
    setRoleId(nextRoleId);
    syncRoleQuery(nextRoleId);
    saveState({ page: 1, filters, roleId: nextRoleId, sort, sorting });
    fetchData(1, filters, sort, nextRoleId);
  };

  const handleExport = async () => {
    const searchQuery = buildSearchQuery(filters);
    const limit = meta?.total && meta.total > 0 ? meta.total : meta.limit || 1000;

    if (download.current || !hasPermission("users.index")) return
    const controller = new AbortController()
    download.current = controller
    setExportLoading(true)
    setExportProgress(0);
    approxTotalRef.current = null;
    try {
      const params = new URLSearchParams();
      params.append("page", "1");
      params.append("archiveStatus", archived ? "archived" : "active")
      params.append("limit", String(limit));
      if (sort?.by) params.append("sortBy", sort.by);
      if (sort?.order) params.append("sortOrder", sort.order);
      if (searchQuery) params.append("search", searchQuery);
      if (roleId) params.append("roleId", roleId);

      const url = `${getApiUrl(API_ROUTES.users.export)}?${params.toString()}`;
      const token = getAccessToken();
      const res = await panelFetch(url, {
        signal: controller.signal,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok || !res.body) {
        const txt = await res.text();
        throw new Error(txt || "خطا در خروجی گرفتن کاربران");
      }

      const approxHeader =
        res.headers.get("X-Approx-Content-Length") ||
        res.headers.get("x-approx-content-length") ||
        res.headers.get("Content-Length");
      const approxTotal = approxHeader ? Number(approxHeader) : 0;
      if (approxTotal > 0) {
        approxTotalRef.current = approxTotal;
        setExportProgress(1); // شروع با 1%
      }

      const reader = res.body.getReader();
      const chunks = [];
      let loaded = 0;
      let headerBytes = 0;
      let rowsSeen = 0;
      const decoder = new TextDecoder("utf-8");
      let carry = "";

      let finished = false
      while (!finished) {
        const { done, value } = await reader.read()
        finished = done
        if (done) break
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
              headerBytes = line.length + 1; // به همراه \n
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

      if (controller.signal.aborted || token !== getAccessToken()) return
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
      link.setAttribute("download", `users-${stamp}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(urlObject);
      setExportProgress(100);
    } catch (e) {
      if (!controller.signal.aborted && e?.name !== "AbortError") window.alert("دریافت خروجی کامل نشد. دسترسی و اتصال را بررسی کنید.")
    } finally {
      download.current = null
      setTimeout(() => {
        setExportProgress(null);
        approxTotalRef.current = null;
      }, 1000);
      setExportLoading(false);
    }
  };

  const handleCreateClick = () => {
    navigate("/users/create");
  };

  const handleRoleImportCompleted = useCallback(async () => {
    await fetchData(meta.page, filters, sort, roleId);
  }, [fetchData, meta.page, filters, sort, roleId]);

  const handleEdit = useCallback(
    (id) => {
      navigate(`/users/${id}/edit`);
    },
    [navigate]
  );

  const handleManagePermissions = useCallback(
    (id) => {
      navigate(`/users/${id}/permissions`);
    },
    [navigate]
  );

  const handleManageSessions = useCallback(
    (id) => {
      navigate(`/admin/users/${id}/sessions`);
    },
    [navigate]
  );

  const confirmChange = async () => {
    if (busy.current || !pending) return
    busy.current = true
    setSaving(true)
    try {
      if (pending.action === "restore" && canRestore) await unarchiveUser(pending.id)
      else if (pending.action === "archive" && globalAdmin && hasPermission("users.archive")) await archiveUser(pending.id)
      else if (pending.action === "detach" && manager && !globalAdmin && hasPermission("users.archive")) await deleteUser(pending.id, schoolId)
      else return
      setPending(null)
      await fetchData(meta.page, filters, sort, roleId)
    } catch (error) {
      const warning = archiveWarning(error)
      if (warning) {
        setPending(null)
        window.alert(warning)
        await fetchData(meta.page, filters, sort, roleId)
      } else window.alert(getUserApiErrors(error).message)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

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
        id: "name",
        header: "نام",
        accessorKey: "name",
        enableColumnFilter: false,
        enableSorting: true,
        cell: (info) => {
          const message = archiveMismatch(info.row.original.archiveConsistency)
          return <>{info.getValue()}{message && <div className="small text-danger text-wrap mt-1" role="status">نیاز به بررسی — {message}</div>}</>
        },
      },
      {
        id: "username",
        header: "نام کاربری",
        accessorKey: "username",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "roles",
        header: "نقش",
        accessorKey: "roles",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => {
          const roles = info.getValue();
          if (!Array.isArray(roles) || roles.length === 0) {
            return (
              <span className="badge bg-secondary bg-opacity-25 text-secondary fw-normal">
                بدون نقش
              </span>
            );
          }
          return (
            <div className="d-flex flex-wrap gap-1">
              {roles.map((role) => (
                <span
                  key={role.id}
                  className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 fw-normal"
                >
                  {role.label || role.name}
                </span>
              ))}
            </div>
          );
        },
      },
      {
        id: "email",
        header: "ایمیل",
        accessorKey: "email",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue(),
      },
      {
        id: "phone",
        header: "موبایل",
        accessorKey: "phone",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue(),
      },
      {
        id: "ssn",
        header: "کد ملی",
        accessorKey: "ssn",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "status",
        header: "وضعیت",
        accessorKey: "status",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => {
          const value = info.getValue();
          if (value === "active") return "فعال";
          if (value === "inactive") return "غیرفعال";
          return value ?? "-";
        },
      },
      {
        id: "actions",
        header: "عملیات",
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const id = row.original.id;
          const open = action => {
            setSchoolId("")
            setPending({ action, id, name: row.original.name })
          }
          if (archived) return <Button color="success" size="sm" onClick={() => open("restore")}>بازگردانی</Button>

          return (
            <div className="d-flex gap-2 flex-wrap">
              <SwitchUserButton userId={id} userName={row.original.name} />

              {isAdmin && hasPermission("auth.sessions.index") && (
                <Button
                  color="secondary"
                  size="sm"
                  onClick={() => handleManageSessions(id)}
                  title="مشاهده نشست‌های فعال"
                >
                  <i className="bx bx-devices me-1" />
                  نشست‌ها
                </Button>
              )}

              {canManageAccess && row.original.accountType !== "student" && (
                <Button
                  color="info"
                  size="sm"
                  onClick={() => handleManagePermissions(id)}
                >
                  نقش‌ها / دسترسی‌ها
                </Button>
              )}

              {hasPermission("users.show") && hasPermission("users.update") && (
                <Button color="warning" size="sm" onClick={() => handleEdit(id)}>ویرایش</Button>
              )}

              {hasPermission("users.archive") && (globalAdmin || manager) && (
                <Button color="danger" size="sm" onClick={() => open(globalAdmin ? "archive" : "detach")}>
                  {globalAdmin ? "آرشیو" : "قطع عضویت"}
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [handleManagePermissions, handleEdit, handleManageSessions, archived, manager, globalAdmin, isAdmin, hasPermission, canManageAccess]
  );

  const handleSortingChange = useCallback(
    (nextSorting) => {
      const allowed = ["id", "name"];
      const first = nextSorting?.[0];

      if (first && !allowed.includes(first.id)) {
        return;
      }

      setSorting(nextSorting);

      if (!first) {
        const resetSort = { by: undefined, order: undefined };
        setSort(resetSort);
        saveState({ page: 1, filters, roleId, sort: resetSort, sorting: nextSorting });
        fetchData(1, filters, resetSort, roleId);
        return;
      }

      const nextSort = {
        by: first.id,
        order: first.desc ? "DESC" : "ASC",
      };
      setSort(nextSort);
      saveState({ page: 1, filters, roleId, sort: nextSort, sorting: nextSorting });
      fetchData(1, filters, nextSort, roleId);
    },
    [fetchData, filters, roleId, saveState]
  );

  if (!hasPermission("users.index")) return <Navigate to="/" replace />;

  return (
    <div className="page-content">
      <div className="container-fluid">
        <Breadcrumbs title="مدیریت کاربران" breadcrumbItem="کاربران" />
        {pending && <Modal isOpen toggle={() => !saving && setPending(null)}>
          <ModalHeader>تأیید عملیات برای {pending.name} ({pending.id})</ModalHeader>
          <ModalBody>
            {pending.action === "detach" ? <>
              <p>عضویت کاربر فقط در مجموعه انتخاب‌شده قطع می‌شود.</p>
              <SchoolSelect required value={schoolId} disabled={saving} onChange={event => setSchoolId(event.target.value)} />
            </> : pending.action === "restore" ? "حساب کاربر بازگردانده شود؟ ورود مجدد لازم است و کدهای یک‌بارمصرف قبلی اعتبار ندارند." : "حساب کاربر در تمام مجموعه‌ها آرشیو شود؟ نشست‌های فعال و کدهای یک‌بارمصرف استفاده‌نشده باطل می‌شوند."}
          </ModalBody>
          <ModalFooter>
            <Button disabled={saving} onClick={() => setPending(null)}>انصراف</Button>
            <Button color="primary" disabled={saving || (pending.action === "detach" && !schoolId)} onClick={confirmChange}>تأیید</Button>
          </ModalFooter>
        </Modal>}

        <Row>
          <Col lg={12}>
            <Card>
              <CardHeader className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <h4 className="card-title mb-0">{archived ? "کاربران آرشیوشده" : "لیست کاربران"}</h4>
                {canRestore && <Button disabled={loading || saving} onClick={() => { setData([]); setShowArchive(!archived) }}>
                  {archived ? "کاربران فعال" : "مشاهده آرشیو"}
                </Button>}
                <div className="d-flex flex-wrap gap-2">
                  <UserRoleImportAccess>
                    <Button
                      color="info"
                      outline
                      onClick={() => setRoleImportOpen(true)}
                    >
                      <i className="bx bx-spreadsheet ms-1" />
                      تخصیص گروهی نقش با اکسل
                    </Button>
                  </UserRoleImportAccess>
                  <Button
                    color="success"
                    outline
                    onClick={handleExport}
                    disabled={exportLoading}
                  >
                    {exportLoading ? "در حال دریافت..." : "خروجی CSV"}
                  </Button>
                  {hasPermission("users.create") && <Button color="primary" onClick={handleCreateClick} style={{ whiteSpace: "nowrap" }}>+ کاربر جدید</Button>}
                </div>
              </CardHeader>

              <CardBody>
                <Form onSubmit={handleSearchSubmit} className="mb-3">
                  <Row className="g-2 align-items-end">
                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">نام</Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="mdi mdi-account-outline" />
                        </InputGroupText>
                        <Input
                          type="text"
                          name="name"
                          value={filters.name}
                          onChange={handleFilterChange}
                          placeholder="مثلاً زهرا"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">نام کاربری</Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="mdi mdi-account-circle-outline" />
                        </InputGroupText>
                        <Input
                          type="text"
                          name="username"
                          value={filters.username}
                          onChange={handleFilterChange}
                          placeholder="مثلاً user123"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">کد ملی</Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="mdi mdi-card-account-details-outline" />
                        </InputGroupText>
                        <Input
                          type="text"
                          name="ssn"
                          value={filters.ssn}
                          onChange={handleFilterChange}
                          placeholder="مثلاً 1234567890"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">شماره موبایل</Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="mdi mdi-cellphone" />
                        </InputGroupText>
                        <Input
                          type="text"
                          name="phone"
                          value={filters.phone}
                          onChange={handleFilterChange}
                          placeholder="مثلاً 0912..."
                        />
                      </InputGroup>
                    </Col>

                    {canLoadRoles && <Col xl="3" lg="4" md="6">
                      <Label className="form-label">نقش</Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="mdi mdi-shield-account-outline" />
                        </InputGroupText>
                        <Input
                          type="select"
                          name="roleId"
                          value={roleId}
                          onChange={handleRoleChange}
                          disabled={rolesLoading}
                        >
                          <option value="">
                            {rolesLoading ? "در حال دریافت نقش‌ها..." : "همه نقش‌ها"}
                          </option>
                          {rolesLoadFailed && roleId ? (
                            <option value={roleId}>نقش انتخاب‌شده</option>
                          ) : null}
                          {roles.map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.label || role.name || `نقش ${role.id}`}
                            </option>
                          ))}
                        </Input>
                      </InputGroup>
                    </Col>}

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
        <UserRoleImportAccess>
          <UserRoleImportModal
            isOpen={roleImportOpen}
            toggle={() => setRoleImportOpen(false)}
            onImported={handleRoleImportCompleted}
          />
        </UserRoleImportAccess>
      </div>
    </div>
  );
};

export default UserList;
