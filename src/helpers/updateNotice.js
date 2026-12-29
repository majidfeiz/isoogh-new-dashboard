// Do not reload automatically while a form or a payment callback is open.
export function showUpdateNotice() {
  if (document.getElementById("panel-update-notice")) return
  const notice = document.createElement("aside")
  notice.id = "panel-update-notice"
  notice.dir = "rtl"
  notice.className = "alert alert-warning fixed-top"
  notice.setAttribute("role", "alert")
  notice.textContent = "بخشی از پنل بارگیری نشد. اتصال را بررسی کنید و پس از ذخیره اطلاعات صفحه را تازه کنید. "
  const button = document.createElement("button")
  button.type = "button"
  button.className = "btn btn-sm btn-outline-dark"
  button.textContent = "تازه‌سازی"
  button.onclick = () => window.location.reload()
  notice.appendChild(button)
  document.body.appendChild(notice)
}
