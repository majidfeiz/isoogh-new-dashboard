import { getAccessToken } from "../../helpers/authStorage.jsx"
import Select from "react-select"
import SchoolSelect from "../../components/Common/SchoolSelect.jsx"
// src/pages/Advisers/AdviserList.jsx
import React, {
  useCallback,
  useLayoutEffect, useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useNavigate } from "react-router-dom"
import { useListState } from "../../hooks/useListState"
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
} from "reactstrap"
import Breadcrumbs from "../../components/Common/Breadcrumb"
import TableContainer from "../../components/Common/TableContainer"
import Paginations from "../../components/Common/Paginations.jsx"
import { exportAdvisers, saveAdvisersExport, getAdvisers, syncAdviserGrades, updateAdviserAccountStatus } from "../../services/adviserService.jsx"
import { updateAdviserSuperStatus } from "../../services/adviserService.jsx"
import { getGrades } from "../../services/gradeService.jsx"
import { getSchools } from "../../services/schoolService.jsx"
import { useAuth } from "../../context/AuthContext.jsx"
import { toast } from "react-toastify"
import AdviserRowActions from "./AdviserRowActions.jsx"
import AdviserSubordinatesModal from "./AdviserSubordinatesModal.jsx"
import AdviserCreateImportModal from "./AdviserCreateImportModal.jsx"
import { adviserAccountStatus, adviserAccountActive, adviserAccountErrorMessage, INACTIVE_CONFIRMATION, withAdviserAccountStatus } from "./adviserAccountStatusUtils.js"

/**
 * @typedef {Object} AdviserListItem
 * @property {string|null} created_at
 * @property {string|null} created_at_jalali
 */

/** @param {AdviserListItem} adviser */
export const renderAdviserCreatedAt = (adviser) => adviser?.created_at_jalali?.trim() || "—"

const accountOptions = [
  { value: "", label: "همه" },
  { value: "true", label: "فعال" },
  { value: "false", label: "غیرفعال" },
]
const statusLabels = {
  active: ["success", "فعال"], inactive: ["danger", "غیرفعال"],
  mixed: ["warning", "ترکیبی"], unassigned: ["secondary", "بدون مجموعه"],
  unknown: ["secondary", "نامشخص"],
}
function accountBadge(status) {
  const [color, label] = statusLabels[status]
  if (status === "mixed") return <span className="badge" style={{ backgroundColor: "#bd5105" }}>{label}</span>
  return <Badge color={color}>{label}</Badge>
}

function accountCell(adviser, schoolId) {
  const status = adviserAccountStatus(adviser, schoolId)
  if (status !== "mixed") return accountBadge(status)
  return <details>
    <summary className="text-nowrap" style={{ cursor: "pointer" }}>{accountBadge(status)}</summary>
    <ul className="list-unstyled mb-0 mt-2" style={{ minWidth: "10rem" }}>
      {(adviser.schools || []).map(school => {
        const id = school.id ?? school.schoolId ?? school.school_id
        return <li key={id} className="d-flex justify-content-between align-items-center gap-2 mb-1">
          <span className="text-wrap">{school.name || school.title || "—"}</span>
          {accountBadge(id ? adviserAccountStatus(adviser, id) : "unknown")}
        </li>
      })}
    </ul>
  </details>
}

