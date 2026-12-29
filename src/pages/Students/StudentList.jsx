import { archiveWarning, archiveMismatch } from "../../helpers/archiveStatus"
import { panelFetch } from "../../helpers/panelRequest"
import SchoolSelect from "../../components/Common/SchoolSelect.jsx";
// src/pages/Students/StudentList.jsx
import React, { useLayoutEffect, useEffect, useState, useCallback, useMemo, useRef } from "react"
import {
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
  Alert,
  Badge,
  Modal,
  ModalHeader,
  ModalBody,
} from "reactstrap";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useListState } from "../../hooks/useListState";

import Breadcrumbs from "../../components/Common/Breadcrumb";
import TableContainer from "../../components/Common/TableContainer";
import Paginations from "../../components/Common/Paginations.jsx";
import DeleteModal from "../../components/Common/DeleteModal.jsx";
import StudentProfileModal from "./StudentProfileModal.jsx";
import StudentTagsModal from "./StudentTagsModal.jsx";
import StudentTagEditButton from "./StudentTagEditButton.jsx";
import UsernameAsPhoneSwitch from "./UsernameAsPhoneSwitch.jsx";
import {
  studentImportSummary,
  allowedStudentImports,
  appendStudentCreateImportFields,
  DEFAULT_USE_USERNAME_AS_PHONE,
  STUDENT_IMPORT_HEADERS,
  studentImportSampleRows,
} from "./studentImportUtils.js";

