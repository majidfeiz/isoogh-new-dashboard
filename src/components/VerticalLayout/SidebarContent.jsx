import { submissionScope } from "../../helpers/incomingSubmissionUtils.js"
import PropTypes from "prop-types";
import React, { useCallback, useEffect, useMemo, useRef } from "react";

// Scrollbar
import SimpleBar from "simplebar-react";

// MetisMenu
import MetisMenu from "metismenujs";
import { Link, useLocation } from "react-router-dom";
import withRouter from "../Common/withRouter";

// i18n
import { withTranslation } from "react-i18next";

// access control
import { useAuth } from "../../context/AuthContext.jsx"; // مسیرت اگر فرق دارد تغییر بده

const SidebarContent = (props) => {
  const path = useLocation();

  // ✅ به جای ref خود SimpleBar، ref روی scrollable node می‌گیریم
  const scrollRef = useRef(null);

  // ✅ اگر provider نبود هم اپ نپره (ولی با App.jsx که درست کردی باید OK باشه)
  const auth = useAuth?.() ?? null;

  // normalize permissions از /auth/me: می‌تونه string[] یا object[] یا effectivePermissions باشه
  const permissionList = useMemo(() => {
    if (!auth) return [];

    const toStrings = (list) =>
      (list || []).map((p) => (typeof p === "string" ? p.trim() : p?.name?.trim())).filter(Boolean);

    const source = auth.user?.effectivePermissions ?? auth.permissions ?? auth.user?.permissions
    return toStrings(source).map(name => name.toLowerCase())
  }, [auth?.permissions, auth?.user?.effectivePermissions, auth?.user?.permissions]);

  const hasPermission = useCallback(
    (perm) => permissionList.includes(perm),
    [permissionList]
  );

  const hasAnyPermission = useCallback(
    (perms) => (perms || []).some((p) => permissionList.includes(p)),
    [permissionList]
  );

  const roleList = useMemo(() => (auth?.user?.roles || [])
    .map((role) => typeof role === "string" ? role.trim().toLowerCase() : role?.name?.trim().toLowerCase())
    .filter(Boolean), [auth?.user?.roles]);
  const hasAnyRole = useCallback((roles) => !roles?.length || roles.some((role) => roleList.includes(role)), [roleList]);

  const permissionsReady =
    permissionList.length > 0 ||
    Array.isArray(auth?.permissions) ||
    Array.isArray(auth?.user?.effectivePermissions) ||
    Array.isArray(auth?.user?.permissions);

  const activateParentDropdown = useCallback((item) => {
    if (!item) return;

    item.classList.add("active");
    const parent = item.parentElement;
    const parent2El = parent?.childNodes?.[1];

    if (parent2El && parent2El.id !== "side-menu") {
      parent2El.classList.add("mm-show");
    }

    if (parent) {
      parent.classList.add("mm-active");
      const parent2 = parent.parentElement;

      if (parent2) {
        parent2.classList.add("mm-show"); // ul

        const parent3 = parent2.parentElement; // li
        if (parent3) {
          parent3.classList.add("mm-active");
          parent3.childNodes?.[0]?.classList.add("mm-active");

          const parent4 = parent3.parentElement; // ul
          if (parent4) {
            parent4.classList.add("mm-show");
            const parent5 = parent4.parentElement;
            if (parent5) {
              parent5.classList.add("mm-show");
              parent5.childNodes?.[0]?.classList.add("mm-active");
            }
          }
        }
      }
      scrollElement(item);
    }
  }, []);

  const removeActivation = (items) => {
    if (!items) return;

    for (let i = 0; i < items.length; ++i) {
      const item = items[i];
      const parent = items[i]?.parentElement;

      if (item?.classList?.contains("active")) item.classList.remove("active");

      if (!parent) continue;

      const parent2El =
        parent.childNodes && parent.childNodes.length && parent.childNodes[1]
          ? parent.childNodes[1]
          : null;

      if (parent2El && parent2El.id !== "side-menu") {
        parent2El.classList.remove("mm-show");
      }

      parent.classList.remove("mm-active");

      const parent2 = parent.parentElement;
      if (!parent2) continue;

      parent2.classList.remove("mm-show");

      const parent3 = parent2.parentElement;
      if (!parent3) continue;

      parent3.classList.remove("mm-active");
      parent3.childNodes?.[0]?.classList.remove("mm-active");

      const parent4 = parent3.parentElement;
      if (!parent4) continue;

      parent4.classList.remove("mm-show");

      const parent5 = parent4.parentElement;
      if (!parent5) continue;

      parent5.classList.remove("mm-show");
      parent5.childNodes?.[0]?.classList.remove("mm-active");
    }
  };

  const activeMenu = useCallback(() => {
    const pathName = path?.pathname || "";
    const ul = document.getElementById("side-menu");
    if (!ul) return;

    const items = ul.getElementsByTagName("a");
    if (!items) return;

    removeActivation(items);

    let matchingMenuItem = null;
    for (let i = 0; i < items.length; ++i) {
      if (pathName === items[i].pathname) {
        matchingMenuItem = items[i];
        break;
      }
    }

    if (matchingMenuItem) activateParentDropdown(matchingMenuItem);
  }, [path?.pathname, activateParentDropdown]);

  function scrollElement(item) {
    if (!item) return;
    const scrollEl = scrollRef.current; // ✅ همین!
    if (!scrollEl) return;

    const currentPosition = item.offsetTop || 0;
    if (currentPosition > window.innerHeight) {
      scrollEl.scrollTop = currentPosition - 300;
    }
  }

  const submissionTitle = submissionScope(auth?.user).title
  // Menu config
  const menuItems = useMemo(
    () => [
      {
        type: "item",
        label: "داشبورد",
        icon: "bx bx-home-circle",
        to: "/dashboard",
        permission: null,
      },
      {
        type: "item",
        label: "پایش زنده",
        icon: "bx bx-pulse",
        to: "/live-monitor",
        roles: ["admin", "manager"],
        permission: "live-monitor.index",
      },
      {
        type: "item",
        label: "چت آنلاین",
        icon: "bx bx-chat",
        to: "/chat",
        permission: null,
      },
      {
        type: "group",
        label: "مالی و اشتراک",
        icon: "bx bx-receipt",
        permissionAny: ["billing.invoices.index", "billing.pricing.show", "billing.wallet.show", "billing.auto-invoices.index", "audit-logs.index", "billing.gateway-logs.index", "billing.call-access.index", "billing.auto-invoices.manage"],
        children: [
          { label: "فاکتورها", to: "/billing/invoices", permission: "billing.invoices.index" },
          { label: "کیف پول", to: "/billing/wallet", permission: "billing.wallet.show", excludeRoles: ["data_manager"] },
          { label: "کیف پول مجموعه‌ها", to: "/billing/wallets", permission: "billing.wallet.show", excludeRoles: ["data_manager"] },
          { label: "لاگ عملیات پرداخت", to: "/billing/payment-logs", permission: "audit-logs.index", excludeRoles: ["data_manager"] },
          { label: "لاگ درگاه پرداخت", to: "/billing/gateway-logs", permission: "billing.gateway-logs.index", excludeRoles: ["data_manager"] },
          { label: "صدور خودکار", to: "/billing/auto-invoices", permission: "billing.auto-invoices.index" },
          { label: "تنظیم قیمت", to: "/billing/pricing", permission: "billing.pricing.show" },
          { label: "خطاهای ظرفیت فرم", to: "/billing/capacity-cases", permission: "billing.auto-invoices.manage", roles: ["admin", "super_manager"] },
          { label: "مدیریت محدودیت تماس مالی", to: "/billing/call-access", permission: "billing.call-access.index", roles: ["admin", "super_manager"] },
        ],
      },
      {
        type: "group",
        label: "پشتیبانی و تیکت‌ها",
        icon: "bx bx-support",
        permissionAny: ["tickets.index", "tickets.create", "tickets.dashboard"],
        children: [
          { label: "تیکت‌ها", to: "/tickets", permission: "tickets.index" },
          { label: "ثبت تیکت", to: "/tickets/create", permission: "tickets.create" },
          { label: "داشبورد تیکت‌ها", to: "/tickets/dashboard", permission: "tickets.dashboard" },
        ],
      },
      {
        type: "group",
        label: "ربات هوشمند چت",
        icon: "bx bx-bot",
        permissionAny: ["chat.ai.settings.show", "chat.ai.runs.index"],
        children: [
          { label: "تنظیمات و مانیتورینگ", to: "/settings/chat-ai", permission: "chat.ai.settings.show" },
        ],
      },
      {
        type: "group",
        label: "یکپارچه‌سازی بله",
        icon: "bx bx-message-rounded-dots",
        permissionAny: ["bale.admin.settings.show", "bale.admin.global-settings.show", "bale.admin.connections.index", "bale.admin.health.show", "bale.admin.messages.index", "bale.logs.index"],
        children: [
          { label: "مدیریت مجموعه‌ها", to: "/settings/integrations/bale/schools", permission: "bale.admin.settings.show" },
          { label: "تنظیمات سراسری", to: "/settings/integrations/bale/configuration", permission: "bale.admin.global-settings.show" },
          { label: "اتصال کاربران", to: "/settings/integrations/bale/connections", permission: "bale.admin.connections.index" },
          { label: "سلامت سرویس", to: "/settings/integrations/bale/health", permission: "bale.admin.health.show" },
          { label: "صف پیام‌ها", to: "/settings/integrations/bale/outbox", permission: "bale.admin.messages.index" },
          { label: "لاگ تخصصی بله", to: "/logs/bale", permission: "bale.logs.index" },
        ],
      },
      {
        type: "group",
        label: "پیامک مجموعه",
        icon: "bx bx-message-square-dots",
        permissionAny: ["school-sms.settings.show", "school-sms.templates.index", "support-forms.show"],
        children: [
          { label: "تنظیمات و قالب‌ها", to: "/settings/integrations/school-sms", permissionAny: ["school-sms.settings.show", "school-sms.templates.index"] },
          { label: "قالب‌های پیش‌فرض", to: "/settings/integrations/school-sms/system-templates", permission: "school-sms.settings.activate" },
          { label: "اتوماسیون و جاب‌ها", to: "/school-sms/jobs", permission: "school-sms.settings.activate" },
          { label: "جاب‌های یادآوری تماس", to: "/call-reminders/jobs", permission: "support-forms.show" },
        ],
      },
      {
        type: "group",
        label: "دسترسی",
        icon: "bx bx-lock-alt",
        permissionAny: ["authorization.manage", "auth.sessions.index", "auth.ip-bans.index"],
        children: [
          { label: "سطح دسترسی ها", to: "/permissions", permission: "authorization.manage" },
          { label: "نقش ها", to: "/roles", permission: "authorization.manage" },
          { label: "امنیت و نشست‌های فعال", to: "/admin/sessions", permission: "auth.sessions.index", roles: ["admin"] },
          { label: "IPهای مسدودشده", to: "/security/ip-bans", permission: "auth.ip-bans.index", roles: ["admin"] },
        ],
      },
      {
        type: "group",
        label: "کاربران",
        icon: "bx bx-user",
        permissionAny: ["users.index", "users.create"],
        children: [
          { label: "لیست کاربران", to: "/users", permission: "users.index", roles: ["admin", "manager"] },
          { label: "ایجاد کاربر جدید", to: "/users/create", permission: "users.create", roles: ["admin", "manager"] },
        ],
      },
      {
        type: "group",
        label: "مدیران",
        icon: "bx bx-id-card",
        permissionAny: ["managers.index", "managers.create"],
        children: [
          { label: "لیست مدیران", to: "/managers", permission: "managers.index" },
          { label: "ایجاد مدیر جدید", to: "/managers/create", permission: "managers.create" },
        ],
      },
      {
        type: "group",
        label: "مدیران داده",
        icon: "bx bx-data",
        permissionAny: ["data-managers.index", "data-managers.show", "data-managers.create", "data-managers.update", "data-managers.delete"],
        children: [
          { label: "فهرست مدیران داده", to: "/data-managers", permissionAny: ["data-managers.index", "data-managers.show", "data-managers.update", "data-managers.delete"] },
          { label: "ایجاد مدیر داده", to: "/data-managers/create", permission: "data-managers.create" },
        ],
      },
      {
        type: "group",
        label: "مشاوران",
        icon: "bx bx-user-voice",
        permissionAny: ["advisers.index"],
        children: [
          { label: "لیست مشاوران", to: "/advisers", permission: "advisers.index" },
        ],
      },
      {
        type: "group",
        label: "دانش‌آموزان",
        icon: "bx bx-book-open",
        permissionAny: ["students.index", "students.create"],
        children: [
          { label: "لیست دانش‌آموزان", to: "/students", permission: "students.index" },
          { label: "ایجاد دانش‌آموز جدید", to: "/students/create", permission: "students.create" },
        ],
      },
      {
        type: "group",
        label: "پایه‌ها",
        icon: "bx bx-layer",
        permissionAny: ["grades.index", "grades.create"],
        children: [
          { label: "لیست پایه‌ها", to: "/grades", permission: "grades.index" },
          { label: "ایجاد پایه جدید", to: "/grades/create", permission: "grades.create" },
        ],
      },
      {
        type: "group",
        label: "تگ‌ها",
        icon: "bx bx-purchase-tag-alt",
        permissionAny: ["parent-tags.index", "parent-tags.create"],
        children: [
          { label: "لیست تگ‌ها", to: "/parent-tags", permission: "parent-tags.index" },
          { label: "ایجاد تگ جدید", to: "/parent-tags/create", permission: "parent-tags.create" },
        ],
      },
      {
        type: "group",
        label: "مجموعه‌ها",
        icon: "bx bxs-school",
        permissionAny: ["schools.index", "schools.create"],
        children: [
          { label: "لیست مجموعه‌ها", to: "/schools", permission: "schools.index" },
          { label: "ایجاد مجموعه جدید", to: "/schools/create", permission: "schools.create" },
        ],
      },
      {
        type: "group",
        label: "فرم تماس",
        icon: "bx bx-support",
        permissionAny: ["support-forms.index", "support-forms.create"],
        children: [
          {
            label: "لیست فرم‌های تماس",
            to: "/support-forms",
            permission: "support-forms.index",
          },
          {
            label: "ایجاد فرم تماس",
            to: "/support-forms/create",
            permission: "support-forms.create",
          },
        ],
      },
      {
        type: "group",
        label: "فایل‌ها",
        icon: "bx bx-file",
        permissionAny: ["files.index", "files.create"],
        children: [
          {
            label: "لیست فایل‌ها",
            to: "/files",
            roles: ["admin", "manager", "adviser"],
            permission: "files.index",
          },
          {
            label: "ایجاد فایل",
            to: "/files/create",
            permission: "files.create",
          },
        ],
      },
      {
        type: "group",
        label: "اعلانات",
        icon: "bx bx-bell",
        permissionAny: ["notifications.index", "notifications.send", "notifications.broadcast"],
        children: [
          {
            label: "همه اعلانات",
            to: "/notifications",
            permission: "notifications.index",
          },
          {
            label: "ارسال پیام",
            to: "/notifications/compose",
            permissionAny: ["notifications.send", "notifications.broadcast"],
          },
        ],
      },
      {
        type: "group",
        label: "سرویس وویپ",
        icon: "bx bx-phone",
        permissionAny: ["voip.outbound.index", "voip.analytics.index", "voip.call-traces.index", "voip.call-queue.index", "voip.duration-processing.index"],
        children: [
          {
            label: "تماس خروجی",
            to: "/voip/outbound-call-histories",
            permission: "voip.outbound.index",
          },
          {
            label: "تماس خروجی آنلاین",
            to: "/voip/outbound-call-histories/online",
            permission: "voip.outbound.index",
          },
          {
            label: "رهگیری تماس‌ها",
            to: "/voip/call-traces",
            permission: "voip.call-traces.index",
          },
          {
            label: "صف تماس سیموتل",
            to: "/voip/call-queue",
            permission: "voip.call-queue.index",
          },
          {
            label: "آنالیز وویپ",
            to: "/voip/analytics",
            permission: "voip.analytics.index",
          },
          {
            label: "محاسبه مدت تماس‌ها",
            to: "/voip/duration-processing",
            permission: "voip.duration-processing.index",
          },
        ],
      },
      {
        type: "group",
        label: "وب‌هوک تماس",
        icon: "bx bx-link-external",
        permissionAny: ["voip-webhooks.index", "voip-webhooks.create", "voip-webhooks.logs"],
        children: [
          {
            label: "لیست وب‌هوک‌ها",
            to: "/voip-webhooks",
            permission: "voip-webhooks.index",
          },
          {
            label: "لاگ ارسال‌ها",
            to: "/voip-webhooks/logs",
            permission: "voip-webhooks.logs",
          },
        ],
      },
      {
        type: "group",
        label: "API خارجی",
        icon: "bx bx-key",
        permissionAny: ["external-api.index", "external-api.logs"],
        children: [
          {
            label: "کلاینت‌های API",
            to: "/external-api-clients",
            permission: "external-api.index",
          },
          {
            label: "لاگ درخواست‌ها",
            to: "/external-api-clients/logs",
            permission: "external-api.logs",
          },
          {
            label: "مستندات",
            to: "/external-api-clients/docs",
            permission: "external-api.index",
          },
        ],
      },
      {
        type: "group",
        label: "گزارشات",
        icon: "bx bx-bar-chart-alt-2",
        permissionAny: [
          "reports.index",
          "incoming-call-performance-reports.index",
          "reports.adviser-call-performance.index",
          "reports.adviser-performance.index",
          "adviser-form-performance-reports.index",
          "reports.contact-forms-comprehensive.index",
          "reports.contact-forms-online.index",
          "reports.student-voip-comprehensive.index",
          "reports.student-call-summary.index",
          "reports.student-contact-records.index",
          "reports.inactive-advisers.index",
          "reports.support-form-answers.index",
          "reports.adviser-form-capacity.index",
          "dynamic-reports.index",
          "dynamic-reports.create",
        ],
        children: [
          { label: "داشبورد گزارشات", to: "/reports", permission: "reports.index" },
          { label: "گزارش عملکرد تماس‌های ورودی", to: "/reports/incoming-call-performance", permission: "incoming-call-performance-reports.index" },
          { label: "گزارش‌ساز پویا", to: "/dynamic-reports", permission: "dynamic-reports.index" },
          { label: "ساخت گزارش پویا", to: "/dynamic-reports/create", permission: "dynamic-reports.create" },
          {
            label: "عملکرد تماس مشاوران",
            to: "/reports/adviser-call-performance",
            permission: "reports.adviser-call-performance.index",
          },
          {
            label: "گزارش عملکرد مشاوران",
            to: "/reports/adviser-performance",
            permission: "reports.adviser-performance.index",
          },
          {
            label: "گزارش جدید عملکرد مشاوران",
            to: "/reports/adviser-form-performance",
            permission: "adviser-form-performance-reports.index",
          },
          {
            label: "گزارش جامع فرم‌های تماس",
            to: "/reports/contact-forms-comprehensive",
            permission: "reports.contact-forms-comprehensive.index",
          },
          {
            label: "گزارش آنلاین فرم تماس‌ها",
            to: "/reports/contact-forms-online",
            permission: "reports.contact-forms-online.index",
          },
          {
            label: "گزارش جامع VoIP دانش‌آموزی",
            to: "/reports/student-voip-comprehensive",
            permission: "reports.student-voip-comprehensive.index",
          },
          {
            label: "گزارش تجمیعی تماس دانش‌آموزان",
            to: "/reports/student-call-summary",
            permission: "reports.student-call-summary.index",
          },
          {
            label: "لیست دانش‌آموزان و پرونده تماس",
            to: "/reports/student-contact-records",
            permission: "reports.student-contact-records.index",
          },
          {
            label: "مشاوران غیرفعال",
            to: "/reports/inactive-advisers",
            permission: "reports.inactive-advisers.index",
          },
          {
            label: "پاسخ‌های فرم پشتیبانی",
            to: "/reports/support-form-answers",
            permission: "reports.support-form-answers.index",
          },
          { label: "ظرفیت اتصال دانش‌آموز و مشاور", to: "/reports/adviser-form-capacity", permission: "reports.adviser-form-capacity.index" },
        ],
      },
      {
        type: "group",
        label: "تماس‌های ورودی",
        icon: "bx bx-phone-incoming",
        permissionAny: ["incoming-calls.result.update", "incoming-calls.index", "incoming-calls.settings.show", "incoming-calls.settings.update", "incoming-calls.supporters.index", "incoming-calls.availability.update", "incoming-calls.realtime.subscribe"],
        children: [
          { label: "گزارشات تماس ورودی", to: "/incoming-calls", permission: "incoming-calls.index" },
          { label: submissionTitle, to: "/incoming-calls/my-submissions", permission: "incoming-calls.result.update" },
          { label: "آماده دریافت تماس", to: "/incoming-calls/panel", permission: "incoming-calls.availability.update" },
          { label: "دانش‌آموزان", to: "/incoming-calls/students", permission: "students.index" },
          { label: "مدیریت پشتیبان‌ها", to: "/incoming-calls/supporters", permission: "incoming-calls.supporters.index" },
          { label: "تنظیمات", to: "/incoming-calls/settings", permission: "incoming-calls.settings.show" },
          { label: "فرم تماس پشتیبان", to: "/incoming-calls/support-form", permission: "incoming-calls.settings.update" },
        ],
      },
      {
        type: "item",
        label: "پردازش‌های زمان‌بندی‌شده",
        icon: "bx bx-timer",
        to: "/managed-jobs",
        permission: "managed-jobs.index",
      },
      {
        type: "item",
        label: "لاگ فعالیت‌ها",
        icon: "bx bx-history",
        to: "/audit-logs",
        permission: "audit-logs.index",
      },
      {
        type: "item",
        label: "لاگ ورود اطلاعات",
        icon: "bx bx-import",
        to: "/import-logs",
        permission: "import-logs.index",
      },
      {
        type: "item",
        label: "بک‌آپ محلی",
        icon: "bx bx-hdd",
        to: "/backups",
        permission: "backups.execute",
      },
      {
        type: "item",
        label: "پاسخ‌نامه‌ها",
        icon: "bx bx-task",
        to: "/answer-sheets",
        permission: "answer-sheets.index",
      },
      {
        type: "group",
        label: "تماس مشاوران",
        icon: "bx bx-headphone",
        permissionAny: ["adviser-portal.schools.index", "adviser-portal.call-logs.index", "adviser-portal.stats.show", "support-forms.show"],
        children: [
          {
            label: "مجموعه‌ها",
            to: "/adviser-calls",
            permission: "adviser-portal.schools.index",
          },
          {
            label: "لاگ تماس‌های من",
            to: "/adviser-calls/logs",
            permission: "adviser-portal.call-logs.index",
          },
          {
            label: "آمار",
            to: "/adviser-calls/stats",
            permission: "adviser-portal.stats.show",
          },
          {
            label: "پاسخنامه — تماس‌های قطع‌شده",
            to: "/adviser-calls/interrupted-calls",
            roles: ["adviser"],
            permission: "support-forms.show",
          },
        ],
      },
      {
        type: "group",
        label: "سر مشاور",
        icon: "bx bx-crown",
        permissionAny: [
          "super-adviser-portal.schools.index",
          "super-adviser-portal.advisers.index",
          "super-adviser-portal.support-forms.index",
          "super-adviser-portal.students.index",
          "super-adviser-portal.performance-report.index",
          "super-adviser-portal.monitoring.index",
          "super-adviser-portal.salary.index",
          "super-adviser-portal.answer-sheet.index",
        ],
        children: [
          {
            label: "مجموعه‌ها",
            to: "/super-adviser-portal/schools",
            permission: "super-adviser-portal.schools.index",
          },
          {
            label: "مشاوران",
            to: "/super-adviser-portal/advisers",
            permission: "super-adviser-portal.advisers.index",
          },
          {
            label: "فرم‌های تماس",
            to: "/super-adviser-portal/support-forms",
            permission: "super-adviser-portal.support-forms.index",
          },
          {
            label: "دانش‌آموزان",
            to: "/super-adviser-portal/students",
            permission: "super-adviser-portal.students.index",
          },
          {
            label: "گزارش عملکرد",
            to: "/super-adviser-portal/performance-report",
            permission: "super-adviser-portal.performance-report.index",
          },
          {
            label: "نظارت",
            to: "/super-adviser-portal/monitoring",
            permission: "super-adviser-portal.monitoring.index",
          },
          {
            label: "حقوق",
            to: "/super-adviser-portal/salary",
            permission: "super-adviser-portal.salary.index",
          },
          {
            label: "پاسخنامه فرم‌ها",
            to: "/super-adviser-portal/support-forms",
            permission: "super-adviser-portal.answer-sheet.index",
          },
        ],
      },
    ],
    [submissionTitle]
  );

  // ✅ اگر permissions هنوز نیومده، فقط آیتم‌های عمومی رو نشون بده
  const filteredMenu = useMemo(() => {
    if (!permissionsReady) {
      return menuItems.filter((x) => x.type === "item" && !x.permission);
    }

    return menuItems
      .map((item) => {
        if (item.type === "group") {
          const children = (item.children || []).filter(
            (ch) => hasAnyRole(ch.roles) && !ch.excludeRoles?.some((role) => roleList.includes(role)) && (!ch.permission || hasPermission(ch.permission)) && (!ch.permissionAny || hasAnyPermission(ch.permissionAny))
          );

          const groupAllowed = item.permissionAny
            ? hasAnyPermission(item.permissionAny)
            : children.length > 0;

          if (!children.length || !groupAllowed || !hasAnyRole(item.roles)) return null
          return { ...item, children };
        }

        if (!hasAnyRole(item.roles) || (item.permission && !hasPermission(item.permission))) return null;
        return item;
      })
      .filter(Boolean);
  }, [menuItems, permissionsReady, hasPermission, hasAnyPermission, hasAnyRole, roleList]);

  // Re-initialize the imperative menu only when its actual DOM structure changes.
  // AuthContext also changes for unrelated API loading states; using the array
  // reference here used to detach MetisMenu while a page request was pending.
  const menuStructureKey = useMemo(
    () => filteredMenu.map((item) => `${item.type}:${item.to || item.label}:${(item.children || []).map((child) => child.to).join(",")}`).join("|"),
    [filteredMenu]
  );

  // نگه داشتن instance در ref تا dispose همیشه درست انجام بشه
  const menuInstanceRef = useRef(null);

  // MetisMenu فقط وقتی ساختار منو عوض میشه (filteredMenu) init میشه
  useEffect(() => {
    // setTimeout(0) ضروری است: React DOM را commit می‌کند، بعد MetisMenu bind می‌کند
    // بدون این تاخیر، در render بعد از login آخرین آیتم‌ها bind نمی‌شوند
    const timer = setTimeout(() => {
      const ul = document.getElementById("side-menu");
      if (!ul) return;

      if (menuInstanceRef.current?.dispose) {
        try { menuInstanceRef.current.dispose(); } catch {}
        menuInstanceRef.current = null;
      }

      try {
        menuInstanceRef.current = new MetisMenu("#side-menu");
      } catch (e) {
        console.error("MetisMenu init error:", e);
      }

      activeMenu();
    }, 0);

    return () => {
      clearTimeout(timer);
      if (menuInstanceRef.current?.dispose) {
        try { menuInstanceRef.current.dispose(); } catch {}
        menuInstanceRef.current = null;
      }
    };
  }, [menuStructureKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // active item رو روی هر navigation آپدیت کن بدون re-init کردن MetisMenu
  useEffect(() => {
    activeMenu();
  }, [activeMenu]);

  return (
    <React.Fragment>
      <SimpleBar
        className="h-100"
        // ✅ این ref به عنصر اسکرول واقعی وصل میشه
        scrollableNodeProps={{ ref: scrollRef }}
      >
        <div id="sidebar-menu">
          <ul className="metismenu list-unstyled" id="side-menu">
            <li className="menu-title">{props.t("منو")}</li>

            {filteredMenu.map((item, idx) => {
              if (item.type === "item") {
                return (
                  <li key={`m-item-${idx}`}>
                    <Link to={item.to}>
                      <i className={item.icon}></i>
                      <span>{props.t(item.label)}</span>
                    </Link>
                  </li>
                );
              }

              return (
                <li key={`m-group-${idx}`}>
                  <Link to="/#" className="has-arrow">
                    <i className={item.icon}></i>
                    <span>{props.t(item.label)}</span>
                  </Link>

                  <ul className="sub-menu" aria-expanded="false">
                    {item.children?.map((ch, cIdx) => (
                      <li key={ch.to || `m-child-${idx}-${cIdx}`}>
                        <Link to={ch.to}>{props.t(ch.label)}</Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      </SimpleBar>
    </React.Fragment>
  );
};

SidebarContent.propTypes = {
  location: PropTypes.object,
  t: PropTypes.any,
};

export default withRouter(withTranslation()(SidebarContent));
