import React, { useCallback, useEffect, useState } from "react"
import { Alert, Badge, Button, Card, CardBody, Container, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Spinner, Table } from "reactstrap"
import { toast } from "react-toastify"
import Breadcrumbs from "../../components/Common/Breadcrumb.jsx"
import Paginations from "../../components/Common/Paginations.jsx"
import { useAuth } from "../../context/AuthContext.jsx"

import { getAdminSessions, revokeAdminSession, revokeAllSessions, revokeAllUserSessions } from "../../services/sessionService.jsx"

const date = (value) => value ? new Date(value).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" }) : "—"
const shortUa = (value = "") => /Edg/i.test(value) ? "Edge" : /Chrome/i.test(value) ? "Chrome" : /Firefox/i.test(value) ? "Firefox" : /Safari/i.test(value) ? "Safari" : value.slice(0, 35) || "—"
export default function AdminSessions() { const auth = useAuth(); const { user } = auth; const isAdmin=(user?.roles||[]).some(role=>(typeof role==="string"?role:role?.name)==="admin"); const hasPermission=permission=>isAdmin&&auth.hasPermission(permission); const [search,setSearch]=useState(""); const [applied,setApplied]=useState(""); const [page,setPage]=useState(1); const [items,setItems]=useState([]); const [meta,setMeta]=useState({page:1,limit:20,total:0,lastPage:1}); const [loading,setLoading]=useState(true); const [revoking,setRevoking]=useState(false); const [confirm,setConfirm]=useState(false); const [phrase,setPhrase]=useState(""); const [includeCurrent,setIncludeCurrent]=useState(false)
  useEffect(()=>{const timer=setTimeout(()=>{setApplied(search.trim());setPage(1)},400);return()=>clearTimeout(timer)},[search])
  const load=useCallback(async()=>{setLoading(true);try{const result=await getAdminSessions({search:applied,page,limit:20});setItems(result.items);setMeta(result.pagination)}finally{setLoading(false)}},[applied,page]); useEffect(()=>{load()},[load])
  const revoke=async id=>{if(!window.confirm("این دستگاه اخراج شود؟"))return;await revokeAdminSession(id);toast.success("نشست ابطال شد.");load()}; const revokeUser=async id=>{if(!window.confirm("همه دستگاه‌های این کاربر اخراج شوند؟"))return;await revokeAllUserSessions(id);toast.success("نشست‌های کاربر ابطال شدند.");load()}
  const closeConfirm = () => {
    setConfirm(false)
    setPhrase("")
    setIncludeCurrent(false)
  }
  const globalRevoke = async () => {
    if (revoking || phrase !== "اخراج همه کاربران") return
    setRevoking(true)
    try {
      const result = await revokeAllSessions(includeCurrent)
      toast.success(`${result?.revokedCount ?? 0} نشست ابطال شد.`)
      if (!includeCurrent) await load()
    } catch {
      // The HTTP client displays the server error or the explicit re-login action.
    } finally {
      setRevoking(false)
      closeConfirm()
    }
  }
  return <div className="page-content"><Container fluid><Breadcrumbs title="امنیت" breadcrumbItem="امنیت و نشست‌های فعال"/><Card><CardBody><div className="d-flex gap-2"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جستجو نام، نام کاربری، موبایل یا کد ملی"/>{hasPermission("auth.sessions.revoke-global")&&<Button color="danger" onClick={()=>setConfirm(true)}>اخراج اضطراری همه</Button>}</div></CardBody></Card><Card><CardBody>{loading?<div className="text-center py-5"><Spinner/></div>:!items.length?<Alert color="info">نشست فعالی یافت نشد.</Alert>:<Table responsive hover><thead><tr><th>کاربر</th><th>شناسه‌ها</th><th>IP</th><th>مرورگر</th><th>Remember</th><th>ایجاد/انقضا</th><th/></tr></thead><tbody>{items.map(x=><tr key={x.sessionId||x.id}><td>{x.userName||x.name||"—"}<small className="d-block">{x.username||"—"} / {x.phone||"—"}</small></td><td>User: {x.userId}<br/>Session: {x.sessionId||x.id}</td><td>{x.isCurrent && <strong>نشست جاری </strong>}{x.ip||x.ip_address||"—"}</td><td title={x.userAgent||x.user_agent}>{shortUa(x.userAgent||x.user_agent)}</td><td><Badge color={(x.rememberMe??x.remember_me)?"success":"secondary"}>{(x.rememberMe??x.remember_me)?"بله":"خیر"}</Badge></td><td>{date(x.createdAt||x.created_at)}<br/>{date(x.expiresAt||x.expires_at)}</td><td><div className="d-flex gap-1">{hasPermission("auth.sessions.revoke")&&<Button size="sm" outline color="danger" onClick={()=>revoke(x.sessionId||x.id)}>اخراج دستگاه</Button>}{hasPermission("auth.sessions.revoke-all")&&<Button size="sm" color="danger" onClick={()=>revokeUser(x.userId)}>اخراج کاربر</Button>}</div></td></tr>)}</tbody></Table>}<Paginations perPageData={meta.limit} data={items} totalRecords={meta.total} totalPages={meta.lastPage} currentPage={meta.page} setCurrentPage={setPage}/></CardBody></Card><Modal isOpen={confirm} toggle={revoking ? undefined : closeConfirm} centered><ModalHeader toggle={revoking ? undefined : closeConfirm}>اخراج اضطراری همه کاربران</ModalHeader><ModalBody><Alert color="danger">نشست‌های کاربران باطل می‌شوند. ورود مستقیم در پنج دقیقه اخیر لازم است.</Alert><Label>برای تأیید عبارت «اخراج همه کاربران» را وارد کنید</Label><Input value={phrase} onChange={e=>setPhrase(e.target.value)}/><Label check className="mt-3"><Input type="checkbox" checked={includeCurrent} onChange={e=>setIncludeCurrent(e.target.checked)}/>{" "}نشست فعلی من نیز باطل شود</Label></ModalBody><ModalFooter><Button disabled={revoking} onClick={closeConfirm}>انصراف</Button><Button color="danger" disabled={revoking || phrase!=="اخراج همه کاربران"} onClick={globalRevoke}>اجرای اخراج سراسری</Button></ModalFooter></Modal></Container></div>
}