import {
  archiveStudent,
  getStudents,
  importStudentArchive,
  importStudents,
  importStudentUnarchive,
  unarchiveStudent,
} from "../../services/studentService.jsx";
import { getSchools } from "../../services/schoolService.jsx";
import { API_ROUTES, getApiUrl } from "../../helpers/apiRoutes.jsx";
import { getAccessToken } from "../../helpers/authStorage.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const StudentList = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const auth = useAuth?.();
  document.title = "دانش‌آموزان | داشبورد آیسوق";

  const { saved, saveState } = useListState(`students:${auth?.user?.id ?? "anonymous"}`)

  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    total: 0,
    lastPage: 1,
  });
  const [filters, setFilters] = useState(
    saved?.filters ?? {
      name: searchParams.get("search") || "",
      username: "",
      ssn: "",
      tag: searchParams.get("tag") || "",
      tagId: searchParams.get("tagId") || "",
      schoolId: searchParams.get("schoolId") || "",
      userId: searchParams.get("userId") || "",
    }
  );
  const [loading, setLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportProgress, setExportProgress] = useState(null);
  const [sorting, setSorting] = useState(saved?.sorting ?? [{ id: "id", desc: true }]);
  const [sort, setSort] = useState(saved?.sort ?? { by: "id", order: "DESC" });
  const initialPageRef = useRef(saved?.page ?? 1);
  const approxTotalRef = useRef(null);
  const requestControllerRef = useRef(null);
  const filterReadyRef = useRef(false);
  const [importRows, setImportRows] = useState([]);
  const [importFileName, setImportFileName] = useState("");
  const [importSchoolId, setImportSchoolId] = useState("");
  const [importDefaultPassword, setImportDefaultPassword] = useState("");
  const [useUsernameAsPhone, setUseUsernameAsPhone] = useState(DEFAULT_USE_USERNAME_AS_PHONE);
  const [importError, setImportError] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importPreviewPage, setImportPreviewPage] = useState(1);
  const [importPreviewPageSize, setImportPreviewPageSize] = useState(200);
  const [virtualRange, setVirtualRange] = useState({ start: 0, end: 40 });
  const [importUploadProgress, setImportUploadProgress] = useState(null);
  const [schools, setSchools] = useState([]);
  const [schoolsLoading, setSchoolsLoading] = useState(false);
  const ROW_HEIGHT = 44;
  const VIRTUAL_BUFFER = 10;
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [tagModalTitle, setTagModalTitle] = useState("");
  const [tagModalItems, setTagModalItems] = useState([]);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [profileStudent, setProfileStudent] = useState(null);
  const [tagEditorStudent, setTagEditorStudent] = useState(null);
  const archiveStatusParam = searchParams.get("archiveStatus");
  const archiveStatus = ["active", "archived", "all"].includes(archiveStatusParam)
    ? archiveStatusParam
    : "active";
  const [importMode, setImportMode] = useState("create");
  const canShow = auth?.hasPermission?.("students.show") === true
  const canEdit = canShow && auth?.hasPermission?.("students.update")
  const exportRequest = useRef(null)
  useLayoutEffect(() => {
    setData([])
    setMeta(prev => ({ ...prev, total: 0 }))
    setProfileStudent(null)
    setTagEditorStudent(null)
    setTagModalOpen(false)
    setTagModalItems([])
    setConfirmAction(null)
    setExportLoading(false)
    setExportProgress(null)
    return () => {
      requestControllerRef.current?.abort()
      exportRequest.current?.abort()
      exportRequest.current = null
    }
  }, [filters.schoolId, auth?.user?.id, archiveStatus])
  const canCreate = auth?.hasPermission?.("students.create");
  const canArchive = auth?.hasPermission?.("students.archive");
  const canUnarchive = auth?.hasPermission?.("students.unarchive");
  const canViewStudentTags = auth?.hasPermission?.("parent-tag-users.index");
  const canEditStudentTags = auth?.hasAllPermissions?.([
    "parent-tag-users.create",
    "parent-tag-users.delete",
  ]);

  const pagedImportRows = useMemo(() => {
    const start = (importPreviewPage - 1) * importPreviewPageSize;
    return importRows.slice(start, start + importPreviewPageSize);
  }, [importRows, importPreviewPage, importPreviewPageSize]);

  const totalPageRows = pagedImportRows.length;
  const visibleStart = Math.min(virtualRange.start, Math.max(0, totalPageRows));
  const visibleEnd = Math.min(totalPageRows, virtualRange.end);

  const baseImportColumns = useMemo(() => {
    if (importMode !== "create") return ["username"];

    return STUDENT_IMPORT_HEADERS;
  }, [importMode]);

  const importModeMeta = useMemo(() => {
    if (importMode === "archive") {
      return {
        title: "آرشیو دانش‌آموزان با Excel",
        sampleFileName: "students-archive-sample.xlsx",
        uploadLabel: "آپلود و آرشیو",
        successLabel: "آرشیو گروهی با موفقیت ثبت شد",
        supportedColumns: "username (الزامی)",
        helpText: "Sheet اول فایل باید ستون username داشته باشد. با آرشیو، نشست‌های فعال و کدهای یک‌بارمصرف استفاده‌نشده دانش‌آموزان باطل می‌شوند.",
      };
    }

    if (importMode === "unarchive") {
      return {
        title: "بازگردانی دانش‌آموزان با Excel",
        sampleFileName: "students-unarchive-sample.xlsx",
        uploadLabel: "آپلود و بازگردانی",
        successLabel: "بازگردانی گروهی با موفقیت ثبت شد",
        supportedColumns: "username (الزامی)",
        helpText: "Sheet اول فایل باید ستون username داشته باشد. حساب‌های بازگردانده‌شده باید دوباره وارد شوند. نشست حساب‌های فعال حفظ می‌شود.",
      };
    }

    return {
      title: "ایمپورت اکسل دانش‌آموزان",
      sampleFileName: "students-import-sample.xlsx",
      uploadLabel: "آپلود و ایمپورت",
      successLabel: "ایمپورت با موفقیت انجام شد",
      supportedColumns:
        `${STUDENT_IMPORT_HEADERS.join("، ")} (username الزامی است)`,
      helpText:
        "نام و ترتیب headerهای انگلیسی فایل نمونه را تغییر ندهید. ستون code خودکار از username ساخته می‌شود و مجموعه مقصد از انتخاب همین صفحه ارسال می‌شود. حجم فایل: حداکثر ۱۵ مگابایت.",
    };
  }, [importMode]);

  const isAdminLike = useMemo(() => {
    const roles = auth?.user?.roles || [];
    return roles.some((r) => {
      const name = (r?.name || r?.label || "").toLowerCase();
      return ["admin", "super_admin", "super-admin", "super admin"].includes(name);
    });
  }, [auth]);

  const managedSchools = isAdminLike ? [] : schools;
  const managerAutoSchool = !isAdminLike && managedSchools.length === 1 ? managedSchools[0] : null;
  const needsSchoolSelect = isAdminLike || managedSchools.length > 1;

  const previewColumns = useMemo(() => {
    const keys = new Set(baseImportColumns);
    importRows.forEach((row) => {
      Object.keys(row || {}).forEach((k) => {
        keys.add(k);
      });
    });
    return Array.from(keys);
  }, [baseImportColumns, importRows]);

  const buildSearchQuery = useCallback((currentFilters) => {
    const values = [
      currentFilters?.name,
      currentFilters?.username,
      currentFilters?.ssn,
    ]
      .filter(Boolean)
      .map((v) => v.trim())
      .filter(Boolean);
    return values.join(" ").trim();
  }, []);

  const fetchData = useCallback(
    async (page = 1, currentFilters = {}, currentSort = sort) => {
      requestControllerRef.current?.abort();
      const controller = new AbortController();
      requestControllerRef.current = controller;
      setLoading(true);
      try {
        const searchQuery = buildSearchQuery(currentFilters);
        const res = await getStudents({
          page,
          limit: meta.limit,
          search: searchQuery,
          tag: currentFilters.tag,
          tagId: currentFilters.tagId,
          schoolId: currentFilters.schoolId,
          userId: currentFilters.userId,
          sortBy: currentSort?.by,
          sortOrder: currentSort?.order,
          archiveStatus,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return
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
        if (controller.signal.aborted || e?.code === "ERR_CANCELED") return
        console.error("خطا در دریافت دانش‌آموزان", e);
        setData([]);
        setMeta((prev) => ({ ...prev, total: 0 }));
      } finally {
        if (requestControllerRef.current === controller) setLoading(false);
      }
    },
    [meta.limit, sort, buildSearchQuery, archiveStatus]
  );

  useEffect(() => {
    const page = initialPageRef.current;
    initialPageRef.current = 1;
    fetchData(page, filters, sort);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchData, sort]);

  useEffect(() => () => requestControllerRef.current?.abort(), []);

  useEffect(() => {
    if (!filterReadyRef.current) {
      filterReadyRef.current = true;
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const nextParams = new URLSearchParams(searchParams);
      const search = buildSearchQuery(filters);
      const queryValues = { search, tag: filters.tag, tagId: filters.tagId, schoolId: filters.schoolId, userId: filters.userId };
      Object.entries(queryValues).forEach(([key, value]) => value ? nextParams.set(key, value) : nextParams.delete(key));
      nextParams.set("archiveStatus", archiveStatus);
      setSearchParams(nextParams, { replace: true });
      setMeta((prev) => ({ ...prev, page: 1 }));
      saveState({ page: 1, filters, sort, sorting });
      fetchData(1, filters, sort);
    }, 500);
    return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    if (!auth?.user) return;
    const loadSchools = async () => {
      setSchoolsLoading(true);
      try {
        if (isAdminLike) {
          const res = await getSchools({ limit: 500, sortBy: "name", sortOrder: "ASC" });
          setSchools(res.items || []);
        } else {
          const userId = auth.user.id;
          if (userId) {
            const res = await getSchools({ managerId: userId, limit: 200 });
            setSchools(res.items || []);
          }
        }
      } catch (e) {
        console.error("خطا در دریافت مجموعه‌ها", e);
      } finally {
        setSchoolsLoading(false);
      }
    };
    loadSchools();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminLike, auth?.user?.id]);

  const importModes = useMemo(() => allowedStudentImports(archiveStatus, {
    canCreate, canArchive, canUnarchive,
  }), [archiveStatus, canCreate, canArchive, canUnarchive])
  const canImport = importModes.includes(importMode)

  useEffect(() => {
    if (importMode !== "create") setUseUsernameAsPhone(DEFAULT_USE_USERNAME_AS_PHONE);
  }, [importMode]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    saveState({ page: 1, filters, sort, sorting });
    fetchData(1, filters, sort);
  };

  const handleResetFilters = () => {
    const reset = { name: "", username: "", ssn: "", tag: "", tagId: "", schoolId: "", userId: "" };
    setFilters(reset);
    saveState({ page: 1, filters: reset, sort, sorting });
    fetchData(1, reset, sort);
  };

  const handleArchiveStatusChange = (nextStatus) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("archiveStatus", nextStatus);
    setSearchParams(nextParams);
    saveState({ page: 1, filters, sort, sorting });
    setMeta((prev) => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (page) => {
    saveState({ page, filters, sort, sorting });
    fetchData(page, filters, sort);
  };

  const handleExport = async () => {
    if (exportRequest.current || !auth?.hasPermission?.("students.index")) return
    const controller = new AbortController()
    exportRequest.current = controller
    const searchQuery = buildSearchQuery(filters);
    const limit = meta?.total && meta.total > 0 ? meta.total : meta.limit || 200;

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
      if (filters.tag) params.append("tag", filters.tag);
      if (filters.tagId) params.append("tagId", filters.tagId);
      if (filters.schoolId) params.append("schoolId", filters.schoolId);
      if (filters.userId) params.append("userId", filters.userId);
      params.append("archiveStatus", archiveStatus);

      const url = `${getApiUrl(API_ROUTES.students.export)}?${params.toString()}`;
      const token = getAccessToken();
      const res = await panelFetch(url, {
        signal: controller.signal,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (controller.signal.aborted) return
      if (!res.ok || !res.body) {
        const txt = await res.text();
        throw new Error(txt || "خطا در خروجی گرفتن دانش‌آموزان");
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
        const { done, value } = await reader.read()
        if (controller.signal.aborted) return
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

      if (token !== getAccessToken()) return
      const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
      const csvBlob = new Blob([bom, ...chunks], {
        type: "text/csv;charset=utf-8;",
      });

      const urlObject = window.URL.createObjectURL(csvBlob);
      const link = document.createElement("a");
      link.href = urlObject;
      const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
      link.setAttribute("download", `students-${archiveStatus}-${stamp}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(urlObject);
      setExportProgress(100);
    } catch {
      if (!controller.signal.aborted) toast.error("خطا در خروجی گرفتن دانش‌آموزان")
    } finally {
      if (exportRequest.current === controller) {
        exportRequest.current = null
        setExportProgress(null)
        approxTotalRef.current = null
        setExportLoading(false)
      }
    }
  }

  const handleCreateClick = () => {
    navigate("/students/create");
  };

  const resetImportState = useCallback(() => {
    setImportRows([]);
    setImportFileName("");
    setImportSchoolId("");
    setImportDefaultPassword("");
    setUseUsernameAsPhone(DEFAULT_USE_USERNAME_AS_PHONE);
    setImportError(null);
    setImportResult(null);
    setImportPreviewPage(1);
    setVirtualRange({ start: 0, end: 40 });
    setImportUploadProgress(null);
  }, []);

  useLayoutEffect(() => {
    if (canImport || importLoading) return
    resetImportState()
    if (importModes.length) setImportMode(importModes[0])
  }, [canImport, importLoading, importModes, resetImportState])

  const handleImportModeChange = (mode) => {
    if (importLoading || !importModes.includes(mode)) return
    setImportMode(mode);
    resetImportState();
  };

  const handleImportRowChange = (index, field, value) => {
    setImportRows((prev) => {
      const next = [...prev];
      next[index] = { ...(next[index] || {}), [field]: value };
      return next;
    });
  };

  const handleRemoveImportRow = (index) => {
    setImportRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddImportRow = () => {
    const emptyRow = {};
    baseImportColumns.forEach((col) => {
      emptyRow[col] = "";
    });
    setImportRows((prev) => [...prev, emptyRow]);
  };

  const parseExcelFile = useCallback(
    async (file) => {
      if (!file) return;
      setImportLoading(true);
      setImportError(null);
      setImportResult(null);
      try {
        const XLSX = await import("xlsx");
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const sheetName = workbook.SheetNames?.[0];
        if (!sheetName) throw new Error("Sheet not found");
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        setImportRows(rows);
        setImportFileName(file.name);
        setImportPreviewPage(1);
        setVirtualRange({ start: 0, end: 40 });
      } catch (err) {
        console.error("خطا در خواندن فایل اکسل", err);
        setImportError("خواندن فایل اکسل ناموفق بود. فرمت را بررسی کنید.");
        setImportRows([]);
        setImportFileName("");
      } finally {
        setImportLoading(false);
      }
    },
    []
  );

  const handleDownloadSample = async () => {
    const XLSX = await import("xlsx")
    const sampleRows = importMode === "create"
      ? studentImportSampleRows()
      : [["username"], ["student001"], ["student002"]]
    const ws = XLSX.utils.aoa_to_sheet(sampleRows)
    ws["!cols"] = sampleRows[0].map((header) => ({ wch: Math.max(header.length + 2, 14) }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "students")
    XLSX.writeFile(wb, importModeMeta.sampleFileName)
  }

  const handleImportFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setImportError("فقط فایل xlsx قابل قبول است.");
      e.target.value = "";
      return;
    }
    const MAX_SIZE = 15 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setImportError("حجم فایل نباید بیشتر از ۱۵ مگابایت باشد.");
      e.target.value = "";
      return;
    }
    setImportError(null);
    setImportResult(null);
    parseExcelFile(file);
  };

  const handleUploadImport = async () => {
    if (!canImport || importLoading) return
    if (!importRows.length) {
      setImportError("هیچ داده‌ای برای ارسال وجود ندارد.");
      return;
    }

    if (importMode === "create" && needsSchoolSelect && !importSchoolId) {
      setImportError("انتخاب مجموعه الزامی است.");
      return;
    }

    if (importMode === "create" && !isAdminLike && !schoolsLoading && schools.length === 0) {
      setImportError("هیچ مدرسه‌ای به حساب شما اختصاص داده نشده است.");
      return;
    }

    if (importMode === "create" && importDefaultPassword && importDefaultPassword.length < 10) {
      setImportError("رمز عبور پیش‌فرض باید حداقل ۱۰ کاراکتر باشد.");
      return;
    }

    if (importMode === "create") {
      const shortPasswordIndex = importRows.findIndex((row) => {
        const password = String(row?.password ?? "");
        return password.length > 0 && password.length < 10;
      });
      if (shortPasswordIndex >= 0) {
        setImportError(`رمز عبور ردیف ${shortPasswordIndex + 2} باید حداقل ۱۰ کاراکتر باشد.`);
        return;
      }
    }

    setImportLoading(true);
    setImportError(null);
    setImportResult(null);
    setImportUploadProgress(0);
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      const sheet = XLSX.utils.json_to_sheet(importRows);
      XLSX.utils.book_append_sheet(workbook, sheet, "students");
      const wbout = XLSX.write(workbook, {
        bookType: "xlsx",
        type: "array",
      });
      const blob = new Blob([wbout], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const formData = new FormData();
      formData.append("file", blob, importFileName || importModeMeta.sampleFileName);
      if (importMode === "create") {
        const effectiveSchoolId = importSchoolId || (managerAutoSchool ? String(managerAutoSchool.id) : null);
        appendStudentCreateImportFields(formData, {
          schoolId: effectiveSchoolId,
          defaultPassword: importDefaultPassword,
          useUsernameAsPhone,
        });
      }

      const importRequest =
        importMode === "archive"
          ? importStudentArchive
          : importMode === "unarchive"
          ? importStudentUnarchive
          : importStudents;

      const raw = await importRequest(formData, {
        onUploadProgress: (evt) => {
          const total = evt?.total;
          const loaded = evt?.loaded;
          if (total && total > 0) {
            const percent = Math.min(99, Math.round((loaded / total) * 100));
            setImportUploadProgress(percent);
          } else {
            setImportUploadProgress(null);
          }
        },
      });
      const result = raw?.logId != null ? raw : (raw?.data ?? raw ?? {});
      setImportResult(result);
      setImportRows([]);
      setImportFileName("");
      setImportSchoolId("");
      setImportDefaultPassword("");
      setUseUsernameAsPhone(DEFAULT_USE_USERNAME_AS_PHONE);
      setImportPreviewPage(1);
      setVirtualRange({ start: 0, end: 40 });
      setImportUploadProgress(100);
      await fetchData(1, filters, sort);
      if (result?.failedRows > 0) {
        toast.warning("برخی ردیف‌ها ناموفق بودند. جزئیات در import logs قابل بررسی است.");
      } else if (importMode !== "create") {
        toast.success(importModeMeta.successLabel);
      }
    } catch (err) {
      const warning = archiveWarning(err, true)
      if (warning) {
        setImportError(warning)
        await fetchData(1, filters, sort)
        return
      }
      const serverMsg = err?.response?.data?.message || err?.response?.data?.errorMessage;
      setImportError(serverMsg || "ارسال ایمپورت ناموفق بود. دوباره تلاش کنید.");
    } finally {
      setImportLoading(false);
      setTimeout(() => setImportUploadProgress(null), 1000);
    }
  };

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(importRows.length / importPreviewPageSize));
    if (importPreviewPage > maxPage) {
      setImportPreviewPage(maxPage);
      setVirtualRange({ start: 0, end: 40 });
    }
  }, [importRows.length, importPreviewPage, importPreviewPageSize]);

  useEffect(() => {
    setVirtualRange({ start: 0, end: 40 });
  }, [importPreviewPage, importPreviewPageSize]);

  const handleEdit = useCallback(
    (id) => {
      navigate(`/students/${id}/edit`);
    },
    [navigate]
  );

  const openArchiveConfirm = useCallback((student) => {
    setConfirmAction({ type: "archive", student });
  }, []);

  const openUnarchiveConfirm = useCallback((student) => {
    setConfirmAction({ type: "unarchive", student });
  }, []);

  const closeConfirmAction = useCallback(() => {
    if (confirmLoading) return;
    setConfirmAction(null);
  }, [confirmLoading]);

  const handleConfirmAction = useCallback(
    async () => {
      if (!confirmAction?.student?.id) return;
      const id = confirmAction.student.id;
      try {
        setConfirmLoading(true);
        setLoading(true);
        if (confirmAction.type === "archive") {
          await archiveStudent(id);
          toast.success("دانش‌آموز آرشیو شد");
        } else {
          await unarchiveStudent(id);
          toast.success("دانش‌آموز بازگردانی شد");
        }
        await fetchData(meta.page, filters, sort);
      } catch (e) {
        const warning = archiveWarning(e)
        if (warning) {
          toast.warning(warning)
          await fetchData(meta.page, filters, sort)
        } else toast.error(e?.response?.data?.message || "تغییر وضعیت دانش‌آموز انجام نشد.")
      } finally {
        setConfirmLoading(false);
        setLoading(false);
        setConfirmAction(null);
      }
    },
    [confirmAction, meta.page, filters, sort, fetchData]
  );

  const renderSchools = useCallback((schools) => {
    if (!Array.isArray(schools) || schools.length === 0) return "-";
    const names = schools
      .map((s) => s?.name || s?.code || s?.id)
      .filter(Boolean);
    return names.length > 0 ? names.join("، ") : "-";
  }, []);

  const handleShowTags = useCallback((student) => {
    const tags = Array.isArray(student?.tags) ? student.tags : [];
    setTagModalItems(tags);
    const title =
      student?.name ||
      student?.user?.name ||
      student?.username ||
      student?.user?.username ||
      `دانش‌آموز #${student?.id ?? ""}`;
    setTagModalTitle(title);
    setTagModalOpen(true);
  }, []);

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
        header: "کد",
        accessorKey: "code",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "name",
        header: "نام",
        accessorKey: "name",
        enableColumnFilter: false,
        enableSorting: true,
        cell: (info) => {
          const message = archiveMismatch(info.row.original.archiveConsistency)
          return <>{info.getValue() || info.row.original?.user?.name || "-"}{message && <div className="small text-danger text-wrap mt-1" role="status">نیاز به بررسی — {message}</div>}</>
        },
      },
      {
        id: "username",
        header: "نام کاربری",
        accessorKey: "username",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) =>
          info.getValue() || info.row.original?.user?.username || "-",
      },
      {
        id: "ssn",
        header: "کد ملی",
        accessorKey: "ssn",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || info.row.original?.user?.ssn || "-",
      },
      {
        id: "user_id",
        header: "شناسه کاربر",
        accessorKey: "user_id",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() || "-",
      },
      {
        id: "work_shift_id",
        header: "شیفت",
        accessorKey: "work_shift_id",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => info.getValue() ?? "-",
      },
      {
        id: "schools",
        header: "مجموعه‌ها",
        accessorKey: "schools",
        enableColumnFilter: false,
        enableSorting: false,
        cell: (info) => renderSchools(info.getValue()),
      },
      {
        id: "tags",
        header: "تگ‌ها",
        accessorKey: "tags",
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const tags = row.original?.tags || [];
          if (!Array.isArray(tags) || tags.length === 0) return "-";

          const maxInline = 3;
          const inline = tags.slice(0, maxInline);
          const remaining = tags.length - inline.length;

          return (
            <div className="d-flex flex-wrap gap-1">
              {inline.map((t) => (
                <Badge key={t.id || t.name} color="info" pill className="px-2">
                  <span className="text-truncate" style={{ maxWidth: 140, display: "inline-block" }}>
                    {t.name || t.title || t.id}
                  </span>
                </Badge>
              ))}
              {remaining > 0 && (
                <Button
                  size="sm"
                  color="light"
                  className="px-2 py-0"
                  onClick={() => handleShowTags(row.original)}
                >
                  +{remaining} بیشتر
                </Button>
              )}
              {remaining <= 0 && tags.length > maxInline && (
                <Button
                  size="sm"
                  color="light"
                  className="px-2 py-0"
                  onClick={() => handleShowTags(row.original)}
                >
                  همه
                </Button>
              )}
            </div>
          );
        },
      },
      ...(archiveStatus !== "active"
        ? [
            {
              id: "deleted_at",
              header: "تاریخ آرشیو",
              accessorKey: "deleted_at",
              enableColumnFilter: false,
              enableSorting: false,
              cell: (info) => {
                const value = info.getValue();
                if (!value) return "-";
                const date = new Date(value);
                return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("fa-IR");
              },
            },
          ]
        : []),
      {
        id: "actions",
        header: "عملیات",
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const id = row.original.id;
          const isArchived = Boolean(row.original?.deleted_at);
          const showArchive = archiveStatus === "active" || (archiveStatus === "all" && !isArchived);
          const showUnarchive = archiveStatus === "archived" || (archiveStatus === "all" && isArchived);

          return (
            <div className="d-flex gap-2">
              {canShow && <Button
                color="primary"
                outline
                size="sm"
                onClick={() => setProfileStudent(row.original)}
                title="مشاهده پرونده دانش‌آموز"
              >
                <i className="bx bx-id-card ms-1" aria-hidden="true" />
                پرونده دانش‌آموز
              </Button>}
              {!isArchived && canEdit && (
                <Button
                  color="warning"
                  size="sm"
                  onClick={() => handleEdit(id)}
                >
                  ویرایش
                </Button>
              )}

              <StudentTagEditButton
                canView={Boolean(canViewStudentTags)}
                onClick={() => setTagEditorStudent(row.original)}
              />

              {showArchive && canArchive && (
                <Button
                  color="danger"
                  size="sm"
                  onClick={() => openArchiveConfirm(row.original)}
                >
                  آرشیو
                </Button>
              )}

              {showUnarchive && canUnarchive && (
                <Button
                  color="success"
                  size="sm"
                  onClick={() => openUnarchiveConfirm(row.original)}
                >
                  بازگردانی
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [
      archiveStatus,
      canArchive,
      canShow,
      canEdit,
      canUnarchive,
      canViewStudentTags,
      handleEdit,
      openArchiveConfirm,
      openUnarchiveConfirm,
      renderSchools,
      handleShowTags,
    ]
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

  const summary = studentImportSummary(importResult)

  return (
    <div className="page-content">
      <div className="container-fluid">
        <Breadcrumbs title="مدیریت دانش‌آموزان" breadcrumbItem="دانش‌آموزان" />

        {canImport && <Row className="mb-4">
          <Col lg={12}>
            <Card>
              <CardHeader className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div>
                  <h4 className="card-title mb-1">{importModeMeta.title}</h4>
                  <div className="d-flex flex-wrap gap-2">
                    {importModes.includes("create") && (
                      <Button
                        color={importMode === "create" ? "primary" : "light"}
                        size="sm"
                        onClick={() => handleImportModeChange("create")}
                        disabled={importLoading}
                      >
                        ایمپورت دانش‌آموز
                      </Button>
                    )}
                    {importModes.includes("archive") && (
                      <Button
                        color={importMode === "archive" ? "danger" : "light"}
                        size="sm"
                        onClick={() => handleImportModeChange("archive")}
                        disabled={importLoading}
                      >
                        آرشیو با Excel
                      </Button>
                    )}
                    {importModes.includes("unarchive") && (
                      <Button
                        color={importMode === "unarchive" ? "success" : "light"}
                        size="sm"
                        onClick={() => handleImportModeChange("unarchive")}
                        disabled={importLoading}
                      >
                        بازگردانی با Excel
                      </Button>
                    )}
                  </div>
                </div>
                <Button color="secondary" outline size="sm" onClick={handleDownloadSample}>
                  <i className="bx bx-download me-1" />
                  دانلود فایل نمونه
                </Button>
              </CardHeader>
              <CardBody>
                <Alert color="info" className="mb-4 py-2 small border-0" style={{ background: "rgba(var(--bs-info-rgb), 0.08)" }}>
                  <div className="mb-1">
                    <strong>ستون‌های پشتیبانی‌شده:</strong>{" "}
                    <span className="text-muted">
                      {importModeMeta.supportedColumns}
                    </span>
                  </div>
                  <div className="text-muted">
                    {importModeMeta.helpText}
                    {!isAdminLike && <div className="mt-2">
                      {importMode === "create"
                        ? "ویرایش حساب قبلی فقط برای دانش‌آموزی مجاز است که تنها عضو مجموعه مقصد باشد. نام کاربری و تلفن نباید به دو حساب متفاوت تعلق داشته باشند."
                        : "برای تغییر وضعیت دانش‌آموز باید به همه مجموعه‌های او دسترسی داشته باشید."}
                      {" "}حساب دارای نقش دیگری یا مجوز مستقیم را به ادمین ارجاع دهید. نتیجه هر ردیف را در گزارش ورود فایل بررسی کنید.
                    </div>}
                  </div>
                </Alert>

                {importError && (
                  <Alert color="danger" className="mb-3">
                    {importError}
                  </Alert>
                )}

                {importResult && (
                  <Alert color={summary.color} className="mb-3">
                    <div className="d-flex align-items-center gap-2 flex-wrap mb-2">
                      <i className={`bx ${summary.icon} fs-5`} />
                      <strong>{summary.title}</strong>
                      {importResult.logId != null && (
                        <span className="text-muted small">شناسه لاگ: {importResult.logId}</span>
                      )}
                    </div>
                    <div className="d-flex gap-4 flex-wrap">
                      {importResult.totalRows != null && (
                        <span>
                          <span className="text-muted small d-block">کل ردیف‌ها</span>
                          <strong>{importResult.totalRows.toLocaleString("fa-IR")}</strong>
                        </span>
                      )}
                      {importResult.processedRows != null && (
                        <span>
                          <span className="text-muted small d-block">پردازش موفق</span>
                          <strong className="text-success">{importResult.processedRows.toLocaleString("fa-IR")}</strong>
                        </span>
                      )}
                      {importResult.failedRows > 0 && (
                        <span>
                          <span className="text-muted small d-block">ناموفق</span>
                          <strong className="text-danger">{importResult.failedRows.toLocaleString("fa-IR")}</strong>
                        </span>
                      )}
                    </div>
                    {summary.conflicts && (
                      <div className="mt-2">
                        ثبت هم‌زمان برای ردیف‌های زیر در گزارش ورود فایل شناسایی شد. پس از بررسی فهرست دانش‌آموزان، فقط ردیف‌های لازم را دوباره ارسال کنید.
                        <div className="mt-1 text-break" style={{ maxHeight: 120, overflowY: "auto" }}>{summary.conflicts}</div>
                      </div>
                    )}
                    {importResult.errorMessage && (
                      <div className="mt-2 small text-muted">{importResult.errorMessage}</div>
                    )}
                  </Alert>
                )}

                {(importLoading || importUploadProgress !== null) && (
                  <div className="mb-3">
                    <Label className="form-label d-flex justify-content-between">
                      <span>
                        {importUploadProgress !== null
                          ? "در حال آپلود فایل..."
                          : "در حال خواندن فایل..."}
                      </span>
                      {importUploadProgress != null ? <span>%{importUploadProgress}</span> : null}
                    </Label>
                    <Progress
                      animated={importUploadProgress === null}
                      striped
                      color="primary"
                      value={importUploadProgress ?? 50}
                    />
                  </div>
                )}

                <Row className="g-3 align-items-end mb-4">
                  <Col md="4">
                    <Label className="form-label">فایل اکسل (.xlsx)</Label>
                    <Input
                      type="file"
                      accept=".xlsx"
                      onChange={handleImportFileChange}
                      disabled={importLoading}
                    />
                    {importFileName && (
                      <div className="mt-1 text-muted" style={{ fontSize: "0.85rem" }}>
                        <i className="bx bx-file me-1" />
                        {importFileName}
                        {importRows.length > 0 && (
                          <span className="ms-2 badge bg-secondary rounded-pill">
                            {importRows.length.toLocaleString("fa-IR")} ردیف
                          </span>
                        )}
                      </div>
                    )}
                  </Col>

                  {importMode === "create" && (
                    <Col md="3">
                      <Label className="form-label">رمز عبور پیش‌فرض</Label>
                      <Input
                        type="text"
                        value={importDefaultPassword}
                        onChange={(e) => setImportDefaultPassword(e.target.value)}
                        placeholder="اختیاری — حداقل ۱۰ کاراکتر"
                        disabled={importLoading}
                      />
                    </Col>
                  )}

                  {importMode === "create" && needsSchoolSelect && (
                    <Col md="3">
                      <Label className="form-label">
                        مجموعه{" "}
                        <span className="text-danger fw-bold">*</span>
                      </Label>
                      <SchoolSelect
                        
                        value={importSchoolId}
                        onChange={(e) => setImportSchoolId(e.target.value)}
                        disabled={importLoading || schoolsLoading}
                      >
                        <option value="">
                          {schoolsLoading ? "در حال بارگذاری..." : "انتخاب مجموعه..."}
                        </option>
                        {schools.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.name || s.title || `مجموعه ${s.id}`}
                          </option>
                        ))}
                      </SchoolSelect>
                    </Col>
                  )}

                  {importMode === "create" && managerAutoSchool && (
                    <Col md="3">
                      <Label className="form-label">مجموعه</Label>
                      <div
                        className="border rounded px-3 py-2"
                        style={{ background: "rgba(var(--bs-success-rgb), 0.06)", fontSize: "0.9rem", minHeight: 38, display: "flex", flexDirection: "column", justifyContent: "center" }}
                      >
                        <div>
                          <i className="bx bxs-school me-1 text-success" />
                          <strong>{managerAutoSchool.name || managerAutoSchool.title || `مجموعه ${managerAutoSchool.id}`}</strong>
                        </div>
                        <div className="text-muted" style={{ fontSize: "0.78rem" }}>خودکار انتخاب می‌شود</div>
                      </div>
                    </Col>
                  )}

                  {importMode === "create" && (
                    <Col md="5">
                      <UsernameAsPhoneSwitch
                        checked={useUsernameAsPhone}
                        disabled={importLoading}
                        onChange={setUseUsernameAsPhone}
                      />
                    </Col>
                  )}

                  <Col md={needsSchoolSelect || managerAutoSchool ? 2 : 5} className="d-flex gap-2 align-items-end">
                    <Button
                      color="secondary"
                      outline
                      onClick={handleAddImportRow}
                      disabled={importLoading}
                      title="افزودن ردیف دستی"
                    >
                      <i className="bx bx-plus me-1" />
                      ردیف دستی
                    </Button>
                    <Button
                      color="danger"
                      outline
                      onClick={() => {
                        setImportRows([])
                        setImportFileName("")
                        setImportResult(null)
                      }}
                      disabled={importLoading || importRows.length === 0}
                      title="پاک‌کردن داده‌ها"
                    >
                      <i className="bx bx-trash me-1" />
                      پاک‌کردن
                    </Button>
                  </Col>
                </Row>

                {importRows.length > 0 && (
                  <div className="table-responsive mb-3">
                    <div className="d-flex flex-wrap justify-content-between align-items-center mb-2 gap-2">
                      <div className="text-muted" style={{ fontSize: "0.9rem" }}>
                        مجموع ردیف‌ها:{" "}
                        <strong className="text-dark">{importRows.length.toLocaleString("fa-IR")}</strong>
                      </div>
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className="text-muted" style={{ fontSize: "0.9rem" }}>
                          اندازه صفحه
                        </span>
                        <Input
                          type="number"
                          min="50"
                          max="2000"
                          value={importPreviewPageSize}
                          onChange={(e) =>
                            setImportPreviewPageSize(
                              Math.max(50, Math.min(2000, Number(e.target.value) || 200))
                            )
                          }
                          bsSize="sm"
                          style={{ width: 90 }}
                        />
                        <span className="text-muted" style={{ fontSize: "0.9rem" }}>
                          صفحه
                        </span>
                        <Input
                          type="number"
                          min="1"
                          max={Math.max(
                            1,
                            Math.ceil(importRows.length / importPreviewPageSize)
                          )}
                          value={importPreviewPage}
                          onChange={(e) =>
                            setImportPreviewPage(Math.max(1, Number(e.target.value) || 1))
                          }
                          bsSize="sm"
                          style={{ width: 90 }}
                        />
                        <span className="text-muted" style={{ fontSize: "0.9rem" }}>
                          / {Math.max(1, Math.ceil(importRows.length / importPreviewPageSize))}
                        </span>
                      </div>
                    </div>
                    <table className="table table-sm table-bordered align-middle">
                      <thead className="table-light">
                        <tr>
                          <th style={{ width: 40 }}>#</th>
                          {previewColumns.map((col) => (
                            <th key={col}>{col}</th>
                          ))}
                          <th style={{ width: 80 }}>حذف</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td colSpan={previewColumns.length + 2} style={{ padding: 0 }}>
                            <div
                              style={{ maxHeight: 480, overflowY: "auto" }}
                              onScroll={(e) => {
                                const scrollTop = e.currentTarget.scrollTop;
                                const start = Math.max(
                                  0,
                                  Math.floor(scrollTop / ROW_HEIGHT) - VIRTUAL_BUFFER
                                );
                                const end = Math.min(
                                  totalPageRows,
                                  start + Math.ceil(480 / ROW_HEIGHT) + VIRTUAL_BUFFER * 2
                                );
                                setVirtualRange({ start, end });
                              }}
                            >
                              <table className="table table-sm mb-0">
                                <tbody>
                                  {visibleStart > 0 && (
                                    <tr style={{ height: visibleStart * ROW_HEIGHT }}>
                                      <td colSpan={previewColumns.length + 2} />
                                    </tr>
                                  )}
                                  {pagedImportRows
                                    .slice(visibleStart, visibleEnd)
                                    .map((row, idx) => {
                                      const absoluteIndex =
                                        (importPreviewPage - 1) * importPreviewPageSize +
                                        visibleStart +
                                        idx;
                                      return (
                                        <tr key={`import-row-${absoluteIndex}`}>
                                          <td style={{ width: 40 }}>{absoluteIndex + 1}</td>
                                          {previewColumns.map((col) => (
                                            <td key={`${absoluteIndex}-${col}`}>
                                              <Input
                                                bsSize="sm"
                                                value={row?.[col] ?? ""}
                                                onChange={(e) =>
                                                  handleImportRowChange(
                                                    absoluteIndex,
                                                    col,
                                                    e.target.value
                                                  )
                                                }
                                              />
                                            </td>
                                          ))}
                                          <td style={{ width: 80 }} className="text-center">
                                            <Button
                                              color="danger"
                                              size="sm"
                                              outline
                                              onClick={() => handleRemoveImportRow(absoluteIndex)}
                                              disabled={importLoading}
                                            >
                                              حذف
                                            </Button>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  {visibleEnd < totalPageRows && (
                                    <tr
                                      style={{
                                        height: Math.max(0, totalPageRows - visibleEnd) * ROW_HEIGHT,
                                      }}
                                    >
                                      <td colSpan={previewColumns.length + 2} />
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="d-flex justify-content-between align-items-center mt-2">
                  <div className="text-muted small">
                    {importRows.length > 0 && !importLoading && (
                      <span>
                        <i className="bx bx-info-circle me-1" />
                        {importRows.length.toLocaleString("fa-IR")} ردیف آماده آپلود
                      </span>
                    )}
                  </div>
                  <Button
                    color="primary"
                    onClick={handleUploadImport}
                    disabled={importLoading || importRows.length === 0 || (importMode === "create" && !isAdminLike && !schoolsLoading && schools.length === 0)}
                  >
                    {importLoading ? (
                      <>
                        <i className="bx bx-loader-alt bx-spin me-1" />
                        در حال ارسال...
                      </>
                    ) : (
                      <>
                        <i className="bx bx-upload me-1" />
                        {importModeMeta.uploadLabel}
                      </>
                    )}
                  </Button>
                </div>
              </CardBody>
            </Card>
          </Col>
        </Row>}

        <Row>
          <Col lg={12}>
            <Card>
              <CardHeader className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div>
                  <h4 className="card-title mb-2">لیست دانش‌آموزان</h4>
                  <div className="btn-group btn-group-sm" role="group" aria-label="وضعیت آرشیو">
                    <Button
                      color={archiveStatus === "active" ? "primary" : "light"}
                      onClick={() => handleArchiveStatusChange("active")}
                      disabled={loading}
                    >
                      فعال‌ها
                    </Button>
                    <Button
                      color={archiveStatus === "archived" ? "primary" : "light"}
                      onClick={() => handleArchiveStatusChange("archived")}
                      disabled={loading}
                    >
                      آرشیو
                    </Button>
                    <Button
                      color={archiveStatus === "all" ? "primary" : "light"}
                      onClick={() => handleArchiveStatusChange("all")}
                      disabled={loading}
                    >
                      همه
                    </Button>
                  </div>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    color="success"
                    outline
                    onClick={handleExport}
                    disabled={exportLoading}
                  >
                    {exportLoading ? "در حال دریافت..." : "خروجی CSV"}
                  </Button>
                  {canCreate && (isAdminLike || schoolsLoading || schools.length > 0) && (
                    <Button
                      color="primary"
                      onClick={handleCreateClick}
                      style={{ whiteSpace: "nowrap" }}
                    >
                      + دانش‌آموز جدید
                    </Button>
                  )}
                </div>
              </CardHeader>

              <CardBody>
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

                <Form onSubmit={handleSearchSubmit} className="mb-3">
                  <Row className="g-2 align-items-end">
                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">نام</Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="mdi mdi-account" />
                        </InputGroupText>
                        <Input
                          type="text"
                          name="name"
                          value={filters.name}
                          onChange={handleFilterChange}
                          placeholder="مثلاً زهرا داداشی"
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">نام تگ (جستجوی جزئی)</Label>
                      <InputGroup>
                        <InputGroupText>
                          <i className="bx bx-purchase-tag-alt" />
                        </InputGroupText>
                        <Input
                          type="text"
                          name="tag"
                          value={filters.tag}
                          onChange={handleFilterChange}
                          placeholder="مثلاً پایه نهم ..."
                        />
                      </InputGroup>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">شناسه تگ (parent_tags.id)</Label>
                      <Input
                        type="number"
                        name="tagId"
                        value={filters.tagId}
                        onChange={handleFilterChange}
                        placeholder="مثلاً 565"
                      />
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
                          placeholder="مثلاً 24880680176"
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
                      <Label className="form-label">مدرسه</Label>
                      <SchoolSelect  name="schoolId" value={filters.schoolId} onChange={handleFilterChange} disabled={schoolsLoading}>
                        <option value="">همه مدرسه‌ها</option>
                        {schools.map((school) => <option key={school.id} value={school.id}>{school.name || school.title || `مدرسه ${school.id}`}</option>)}
                      </SchoolSelect>
                    </Col>

                    <Col xl="3" lg="4" md="6">
                      <Label className="form-label">شناسه کاربر</Label>
                      <Input type="number" min="1" name="userId" value={filters.userId} onChange={handleFilterChange} placeholder="شناسه دقیق user" />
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

      <StudentProfileModal
        isOpen={Boolean(profileStudent)}
        student={profileStudent}
        activeSchoolId={filters.schoolId}
        onClose={() => setProfileStudent(null)}
      />

      <StudentTagsModal
        open={Boolean(tagEditorStudent)}
        student={tagEditorStudent}
        activeSchoolId={filters.schoolId}
        canEdit={Boolean(canEditStudentTags)}
        onClose={() => setTagEditorStudent(null)}
        onSaved={() => fetchData(meta.page, filters, sort)}
      />

      <Modal isOpen={tagModalOpen} toggle={() => setTagModalOpen(false)} size="lg" centered>
        <ModalHeader toggle={() => setTagModalOpen(false)}>
          تگ‌های {tagModalTitle}
        </ModalHeader>
        <ModalBody>
          {tagModalItems.length === 0 ? (
            <div className="text-muted">تگی ثبت نشده است.</div>
          ) : (
            <div className="d-flex flex-wrap gap-2">
              {tagModalItems.map((t) => (
                <Badge key={t.id || t.name} color="info" pill className="px-3 py-2">
                  <div className="fw-semibold">{t.name || t.title || t.id}</div>
                  <div className="text-muted small">
                    {t.school_id ? `مجموعه: ${t.school_id}` : ""}
                    {t.parent_id ? ` | والد: ${t.parent_id}` : ""}
                  </div>
                </Badge>
              ))}
            </div>
          )}
        </ModalBody>
      </Modal>

      <DeleteModal
        show={!!confirmAction}
        loading={confirmLoading}
        onCloseClick={closeConfirmAction}
        onDeleteClick={handleConfirmAction}
        message={
          confirmAction?.type === "archive"
            ? "این دانش‌آموز آرشیو شود؟ نشست‌های فعال و کدهای یک‌بارمصرف استفاده‌نشده باطل می‌شوند."
            : "این دانش‌آموز بازگردانده شود؟ پس از بازگردانی حساب آرشیوی، ورود مجدد لازم است."
        }
        confirmText={confirmAction?.type === "archive" ? "آرشیو" : "بازگردانی"}
        loadingText={confirmAction?.type === "archive" ? "در حال آرشیو..." : "در حال بازگردانی..."}
        confirmColor={confirmAction?.type === "archive" ? "danger" : "success"}
        icon={confirmAction?.type === "archive" ? "mdi mdi-archive-arrow-down-outline" : "mdi mdi-archive-arrow-up-outline"}
      />
    </div>
  );
};

export default StudentList;
