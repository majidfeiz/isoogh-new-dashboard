import { SearchableSchoolSelect } from "../../components/Common/SchoolSelect.jsx";
import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactSelect from "react-select";
import { Alert, Button, Card, CardBody, Col, Form, FormGroup, Label, Row } from "reactstrap";
import { useNavigate, useParams } from "react-router-dom";
import Breadcrumbs from "../../components/Common/Breadcrumb";
import { useAuth } from "../../context/AuthContext.jsx";
import { createDataManager, getDataManager, updateDataManager } from "../../services/dataManagerService.jsx";
import { getUsers } from "../../services/userService.jsx";
import { getSchools } from "../../services/schoolService.jsx";

const backendMessage = (error) => { const message = error?.response?.data?.message; return Array.isArray(message) ? message.join("، ") : message || error?.response?.data?.error || "ذخیره مدیر داده انجام نشد."; };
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
export default function DataManagerForm({ readOnly = false }) {
  const { id } = useParams(); const navigate = useNavigate(); const { selectedSchoolId } = useAuth();
  const [form, setForm] = useState({ userId: "", schoolId: selectedSchoolId || "" }); const [users, setUsers] = useState([]); const [schools, setSchools] = useState([]); const [alert, setAlert] = useState(""); const [loading, setLoading] = useState(false); const [optionsLoading, setOptionsLoading] = useState(false); const searchTimer = useRef(null);
  const loadOptions = (search = "") => { setOptionsLoading(true); Promise.all([getUsers({ page: 1, limit: 100, search }), getSchools({ page: 1, limit: 100, search })]).then(([u, s]) => { setUsers((current) => [...current, ...u.items].filter((item, index, list) => list.findIndex((candidate) => String(candidate.id) === String(item.id)) === index)); setSchools((current) => [...current, ...s.items].filter((item, index, list) => list.findIndex((candidate) => String(candidate.id) === String(item.id)) === index)); }).catch((e) => setAlert(backendMessage(e))).finally(() => setOptionsLoading(false)); };
  useEffect(() => { loadOptions(); return () => clearTimeout(searchTimer.current); }, []);
  useEffect(() => { if (!id || !selectedSchoolId) return; setLoading(true); getDataManager(id, selectedSchoolId).then((item) => { const user = item.user; const school = item.school; if (user?.id) setUsers((current) => [user, ...current.filter((entry) => String(entry.id) !== String(user.id))]); if (school?.id) setSchools((current) => [school, ...current.filter((entry) => String(entry.id) !== String(school.id))]); setForm({ userId: item.userId ?? item.user_id ?? user?.id ?? "", schoolId: item.schoolId ?? item.school_id ?? school?.id ?? selectedSchoolId }); }).catch((e) => setAlert(backendMessage(e))).finally(() => setLoading(false)); }, [id, selectedSchoolId]);
  const userOptions = useMemo(() => users.map((user) => ({ value: String(user.id), label: user.name || user.fullName || user.username || `کاربر ${user.id}` })), [users]);
  const schoolOptions = useMemo(() => schools.map((school) => ({ value: String(school.id), label: school.name || school.title || `مجموعه ${school.id}` })), [schools]);
  const searchOptions = (value, action) => { if (action.action !== "input-change") return value; clearTimeout(searchTimer.current); searchTimer.current = setTimeout(() => loadOptions(value.trim()), 350); return value; };
  const submit = async (event) => { event.preventDefault(); if (!form.userId || !form.schoolId) return; setLoading(true); setAlert(""); try { if (id) await updateDataManager(id, selectedSchoolId, form); else await createDataManager(form); navigate("/data-managers"); } catch (e) { setAlert(backendMessage(e)); } finally { setLoading(false); } };
  return <div className="page-content"><div className="container-fluid"><Breadcrumbs title="مدیران داده" breadcrumbItem={readOnly ? "جزئیات" : id ? "ویرایش" : "ایجاد"}/><Row><Col lg={8}><Card><CardBody>{alert && <Alert color="danger">{alert}</Alert>}<Form onSubmit={submit}><Row><Col md={6}><FormGroup><Label htmlFor="data-manager-user">کاربر</Label><Select inputId="data-manager-user" isRtl isSearchable isClearable={!readOnly} isDisabled={readOnly || loading} isLoading={optionsLoading} options={userOptions} value={userOptions.find((option) => option.value === String(form.userId)) || null} placeholder="نام یا شناسه کاربر را جستجو کنید" noOptionsMessage={() => "کاربری یافت نشد"} loadingMessage={() => "در حال جستجو…"} filterOption={() => true} onInputChange={searchOptions} onChange={(option) => setForm({ ...form, userId: option?.value || "" })}/>{!form.userId && <small className="text-danger d-block mt-1">کاربر الزامی است.</small>}</FormGroup></Col><Col md={6}><FormGroup><Label htmlFor="data-manager-school">مجموعه</Label><SearchableSchoolSelect inputId="data-manager-school" isRtl isSearchable isClearable={!readOnly} isDisabled={readOnly || loading} isLoading={optionsLoading} options={schoolOptions} value={schoolOptions.find((option) => option.value === String(form.schoolId)) || null} placeholder="نام یا شناسه مجموعه را جستجو کنید" noOptionsMessage={() => "مجموعه‌ای یافت نشد"} loadingMessage={() => "در حال جستجو…"} filterOption={() => true} onInputChange={searchOptions} onChange={(option) => setForm({ ...form, schoolId: option?.value || "" })}/>{!form.schoolId && <small className="text-danger d-block mt-1">مجموعه الزامی است.</small>}</FormGroup></Col></Row><div className="d-flex gap-2">{!readOnly && <Button type="submit" color="primary" disabled={loading || !form.userId || !form.schoolId}>ذخیره</Button>}<Button type="button" onClick={() => navigate(-1)}>بازگشت</Button></div></Form></CardBody></Card></Col></Row></div></div>;
}