const AdviserList = () => {
  document.title = "مشاوران | داشبورد آیسوق"
  const navigate = useNavigate()
  const auth = useAuth?.()

  const { saved, saveState } = useListState(`advisers:${auth?.user?.id ?? "anonymous"}`)

  const [data, setData] = useState([])
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    total: 0,
    lastPage: 1,
  })
  const [filters, setFilters] = useState(
    { code: "", name: "", username: "", phone: "", schoolId: "", parentId: "", isSuper: "", isActive: "", gradeId: "", ...(saved?.filters ?? {}) }
  )

  const [allGrades, setAllGrades] = useState([])
  const [schools, setSchools] = useState([])
  const [schoolsLoading, setSchoolsLoading] = useState(false)
  const [gradeModal, setGradeModal] = useState(false)
  const [modalAdviser, setModalAdviser] = useState(null)
  const [modalSelectedIds, setModalSelectedIds] = useState([])
  const [modalSaving, setModalSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)
  const [exportProgress, setExportProgress] = useState(null)
  const [sorting, setSorting] = useState(saved?.sorting ?? [{ id: "id", desc: true }])
  const [sort, setSort] = useState(saved?.sort ?? { by: "id", order: "DESC" })
  const initialPageRef = useRef(saved?.page ?? 1)
  const listRequest = useRef(null)
  const exportRequest = useRef(null)
  const accountPending = useRef(new Set())
  const canExport = auth?.hasPermission?.("advisers.index") === true
  const superMutationRef = useRef(new Set())
  const [superMutationIds, setSuperMutationIds] = useState({})
  const [accountMutationIds, setAccountMutationIds] = useState({})
  const [mutationError, setMutationError] = useState("")
  const [subordinatesAdviser, setSubordinatesAdviser] = useState(null)
  const [createImportModal, setCreateImportModal] = useState(false)
  const [createImportMode, setCreateImportMode] = useState("register")
  useLayoutEffect(() => {
    setData([])
    setSubordinatesAdviser(null)
    setExportLoading(false)
    setExportProgress(null)
    return () => {
      exportRequest.current?.abort()
      exportRequest.current = null
    }
  }, [filters.schoolId, auth?.user?.id])
  const canCreate = auth?.hasPermission?.("advisers.create") === true
  const canShow = auth?.hasPermission?.("advisers.show") === true
  const canUpdate = auth?.hasPermission?.("advisers.update") === true
  const isAdminLike = useMemo(() => (auth?.user?.roles || []).some((role) => {
    const name = (typeof role === "string" ? role : role?.name || role?.label || "").toLowerCase()
    return ["admin", "super_admin", "super-admin", "super admin"].includes(name)
  }), [auth?.user?.roles])
  const managerAutoSchool = !isAdminLike && schools.length === 1 ? schools[0] : null
  const selectedSchool = useMemo(
    () => schools.find((school) => String(school.id) === String(filters.schoolId)),
    [schools, filters.schoolId]
  )

  const openCreateImport = (mode) => {
    setCreateImportMode(mode)
    setCreateImportModal(true)
  }

  const buildSearchQuery = useCallback((currentFilters) => {
    return [currentFilters.code, currentFilters.name, currentFilters.username, currentFilters.phone]
      .filter(Boolean)
      .map((v) => v.toString().trim())
      .filter(Boolean)
      .join(" ")
  }, [])

  const parseParentId = useCallback((value) => {
    if (value === null || value === undefined || value === "") return undefined
    const num = Number(value)
    return Number.isFinite(num) ? num : undefined
  }, [])

  const parseIsSuper = useCallback((value) => {
    if (value === "" || value === null || value === undefined) return undefined
    return value === "1" || value === true || value === "true"
  }, [])

  const fetchData = useCallback(async (page, currentFilters, currentSort, currentSorting = sorting) => {
    listRequest.current?.controller.abort()
    const controller = new AbortController()
    const { signal } = controller
    const params = {
      search: buildSearchQuery(currentFilters),
      sortBy: currentSort?.by, sortOrder: currentSort?.order,
      parentId: parseParentId(currentFilters.parentId),
      isSuper: parseIsSuper(currentFilters.isSuper),
      gradeId: currentFilters.gradeId ? Number(currentFilters.gradeId) : undefined,
      schoolId: currentFilters.schoolId || undefined,
      ...(String(currentFilters.isActive) === "false" ? { isActive: false } :
        String(currentFilters.isActive) === "true" ? { isActive: true } : {}),
    }
    const request = { controller, params, filters: currentFilters, sort: currentSort, sorting: currentSorting, page }
    listRequest.current = request
    setLoading(true)
    try {
      const load = number => getAdvisers({ ...params, page: number, limit: meta.limit, signal })
      let res = await load(page)
      if (signal.aborted) return
      const last = Math.max(1, Number(res.pagination?.lastPage ?? Math.ceil(res.pagination?.total / meta.limit)))
      if (page > last) {
        request.page = last
        saveState({ page: last, filters: currentFilters, sort: currentSort, sorting: currentSorting })
        res = await load(last)
        if (signal.aborted) return
      }
      setData(res.items || [])
      setMeta(res.pagination || { page: request.page, limit: meta.limit, total: 0, lastPage: 1 })
    } catch {
      if (signal.aborted) return
      setData([])
      setMeta(prev => ({ ...prev, total: 0 }))
      toast.error("دریافت فهرست مشاوران ناموفق بود.")
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [meta.limit, buildSearchQuery, parseParentId, parseIsSuper, saveState, sorting])

  useEffect(() => {
    fetchData(initialPageRef.current, filters, sort)
    return () => {
      listRequest.current?.controller.abort()
      exportRequest.current?.abort()
    }
    // Subsequent loads are triggered by the filter, pagination and sorting handlers.
  }, [])

  useEffect(() => {
    getGrades({ page: 1, limit: 200 })
      .then((res) => setAllGrades(res.items || []))
      .catch(() => setAllGrades([]))
  }, [])

  useEffect(() => {
    if (!auth?.user) return undefined
    let active = true
    setSchoolsLoading(true)
    getSchools(isAdminLike ? { limit: 500, sortBy: "name", sortOrder: "ASC" } : { managerId: auth.user.id, limit: 200, sortBy: "name", sortOrder: "ASC" })
      .then((result) => {
        if (!active) return
        const nextSchools = result.items || []
        setSchools(nextSchools)
      })
      .catch(() => { if (active) setSchools([]) })
      .finally(() => { if (active) setSchoolsLoading(false) })
    return () => { active = false }
  }, [auth?.user?.id, isAdminLike])

  useEffect(() => {
    if (!managerAutoSchool || filters.schoolId) return
    const nextFilters = { ...filters, schoolId: String(managerAutoSchool.id) }
    setFilters(nextFilters)
    saveState({ page: 1, filters: nextFilters, sort, sorting })
    fetchData(1, nextFilters, sort)
  }, [managerAutoSchool?.id])

  const openGradeModal = useCallback((adviser) => {
    setModalAdviser(adviser)
    setModalSelectedIds((adviser.grades || []).map((g) => Number(g.id)))
    setGradeModal(true)
  }, [])

  const toggleGradeSelection = useCallback((gradeId) => {
    setModalSelectedIds((prev) =>
      prev.includes(gradeId) ? prev.filter((id) => id !== gradeId) : [...prev, gradeId]
    )
  }, [])

  const handleSaveGrades = useCallback(async () => {
    if (!modalAdviser) return
    setModalSaving(true)
    try {
      await syncAdviserGrades(modalAdviser.id, modalSelectedIds)
      setData((prev) =>
        prev.map((row) =>
          row.id === modalAdviser.id
            ? { ...row, grades: allGrades.filter((g) => modalSelectedIds.includes(Number(g.id))) }
            : row
        )
      )
      setGradeModal(false)
    } finally {
      setModalSaving(false)
    }
  }, [modalAdviser, modalSelectedIds, allGrades])

  const handleFilterChange = (e) => {
    const { name, value } = e.target
    const next = { ...filters, [name]: value }
    setFilters(next)
    if (name === "schoolId") setSubordinatesAdviser(null)
    if (name === "schoolId" || name === "isActive") {
      saveState({ page: 1, filters: next, sort, sorting })
      fetchData(1, next, sort)
    }
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    saveState({ page: 1, filters, sort, sorting })
    fetchData(1, filters, sort)
  }

  const handleResetFilters = () => {
    const reset = {
      code: "",
      name: "",
      username: "",
      phone: "",
      schoolId: managerAutoSchool ? String(managerAutoSchool.id) : "",
      parentId: "",
      isSuper: "",
      isActive: "",
      gradeId: "",
    }
    setFilters(reset)
    saveState({ page: 1, filters: reset, sort, sorting })
    fetchData(1, reset, sort)
  }

  const handleSuperStatus = useCallback(async (adviser, nextIsSuper) => {
    if (!filters.schoolId || superMutationRef.current.has(adviser.id)) return
    const confirmed = window.confirm(nextIsSuper ? "این مشاور به سرمشاور تبدیل شود؟" : "سرمشاوری این مشاور لغو شود؟")
    if (!confirmed) return
    superMutationRef.current.add(adviser.id)
    setSuperMutationIds((current) => ({ ...current, [adviser.id]: true }))
    setMutationError("")
    try {
      await updateAdviserSuperStatus(adviser.id, { schoolId: filters.schoolId, isSuper: nextIsSuper })
      toast.success(nextIsSuper ? "مشاور به سرمشاور تبدیل شد" : "سرمشاوری لغو شد")
      await fetchData(meta.page, filters, sort)
    } catch (error) {
      const message = error?.response?.data?.message || error?.response?.data?.error || "تغییر وضعیت سرمشاور انجام نشد."
      const normalized = Array.isArray(message) ? message.join("، ") : message
      setMutationError(!nextIsSuper && error?.response?.status === 400 ? `${normalized} ابتدا از بخش «زیرمجموعه‌ها» همه مشاوران متصل را جدا کنید.` : normalized)
    } finally {
      superMutationRef.current.delete(adviser.id)
      setSuperMutationIds((current) => ({ ...current, [adviser.id]: false }))
    }
  }, [filters, meta.page, sort, fetchData])

  const handleAccountStatus = useCallback(async (adviser, nextIsActive) => {
    if (!canUpdate || !filters.schoolId || accountPending.current.has(adviser.id) ||
        adviserAccountActive(adviser, filters.schoolId) == null) return
    if (!nextIsActive && !window.confirm(INACTIVE_CONFIRMATION)) return
    accountPending.current.add(adviser.id)
    const previous = adviser
    const originalRequest = listRequest.current
    setAccountMutationIds((current) => ({ ...current, [adviser.id]: true }))
    setMutationError("")
    setData((current) => current.map((item) => item.id === adviser.id ? withAdviserAccountStatus(item, filters.schoolId, nextIsActive) : item))
    try {
      await updateAdviserAccountStatus(adviser.id, { schoolId: filters.schoolId, isActive: nextIsActive })
      const latest = listRequest.current
      if (latest.controller.signal.aborted) return
      toast.success(nextIsActive ? "حساب مشاور در این مجموعه فعال شد." : "حساب مشاور در این مجموعه غیرفعال شد.")
      await fetchData(latest.page, latest.filters, latest.sort, latest.sorting)
    } catch (error) {
      if (listRequest.current !== originalRequest || originalRequest.controller.signal.aborted) return
      setData((current) => current.map((item) => item.id === adviser.id ? previous : item))
      setMutationError(adviserAccountErrorMessage(error))
    } finally {
      accountPending.current.delete(adviser.id)
      setAccountMutationIds((current) => ({ ...current, [adviser.id]: false }))
    }
  }, [canUpdate, filters.schoolId, fetchData])

  const handlePageChange = (page) => {
    saveState({ page, filters, sort, sorting })
    fetchData(page, filters, sort)
  }

  const handleExport = async format => {
    if (!canExport || exportRequest.current || !listRequest.current) return
    const controller = new AbortController()
    const exportToken = getAccessToken()
    exportRequest.current = controller
    setExportLoading(format)
    setExportProgress(null)
    try {
      const file = await exportAdvisers(format, listRequest.current.params, progress => { if (!controller.signal.aborted) setExportProgress(progress) }, controller.signal)
      if (!controller.signal.aborted && exportToken === getAccessToken()) saveAdvisersExport(file)
    } catch {
      if (!controller.signal.aborted) toast.error("دانلود خروجی مشاوران انجام نشد. دوباره تلاش کنید.")
    } finally {
      if (exportRequest.current === controller) {
        exportRequest.current = null
        setExportLoading(false)
        setExportProgress(null)
      }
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
          const value = info.getValue()
          const isSuper = value === true || value === 1 || value === "1" || value === "true"
          return (
            <Badge color={isSuper ? "primary" : "secondary"}>
              {isSuper ? "سرمشاور" : "مشاور"}
            </Badge>
          )
        },
      },
      {
        id: "parent_id",
        header: "سر مشاور مرتبط",
        accessorFn: (row) => row?.parent ?? row?.parent_id ?? row?.parentId,
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => {
          const value = info.getValue()
          if (!value) return "-"
          if (typeof value === "object") {
            const name = value.name || value?.user?.name
            const code = value.code
            const id = value.id
            const parts = [name, code ? `(${code})` : null].filter(Boolean)
            if (parts.length) return parts.join(" ")
            return id ?? "-"
          }
          return value || "-"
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
          const grades = info.getValue()
          if (!grades || grades.length === 0) return <span className="text-muted">-</span>
          return (
            <div className="d-flex flex-wrap gap-1">
              {grades.map((g) => (
                <Badge key={g.id} color="info" className="font-size-11">
                  {g.name}
                </Badge>
              ))}
            </div>
          )
        },
      },
      {
        id: "account_status",
        header: "وضعیت حساب",
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => accountCell(row.original, filters.schoolId),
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
          const adviser = row.original
          return <AdviserRowActions adviser={adviser} canShow={canShow} canUpdate={canUpdate} schoolId={filters.schoolId} busy={Boolean(superMutationIds[adviser.id])} accountBusy={Boolean(accountMutationIds[adviser.id])} onStudents={(item) => navigate(`/advisers/${item.id}/students`, { state: { adviser: item, schoolId: filters.schoolId } })} onGrades={openGradeModal} onSuperStatus={handleSuperStatus} onAccountStatus={handleAccountStatus} onSubordinates={setSubordinatesAdviser} />
        },
      },
    ],
    [navigate, openGradeModal, canShow, canUpdate, filters.schoolId, superMutationIds, accountMutationIds, handleSuperStatus, handleAccountStatus]
  )

  const handleSortingChange = useCallback(
    (nextSorting) => {
      const allowed = ["id", "code", "created_at", "updated_at", "user_id", "name", "is_super"]
      const first = nextSorting?.[0]

      if (first && !allowed.includes(first.id)) {
        return
      }

      setSorting(nextSorting)

      if (!first) {
        const resetSort = { by: undefined, order: undefined }
        setSort(resetSort)
        saveState({ page: 1, filters, sort: resetSort, sorting: nextSorting })
        fetchData(1, filters, resetSort, nextSorting)
        return
      }

      const nextSort = {
        by: first.id,
        order: first.desc ? "DESC" : "ASC",
      }
      setSort(nextSort)
      saveState({ page: 1, filters, sort: nextSort, sorting: nextSorting })
      fetchData(1, filters, nextSort, nextSorting)
    },
    [fetchData, filters, saveState]
  )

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
                    جستجو، صفحه‌بندی و خروجی اکسل و CSV مشاوران
                  </p>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2">
                  {loading && <Spinner size="sm" color="primary" />}
                  {canCreate && <Button color="primary" onClick={() => openCreateImport("register")}>افزودن مشاور</Button>}
                  {canCreate && <Button color="info" outline onClick={() => openCreateImport("import")}>ورود گروهی مشاوران</Button>}
                  {canExport && ["xlsx", "csv"].map(format => (
                    <Button key={format} color="success" outline={format === "csv"}
                      onClick={() => handleExport(format)} disabled={!!exportLoading || loading} className="text-nowrap">
                      {exportLoading === format ? "در حال دریافت…" : format === "xlsx" ? "خروجی اکسل" : "خروجی CSV"}
                    </Button>
                  ))}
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

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label" htmlFor="account-status-filter">وضعیت حساب</Label>
                      <Select inputId="account-status-filter" isRtl isSearchable options={accountOptions}
                        value={accountOptions.find(option => option.value === String(filters.isActive)) || accountOptions[0]}
                        onChange={option => handleFilterChange({ target: { name: "isActive", value: option.value } })}
                        noOptionsMessage={() => "وضعیتی یافت نشد"} />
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
                    برای تغییر وضعیت حساب، مدیریت سرمشاور و مشاهده زیرمجموعه‌ها، ابتدا مجموعه فعال را انتخاب کنید.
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
                    {exportProgress == null ? <Spinner size="sm" color="success" /> :
                      <Progress striped color="success" value={exportProgress} />}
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
    {canCreate && <AdviserCreateImportModal
      key={JSON.stringify([auth?.user?.id, filters.schoolId])}
      canShowLog={auth?.hasPermission?.("import-logs.show") === true}
      isOpen={createImportModal}
      toggle={() => setCreateImportModal(false)}
      mode={createImportMode}
      schoolId={filters.schoolId}
      schoolName={selectedSchool?.name || selectedSchool?.title || selectedSchool?.code}
      grades={allGrades}
      onSuccess={() => fetchData(meta.page, filters, sort)}
    />}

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
              const gradeId = Number(grade.id)
              const checked = modalSelectedIds.includes(gradeId)
              const stop = (e) => { e.preventDefault(); e.stopPropagation() }
              return (
                <Col key={grade.id} xs="6" md="4" lg="3">
                  <div
                    className={`border rounded p-2 d-flex align-items-center gap-2${checked ? " border-primary bg-soft-primary" : ""}`}
                    style={{ cursor: modalSaving ? "default" : "pointer" }}
                    onClick={(e) => { stop(e); if (!modalSaving) toggleGradeSelection(gradeId) }}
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
              )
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
  )
}

export default AdviserList
