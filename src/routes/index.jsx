import ExternalAccess from "../pages/ExternalApi/ExternalAccess"
import React from "react";
import { Navigate } from "react-router-dom";

import LiveMonitor from "../pages/LiveMonitor/LiveMonitor.jsx"
// Pages Component
import Chat from "../pages/Chat/Chat";
import ChatAiSettings from "../pages/ChatAi/ChatAiSettings.jsx";

// // File Manager
import FileManager from "../pages/FileManager/index";

// // Profile
import UserProfile from "../pages/Authentication/user-profile";

// Pages Calendar
import Calendar from "../pages/Calendar/index";

// // //Tasks
import TasksList from "../pages/Tasks/tasks-list";
import TasksCreate from "../pages/Tasks/tasks-create";
import TasksKanban from "../pages/Tasks/tasks-kanban";

// // //Projects
import ProjectsGrid from "../pages/Projects/projects-grid";
import ProjectsList from "../pages/Projects/projects-list";
import ProjectsOverview from "../pages/Projects/ProjectOverview/projects-overview";
import ProjectsCreate from "../pages/Projects/projects-create";

// // //Ecommerce Pages
import EcommerceProducts from "../pages/Ecommerce/EcommerceProducts";
import EcommerceProductDetail from "../pages/Ecommerce/EcommerceProductDetail/index";
import EcommerceOrders from "../pages/Ecommerce/EcommerceOrders/index";
import EcommerceCustomers from "../pages/Ecommerce/EcommerceCustomers/index";
import EcommerceCart from "../pages/Ecommerce/EcommerceCart";
import EcommerceCheckout from "../pages/Ecommerce/EcommerceCheckout";
import EcommerceShops from "../pages/Ecommerce/EcommerceShops/index";
import EcommerenceAddProduct from "../pages/Ecommerce/EcommerceAddProduct";

// //Email
import EmailInbox from "../pages/Email/email-inbox";
import EmailRead from "../pages/Email/email-read";
import EmailBasicTemplte from "../pages/Email/email-basic-templte";
import EmailAlertTemplte from "../pages/Email/email-template-alert";
import EmailTemplateBilling from "../pages/Email/email-template-billing";

// //Invoices
import InvoicesList from "../pages/Invoices/invoices-list";
import InvoiceDetail from "../pages/Invoices/invoices-detail";

// // Authentication related pages
import Login from "../pages/Authentication/Login";
import Logout from "../pages/Authentication/Logout";
import Register from "../pages/Authentication/Register";
import ForgetPwd from "../pages/Authentication/ForgetPassword";

// //  // Inner Authentication
import Login1 from "../pages/AuthenticationInner/Login";
import Login2 from "../pages/AuthenticationInner/Login2";
import Register1 from "../pages/AuthenticationInner/Register";
import Register2 from "../pages/AuthenticationInner/Register2";
import Recoverpw from "../pages/AuthenticationInner/Recoverpw";
import Recoverpw2 from "../pages/AuthenticationInner/Recoverpw2";
import ForgetPwd1 from "../pages/AuthenticationInner/ForgetPassword";
import ForgetPwd2 from "../pages/AuthenticationInner/ForgetPassword2";
import LockScreen from "../pages/AuthenticationInner/auth-lock-screen";
import LockScreen2 from "../pages/AuthenticationInner/auth-lock-screen-2";
import ConfirmMail from "../pages/AuthenticationInner/page-confirm-mail";
import ConfirmMail2 from "../pages/AuthenticationInner/page-confirm-mail-2";
import EmailVerification from "../pages/AuthenticationInner/auth-email-verification";
import EmailVerification2 from "../pages/AuthenticationInner/auth-email-verification-2";
import TwostepVerification from "../pages/AuthenticationInner/auth-two-step-verification";
import TwostepVerification2 from "../pages/AuthenticationInner/auth-two-step-verification-2";

// // Dashboard
import Dashboard from "../pages/Dashboard/index";
import DashboardSaas from "../pages/Dashboard-saas/index";
import DashboardCrypto from "../pages/Dashboard-crypto/index";
import Blog from "../pages/Dashboard-Blog/index";
import DashboardJob from "../pages/DashboardJob/index";

// //Crypto
import CryptoWallet from "../pages/Crypto/CryptoWallet/crypto-wallet";
import CryptoBuySell from "../pages/Crypto/crypto-buy-sell";
import CryptoExchange from "../pages/Crypto/crypto-exchange";
import CryptoLending from "../pages/Crypto/crypto-lending";
import CryptoOrders from "../pages/Crypto/CryptoOrders";
import CryptoKYCApplication from "../pages/Crypto/crypto-kyc-application";
import CryptoIcoLanding from "../pages/Crypto/CryptoIcoLanding/index";

// // Charts
import ChartApex from "../pages/Charts/Apexcharts";
import ChartjsChart from "../pages/Charts/ChartjsChart";
import EChart from "../pages/Charts/EChart";
import SparklineChart from "../pages/Charts/SparklineChart";
import ChartsKnob from "../pages/Charts/charts-knob";
import ReCharts from "../pages/Charts/ReCharts";

// // Maps
import MapsGoogle from "../pages/Maps/MapsGoogle";

// //Icons
import IconBoxicons from "../pages/Icons/IconBoxicons";
import IconDripicons from "../pages/Icons/IconDripicons";
import IconMaterialdesign from "../pages/Icons/IconMaterialdesign";
import IconFontawesome from "../pages/Icons/IconFontawesome";

// //Tables
import BasicTables from "../pages/Tables/BasicTables";
import DatatableTables from "../pages/Tables/DatatableTables";

// //Blog
import BlogList from "../pages/Blog/BlogList/index";
import BlogGrid from "../pages/Blog/BlogGrid/index";
import BlogDetails from "../pages/Blog/BlogDetails";

//Job
import JobGrid from "../pages/JobPages/JobGrid/index";
import JobDetails from "../pages/JobPages/JobDetails";
import JobCategories from "../pages/JobPages/JobCategories";
import JobList from "../pages/JobPages/JobList/index";
import ApplyJobs from "../pages/JobPages/ApplyJobs/index";
import CandidateList from "../pages/JobPages/CandidateList";
import CandidateOverview from "../pages/JobPages/CandidateOverview";

// // Forms
import FormElements from "../pages/Forms/FormElements";
import FormLayouts from "../pages/Forms/FormLayouts";
import FormAdvanced from "../pages/Forms/FormAdvanced/index";
import FormEditors from "../pages/Forms/FormEditors";
import FormValidations from "../pages/Forms/FormValidations";
import FormMask from "../pages/Forms/FormMask";
import FormRepeater from "../pages/Forms/FormRepeater";
import FormUpload from "../pages/Forms/FormUpload";
import FormWizard from "../pages/Forms/FormWizard";
import DualListbox from "../pages/Tables/DualListbox";

// //Ui
import UiAlert from "../pages/Ui/UiAlerts/index";
import UiButtons from "../pages/Ui/UiButtons/index";
import UiCards from "../pages/Ui/UiCard/index";
import UiCarousel from "../pages/Ui/UiCarousel";
import UiColors from "../pages/Ui/UiColors";
import UiDropdown from "../pages/Ui/UiDropdown/index";
import UiOffCanvas from "../pages/Ui/UiOffCanvas";

import UiGeneral from "../pages/Ui/UiGeneral";
import UiGrid from "../pages/Ui/UiGrid";
import UiImages from "../pages/Ui/UiImages";
import UiLightbox from "../pages/Ui/UiLightbox";
import UiModal from "../pages/Ui/UiModal/index";


import UiTabsAccordions from "../pages/Ui/UiTabsAccordions";
import UiTypography from "../pages/Ui/UiTypography";
import UiVideo from "../pages/Ui/UiVideo";
import UiSessionTimeout from "../pages/Ui/UiSessionTimeout";
import UiRating from "../pages/Ui/UiRating";
import UiRangeSlider from "../pages/Ui/UiRangeSlider";
import UiNotifications from "../pages/Ui/UINotifications";

import UiPlaceholders from "../pages/Ui/UiPlaceholders";
import UiToasts from "../pages/Ui/UiToast";
import UiUtilities from "../pages/Ui/UiUtilities";

// //Pages
import PagesStarter from "../pages/Utility/pages-starter";
import PagesMaintenance from "../pages/Utility/pages-maintenance";
import PagesComingsoon from "../pages/Utility/pages-comingsoon";
import PagesTimeline from "../pages/Utility/pages-timeline";
import PagesFaqs from "../pages/Utility/pages-faqs";
import PagesPricing from "../pages/Utility/pages-pricing";
import Pages404 from "../pages/Utility/pages-404";
import Pages500 from "../pages/Utility/pages-500";

// //Contacts
import ContactsGrid from "../pages/Contacts/contacts-grid";
import ContactsList from "../pages/Contacts/ContactList/contacts-list";
import ContactsProfile from "../pages/Contacts/ContactsProfile/index";
import UiProgressbar from "../pages/Ui/UiProgressbar";
// import UiProgressbar from "../../src/pages/Ui/UiProgressbar"

import PermissionList from "../pages/Permissions/PermissionList.jsx";
import PermissionCreate from "../pages/Permissions/PermissionCreate.jsx";
import PermissionEdit from "../pages/Permissions/PermissionEdit.jsx";

//roles

import RoleList from "../pages/Roles/RoleList.jsx";
import RoleForm from "../pages/Roles/RoleForm.jsx";
import RolePermissions from "../pages/Roles/RolePermissions.jsx";

//users

import Users from "../pages/Users/Users";
import UserForm from "../pages/Users/UserForm";

import UserPermissions from "../pages/Users/UserPermissions";

// students
import StudentList from "../pages/Students/StudentList.jsx";
import StudentForm from "../pages/Students/StudentForm.jsx";
import SchoolSmsSettings from "../pages/SchoolSms/SchoolSmsSettings.jsx";
import SystemSmsTemplates from "../pages/SchoolSms/SystemSmsTemplates.jsx";
import SchoolSmsOperations from "../pages/SchoolSms/SchoolSmsOperations.jsx";
import CallReminderJobs from "../pages/CallReminders/CallReminderJobs.jsx";

// schools
import SchoolList from "../pages/Schools/SchoolList.jsx";
import SchoolForm from "../pages/Schools/SchoolForm.jsx";

// grades
import GradeList from "../pages/Grades/GradeList.jsx";
import GradeForm from "../pages/Grades/GradeForm.jsx";

// managers
import ManagerList from "../pages/Managers/ManagerList.jsx";
import ManagerForm from "../pages/Managers/ManagerForm.jsx";
import DataManagerList from "../pages/DataManagers/DataManagerList.jsx";
import DataManagerForm from "../pages/DataManagers/DataManagerForm.jsx";

// advisers
import AdviserList from "../pages/Advisers/AdviserList.jsx";
import AdviserStudents from "../pages/Advisers/AdviserStudents.jsx";

// parent tags
import ParentTagList from "../pages/ParentTags/ParentTagList.jsx";
import ParentTagForm from "../pages/ParentTags/ParentTagForm.jsx";
import ParentTagUsers from "../pages/ParentTags/ParentTagUsers.jsx";

// support forms
import SupportFormList from "../pages/SupportForms/SupportFormList.jsx";
import SupportFormForm from "../pages/SupportForms/SupportFormForm.jsx";
import SupportFormDetail from "../pages/SupportForms/SupportFormDetail.jsx";
import SupportFormAdvisers from "../pages/SupportForms/SupportFormAdvisers.jsx";
import SupportFormAdviserStudents from "../pages/SupportForms/SupportFormAdviserStudents.jsx";

// notifications
import NotificationsPage from "../pages/Notifications/NotificationsPage.jsx";
import NotificationComposePage from "../pages/Notifications/NotificationComposePage.jsx";

// files
import FileList from "../pages/Files/FileList.jsx";
import FileForm from "../pages/Files/FileForm.jsx";

// tickets
import TicketList from "../pages/Tickets/TicketList.jsx";
import TicketCreate from "../pages/Tickets/TicketCreate.jsx";
import TicketDetail from "../pages/Tickets/TicketDetail.jsx";
import TicketDashboard from "../pages/Tickets/TicketDashboard.jsx";

// voip
import OutboundCallHistories from "../pages/Voip/OutboundCallHistories.jsx";
import OutboundCallHistoriesLive from "../pages/Voip/OutboundCallHistoriesLive.jsx";
import CallTraces from "../pages/Voip/CallTraces/CallTraces.jsx";
import CallQueue from "../pages/Voip/CallQueue/CallQueue.jsx";
import AnswerSheetList from "../pages/AnswerSheets/AnswerSheetList.jsx";
import VoipAnalytics from "../pages/Voip/Analytics/VoipAnalytics.jsx";
import DurationProcessing from "../pages/Voip/DurationProcessing/DurationProcessing.jsx";
import AuditLogs from "../pages/AuditLogs/AuditLogs.jsx";
import ImportLogList from "../pages/ImportLogs/ImportLogList.jsx";
import ImportLogDetail from "../pages/ImportLogs/ImportLogDetail.jsx";

// external api clients
import ExternalApiClientList from "../pages/ExternalApi/ExternalApiClientList.jsx";
import ExternalApiClientDetail from "../pages/ExternalApi/ExternalApiClientDetail.jsx";
import ExternalApiLogs from "../pages/ExternalApi/ExternalApiLogs.jsx";
import ExternalApiDocs from "../pages/ExternalApi/ExternalApiDocs.jsx";

// voip webhooks
import VoipWebhookList from "../pages/VoipWebhooks/VoipWebhookList.jsx";
import VoipWebhookForm from "../pages/VoipWebhooks/VoipWebhookForm.jsx";
import VoipWebhookLogs from "../pages/VoipWebhooks/VoipWebhookLogs.jsx";

// reports
import ReportsDashboard from "../pages/Reports/ReportsDashboard.jsx";
import AdviserCallPerformance from "../pages/Reports/AdviserCallPerformance.jsx";
import AdviserPerformance from "../pages/Reports/AdviserPerformance.jsx";
import AdviserFormPerformanceReport from "../pages/Reports/AdviserFormPerformanceReport.jsx";
import ContactFormsComprehensive from "../pages/Reports/ContactFormsComprehensive.jsx";
import ContactFormsOnline from "../pages/Reports/ContactFormsOnline.jsx";
import StudentVoipComprehensive from "../pages/Reports/StudentVoipComprehensive.jsx";
import StudentCallSummary from "../pages/Reports/StudentCallSummary.jsx";
import InactiveAdvisers from "../pages/Reports/InactiveAdvisers.jsx";
import StudentContactRecords from "../pages/Reports/StudentContactRecords.jsx";
import StudentContactRecordDetail from "../pages/Reports/StudentContactRecordDetail.jsx";
import SupportFormAnswers from "../pages/Reports/SupportFormAnswers.jsx";
import AdviserFormCapacity from "../pages/Reports/AdviserFormCapacity.jsx";
import DynamicReportList from "../pages/DynamicReports/DynamicReportList.jsx";
import DynamicReportWizard from "../pages/DynamicReports/DynamicReportWizard.jsx";
import DynamicReportView from "../pages/DynamicReports/DynamicReportView.jsx";
import AccessDenied from "../pages/DynamicReports/AccessDenied.jsx";
import ProtectedRoute from "../components/Access/ProtectedRoute.jsx";
import BackupPage from "../pages/Backups/BackupPage.tsx";

// admin - dashboard widgets
import DashboardWidgetsAdmin from "../pages/Admin/DashboardWidgets/index.jsx";
import BaleConnectionsPage from "../pages/BaleAdmin/BaleConnectionsPage.jsx";
import BaleAccount from "../pages/BaleAdmin/BaleAccount.jsx";
import BaleSchoolsPage from "../pages/BaleAdmin/BaleSchoolsPage.jsx";
import BaleLogsPage from "../pages/BaleAdmin/BaleLogsPage.jsx";
import BaleHealthPage from "../pages/BaleAdmin/BaleHealthPage.jsx";
import BaleOutboxPage from "../pages/BaleAdmin/BaleOutboxPage.jsx";
import BaleConfigurationPage from "../pages/BaleAdmin/BaleConfigurationPage.jsx";

// admin - sessions
import AdminUserSessions from "../pages/Sessions/AdminUserSessions.jsx";
import AdminSessions from "../pages/Sessions/AdminSessions.jsx";
import IpBans from "../pages/Security/IpBans.jsx";

// super adviser portal
import SuperAdviserSchools from "../pages/SuperAdviserPortal/Schools.jsx";
import SuperAdviserAdvisers from "../pages/SuperAdviserPortal/Advisers.jsx";
import SuperAdviserSupportForms from "../pages/SuperAdviserPortal/SupportForms.jsx";
import SuperAdviserStudents from "../pages/SuperAdviserPortal/Students.jsx";
import SuperAdviserPerformanceReport from "../pages/SuperAdviserPortal/PerformanceReport.jsx";
import SuperAdviserMonitoring from "../pages/SuperAdviserPortal/Monitoring.jsx";
import SuperAdviserSalary from "../pages/SuperAdviserPortal/Salary.jsx";
import SuperAdviserAnswerSheet from "../pages/SuperAdviserPortal/AnswerSheet.jsx";

// adviser portal
import AdviserPortalSchools from "../pages/AdviserPortal/SchoolList.jsx";
import AdviserPortalSupportForms from "../pages/AdviserPortal/SupportFormList.jsx";
import AdviserPortalSchoolTasks from "../pages/AdviserPortal/SchoolTasks.jsx";
import AdviserPortalIncompleteCalls from "../pages/AdviserPortal/IncompleteCalls.jsx";
import AdviserPortalFormDetail from "../pages/AdviserPortal/FormDetail.jsx";
import AdviserPortalCallLogs from "../pages/AdviserPortal/CallLogs.jsx";
import AdviserPortalStats from "../pages/AdviserPortal/Stats.jsx";
import AdviserPortalStudentProfile from "../pages/AdviserPortal/StudentProfile.jsx";
import AdviserPortalInterruptedCalls from "../pages/AdviserPortal/InterruptedCalls.jsx";
import IncomingCallSettings from "../pages/IncomingCalls/IncomingCallSettings.jsx";
import IncomingSupportFormSettings from "../pages/IncomingCalls/IncomingSupportFormSettings.jsx";
import IncomingSupporters from "../pages/IncomingCalls/IncomingSupporters.jsx";
import MyIncomingSubmissions from "../pages/IncomingCalls/MyIncomingSubmissions.jsx";
import IncomingSupporterPanel from "../pages/IncomingCalls/IncomingSupporterPanel.jsx";
import IncomingCallList from "../pages/IncomingCalls/IncomingCallList.jsx";
import IncomingStudents from "../pages/IncomingCalls/IncomingStudents.jsx";
import IncomingStudentProfile from "../pages/IncomingCalls/IncomingStudentProfile.jsx";
import BillingInvoices from "../pages/Billing/BillingInvoices.jsx";
import BillingInvoiceDetail from "../pages/Billing/BillingInvoiceDetail.jsx";
import BillingPricing from "../pages/Billing/BillingPricing.jsx";
import BillingCallbackRouter from "../pages/Billing/BillingCallbackRouter.jsx";
import BillingWallet from "../pages/Billing/BillingWallet.jsx";
import BillingWalletCallback from "../pages/Billing/BillingWalletCallback.jsx";
import BillingAutoInvoices from "../pages/Billing/BillingAutoInvoices.jsx";
import PaymentAuditLogs from "../pages/Billing/PaymentAuditLogs.jsx";
import BillingGatewayLogs from "../pages/Billing/BillingGatewayLogs.jsx";
import BillingWallets from "../pages/Billing/BillingWallets.jsx";
import IncomingCallPerformance from "../pages/Reports/IncomingCallPerformance.jsx";
import BillingCapacityCases from "../pages/Billing/BillingCapacityCases.jsx"
import BillingCallAccess from "../pages/Billing/BillingCallAccess.jsx";
import ManagedJobs from "../pages/ManagedJobs/ManagedJobs.jsx";
import ManagedJobRunDetail from "../pages/ManagedJobs/ManagedJobRunDetail.jsx";


const authProtectedRoutes = [
  { path: "/403", component: <AccessDenied /> },
  { path: "/live-monitor", component: <ProtectedRoute roles={["admin", "manager"]} permission="live-monitor.index"><LiveMonitor /></ProtectedRoute> },
  { path: "/dashboard", component: <Dashboard /> },
  { path: "/billing/invoices", component: <ProtectedRoute permission="billing.invoices.index"><BillingInvoices /></ProtectedRoute> },
  { path: "/billing/invoices/:id", component: <ProtectedRoute permission="billing.invoices.show"><BillingInvoiceDetail /></ProtectedRoute> },
  { path: "/billing/pricing", component: <ProtectedRoute permission="billing.pricing.show"><BillingPricing /></ProtectedRoute> },
  { path: "/billing/payment/callback", component: <ProtectedRoute permissionAny={["billing.payments.verify", "billing.wallet.topup"]} excludeRoles={["data_manager"]}><BillingCallbackRouter /></ProtectedRoute> },
  { path: "/billing/wallet", component: <ProtectedRoute permission="billing.wallet.show" excludeRoles={["data_manager"]}><BillingWallet /></ProtectedRoute> },
  { path: "/billing/wallets", component: <ProtectedRoute permission="billing.wallet.show" excludeRoles={["data_manager"]}><BillingWallets /></ProtectedRoute> },
  { path: "/billing/wallet/callback", component: <ProtectedRoute permission="billing.wallet.topup" excludeRoles={["data_manager"]}><BillingWalletCallback /></ProtectedRoute> },
  { path: "/billing/auto-invoices", component: <ProtectedRoute permission="billing.auto-invoices.index"><BillingAutoInvoices /></ProtectedRoute> },
  { path: "/billing/payment-logs", component: <ProtectedRoute permission="audit-logs.index"><PaymentAuditLogs /></ProtectedRoute> },
  { path: "/billing/gateway-logs", component: <ProtectedRoute permission="billing.gateway-logs.index"><BillingGatewayLogs /></ProtectedRoute> },
  { path: "/billing/capacity-cases", component: <ProtectedRoute permission="billing.auto-invoices.manage" roles={["admin", "super_manager"]}><BillingCapacityCases /></ProtectedRoute> },
  { path: "/billing/call-access", component: <ProtectedRoute permission="billing.call-access.index" roles={["admin", "super_manager"]}><BillingCallAccess /></ProtectedRoute> },
  { path: "/managed-jobs", component: <ProtectedRoute permission="managed-jobs.index"><ManagedJobs /></ProtectedRoute> },
  { path: "/managed-jobs/runs/:id", component: <ProtectedRoute permission="managed-jobs.index"><ManagedJobRunDetail /></ProtectedRoute> },
  { path: "/dashboard-saas", component: <DashboardSaas /> },
  { path: "/dashboard-crypto", component: <DashboardCrypto /> },
  { path: "/blog", component: <Blog /> },
  { path: "/dashboard-job", component: <DashboardJob /> },

  //   //Crypto
  { path: "/crypto-wallet", component: <CryptoWallet /> },
  { path: "/crypto-buy-sell", component: <CryptoBuySell /> },
  { path: "/crypto-exchange", component: <CryptoExchange /> },
  { path: "/crypto-lending", component: <CryptoLending /> },
  { path: "/crypto-orders", component: <CryptoOrders /> },
  { path: "/crypto-kyc-application", component: <CryptoKYCApplication /> },

  //chat
  { path: "/chat", component: <Chat /> },
  { path: "/settings/chat-ai", component: <ProtectedRoute permission="chat.ai.settings.show"><ChatAiSettings /></ProtectedRoute> },

  //File Manager
  { path: "/apps-filemanager", component: <FileManager /> },

  // //calendar
  { path: "/calendar", component: <Calendar /> },

  //   // //profile
  { path: "/profile", component: <UserProfile /> },

  //   //Ecommerce
  {
    path: "/ecommerce-product-detail/:id",
    component: <EcommerceProductDetail />,
  },
  { path: "/ecommerce-products", component: <EcommerceProducts /> },
  { path: "/ecommerce-orders", component: <EcommerceOrders /> },
  { path: "/ecommerce-customers", component: <EcommerceCustomers /> },
  { path: "/ecommerce-cart", component: <EcommerceCart /> },
  { path: "/ecommerce-checkout", component: <EcommerceCheckout /> },
  { path: "/ecommerce-shops", component: <EcommerceShops /> },
  { path: "/ecommerce-add-product", component: <EcommerenceAddProduct /> },


  // Permission List
  { path: "/permissions", component: <ProtectedRoute permission="authorization.manage"><PermissionList /></ProtectedRoute> },
  { path: "/permissions/create", component: <ProtectedRoute permission="authorization.manage"><PermissionCreate /></ProtectedRoute> },
  { path: "/permissions/:id/edit", component: <ProtectedRoute permission="authorization.manage"><PermissionEdit /></ProtectedRoute> },

  // Role List
  { path: "/roles", component: <ProtectedRoute permission="authorization.manage"><RoleList /></ProtectedRoute> },
  { path: "/roles/create", component: <ProtectedRoute permission="authorization.manage"><RoleForm /></ProtectedRoute> },
  { path: "/roles/:id/edit", component: <ProtectedRoute permission="authorization.manage"><RoleForm /></ProtectedRoute> },
  { path: "/roles/:id/permissions", component: <ProtectedRoute permission="authorization.manage"><RolePermissions /></ProtectedRoute> },

  // Users
  { path: "/users", component: <ProtectedRoute roles={["admin", "manager"]} permission="users.index"><Users /></ProtectedRoute> },
  { path: "/users/create", component: <ProtectedRoute roles={["admin", "manager"]} permission="users.create"><UserForm /></ProtectedRoute> },
  { path: "/users/:id/edit", component: <ProtectedRoute roles={["admin", "manager"]} permission="users.show"><UserForm /></ProtectedRoute> },
  
  { path: "/users/:id/permissions", component: <ProtectedRoute roles={["admin"]} permission="users.show"><UserPermissions /></ProtectedRoute> },

  // Students
  { path: "/students", component: <ProtectedRoute permission="students.index"><StudentList /></ProtectedRoute> },
  { path: "/students/create", component: <ProtectedRoute permission="students.create"><StudentForm /></ProtectedRoute> },
  { path: "/students/:id/edit", component: <ProtectedRoute permission="students.update"><ProtectedRoute permission="students.show"><StudentForm /></ProtectedRoute></ProtectedRoute> },
  { path: "/settings/integrations/school-sms", component: <ProtectedRoute permissionAny={["school-sms.settings.show", "school-sms.templates.index"]}><SchoolSmsSettings /></ProtectedRoute> },
  { path: "/settings/integrations/school-sms/system-templates", component: <ProtectedRoute permission="school-sms.settings.activate"><SystemSmsTemplates /></ProtectedRoute> },
  { path: "/school-sms/jobs", component: <ProtectedRoute permission="school-sms.settings.activate"><SchoolSmsOperations /></ProtectedRoute> },
  { path: "/call-reminders/jobs", component: <ProtectedRoute permission="support-forms.show"><CallReminderJobs /></ProtectedRoute> },

  // Managers
  { path: "/managers", component: <ProtectedRoute permission="managers.index"><ManagerList /></ProtectedRoute> },
  { path: "/managers/create", component: <ProtectedRoute permission="managers.create"><ManagerForm /></ProtectedRoute> },
  { path: "/managers/:id/edit", component: <ProtectedRoute permission="managers.update"><ProtectedRoute permission="managers.show"><ManagerForm /></ProtectedRoute></ProtectedRoute> },
  { path: "/data-managers", component: <ProtectedRoute permissionAny={["data-managers.index", "data-managers.show", "data-managers.create", "data-managers.update", "data-managers.delete"]}><DataManagerList /></ProtectedRoute> },
  { path: "/data-managers/create", component: <ProtectedRoute permission="data-managers.create"><DataManagerForm /></ProtectedRoute> },
  { path: "/data-managers/:id", component: <ProtectedRoute permission="data-managers.show"><DataManagerForm readOnly /></ProtectedRoute> },
  { path: "/data-managers/:id/edit", component: <ProtectedRoute permission="data-managers.update"><DataManagerForm /></ProtectedRoute> },

  // Advisers
  { path: "/advisers", component: <ProtectedRoute permission="advisers.index"><AdviserList /></ProtectedRoute> },
  { path: "/advisers/:adviserId/students", component: <ProtectedRoute roles={["admin", "manager"]} permission="advisers.show"><AdviserStudents /></ProtectedRoute> },

  // Schools
  { path: "/schools", component: <ProtectedRoute permission="schools.index"><SchoolList /></ProtectedRoute> },
  { path: "/schools/create", component: <ProtectedRoute permission="schools.create"><SchoolForm /></ProtectedRoute> },
  { path: "/schools/:id/edit", component: <ProtectedRoute permission="schools.update"><ProtectedRoute permission="schools.show"><SchoolForm /></ProtectedRoute></ProtectedRoute> },

  // Grades
  { path: "/grades", component: <ProtectedRoute permission="grades.index"><GradeList /></ProtectedRoute> },
  { path: "/grades/create", component: <ProtectedRoute permission="grades.create"><GradeForm /></ProtectedRoute> },
  { path: "/grades/:id/edit", component: <ProtectedRoute permission="grades.update"><GradeForm /></ProtectedRoute> },

  // Parent Tags
  { path: "/parent-tags", component: <ProtectedRoute permission="parent-tags.index"><ParentTagList /></ProtectedRoute> },
  { path: "/parent-tags/create", component: <ProtectedRoute permission="parent-tags.create"><ParentTagForm /></ProtectedRoute> },
  { path: "/parent-tags/:id/edit", component: <ProtectedRoute permission="parent-tags.update"><ProtectedRoute permission="parent-tags.show"><ParentTagForm /></ProtectedRoute></ProtectedRoute> },
  { path: "/parent-tags/:id/users", component: <ProtectedRoute permission="parent-tag-users.index"><ParentTagUsers /></ProtectedRoute> },

  // Support Forms
  { path: "/support-forms", component: <ProtectedRoute permission="support-forms.index"><SupportFormList /></ProtectedRoute> },
  { path: "/support-forms/create", component: <ProtectedRoute permission="support-forms.create"><SupportFormForm /></ProtectedRoute> },
  { path: "/support-forms/:id/edit", component: <ProtectedRoute permission="support-forms.update"><ProtectedRoute permission="support-forms.show"><SupportFormForm /></ProtectedRoute></ProtectedRoute> },
  { path: "/support-forms/:id", component: <ProtectedRoute permission="support-forms.show"><SupportFormDetail /></ProtectedRoute> },
  { path: "/support-forms/:id/advisers", component: <ProtectedRoute permission="support-forms.show"><SupportFormAdvisers /></ProtectedRoute> },
  {
    path: "/support-forms/:id/advisers/:adviserId/students",
    component: <ProtectedRoute permission="support-forms.show"><SupportFormAdviserStudents /></ProtectedRoute>,
  },

  // notifications
  { path: "/notifications", component: <ProtectedRoute permission="notifications.index"><NotificationsPage /></ProtectedRoute> },
  { path: "/notifications/compose", component: <ProtectedRoute permissionAny={["notifications.send", "notifications.broadcast"]}><NotificationComposePage /></ProtectedRoute> },

  // files
  { path: "/files", component: <ProtectedRoute roles={["admin", "manager", "adviser"]} permission="files.index"><FileList /></ProtectedRoute> },
  { path: "/files/create", component: <ProtectedRoute permission="files.create"><FileForm /></ProtectedRoute> },
  { path: "/files/:id/edit", component: <ProtectedRoute roles={["admin", "manager", "adviser"]} permission="files.show"><FileForm /></ProtectedRoute> },

  // tickets
  { path: "/tickets", component: <ProtectedRoute permission="tickets.index"><TicketList /></ProtectedRoute> },
  { path: "/tickets/create", component: <ProtectedRoute permission="tickets.create"><TicketCreate /></ProtectedRoute> },
  { path: "/tickets/dashboard", component: <ProtectedRoute permission="tickets.dashboard"><TicketDashboard /></ProtectedRoute> },
  { path: "/tickets/:id", component: <ProtectedRoute permission="tickets.show"><TicketDetail /></ProtectedRoute> },

  // voip
  { path: "/voip/outbound-call-histories", component: <ProtectedRoute permission="voip.outbound.index"><OutboundCallHistories /></ProtectedRoute> },
  { path: "/voip/outbound-call-histories/online", component: <ProtectedRoute permission="voip.outbound.index"><OutboundCallHistoriesLive /></ProtectedRoute> },
  {
    path: "/voip/call-traces",
    component: <ProtectedRoute permission="voip.call-traces.index"><CallTraces /></ProtectedRoute>,
  },
  {
    path: "/voip/call-queue",
    component: <ProtectedRoute permission="voip.call-queue.index"><CallQueue /></ProtectedRoute>,
  },
  { path: "/answer-sheets", component: <ProtectedRoute permission="answer-sheets.index"><AnswerSheetList /></ProtectedRoute> },
  { path: "/voip/analytics", component: <ProtectedRoute permission="voip.analytics.index"><VoipAnalytics /></ProtectedRoute> },
  { path: "/voip/duration-processing", component: <ProtectedRoute permission="voip.duration-processing.index"><DurationProcessing /></ProtectedRoute> },
  { path: "/incoming-calls/settings", component: <ProtectedRoute permission="incoming-calls.settings.show"><IncomingCallSettings /></ProtectedRoute> },
  { path: "/incoming-calls/support-form", component: <ProtectedRoute permission="incoming-calls.settings.update"><IncomingSupportFormSettings /></ProtectedRoute> },
  { path: "/incoming-calls/supporters", component: <ProtectedRoute permission="incoming-calls.supporters.index"><IncomingSupporters /></ProtectedRoute> },
  { path: "/incoming-calls/my-submissions", component: <ProtectedRoute permission="incoming-calls.result.update"><MyIncomingSubmissions /></ProtectedRoute> },
  { path: "/incoming-calls/panel", component: <ProtectedRoute permission="incoming-calls.availability.update"><IncomingSupporterPanel /></ProtectedRoute> },
  { path: "/incoming-calls", component: <ProtectedRoute permission="incoming-calls.index"><IncomingCallList /></ProtectedRoute> },
  { path: "/incoming-calls/students", component: <ProtectedRoute permission="students.index"><IncomingStudents /></ProtectedRoute> },
  { path: "/incoming-calls/students/:id", component: <ProtectedRoute permission="students.show"><IncomingStudentProfile /></ProtectedRoute> },
  { path: "/audit-logs", component: <ProtectedRoute permission="audit-logs.index"><AuditLogs /></ProtectedRoute> },
  { path: "/import-logs", component: <ProtectedRoute permission="import-logs.index"><ImportLogList /></ProtectedRoute> },
  { path: "/import-logs/:id", component: <ProtectedRoute permission="import-logs.show"><ImportLogDetail /></ProtectedRoute> },
  { path: "/backups", component: <ProtectedRoute permission="backups.execute"><BackupPage /></ProtectedRoute> },

  // external api clients
  { path: "/external-api-clients", component: <ExternalAccess permission="external-api.index"><ExternalApiClientList /></ExternalAccess> },
  { path: "/external-api-clients/logs", component: <ExternalAccess permission="external-api.logs"><ExternalApiLogs /></ExternalAccess> },
  { path: "/external-api-clients/docs", component: <ExternalAccess permission="external-api.index"><ExternalApiDocs /></ExternalAccess> },
  { path: "/external-api-clients/:id", component: <ExternalAccess permission="external-api.show"><ExternalApiClientDetail /></ExternalAccess> },

  // voip webhooks
  { path: "/voip-webhooks", component: <ProtectedRoute permission="voip-webhooks.index"><VoipWebhookList /></ProtectedRoute> },
  { path: "/voip-webhooks/create", component: <ProtectedRoute permission="voip-webhooks.create"><VoipWebhookForm /></ProtectedRoute> },
  { path: "/voip-webhooks/logs", component: <ProtectedRoute permission="voip-webhooks.logs"><VoipWebhookLogs /></ProtectedRoute> },
  { path: "/voip-webhooks/:id/edit", component: <ProtectedRoute permission="voip-webhooks.update"><ProtectedRoute permission="voip-webhooks.show"><VoipWebhookForm /></ProtectedRoute></ProtectedRoute> },

  // reports
  { path: "/reports", component: <ProtectedRoute permission="reports.index"><ReportsDashboard /></ProtectedRoute> },
  { path: "/reports/incoming-call-performance", component: <ProtectedRoute permission="incoming-call-performance-reports.index"><IncomingCallPerformance /></ProtectedRoute> },
  { path: "/reports/adviser-call-performance", component: <ProtectedRoute permission="reports.adviser-call-performance.index"><AdviserCallPerformance /></ProtectedRoute> },
  { path: "/reports/adviser-performance", component: <ProtectedRoute permission="reports.adviser-performance.index"><AdviserPerformance /></ProtectedRoute> },
  { path: "/reports/adviser-form-performance", component: <ProtectedRoute permission="adviser-form-performance-reports.index"><AdviserFormPerformanceReport /></ProtectedRoute> },
  { path: "/reports/contact-forms-comprehensive", component: <ProtectedRoute permission="reports.contact-forms-comprehensive.index"><ContactFormsComprehensive /></ProtectedRoute> },
  { path: "/reports/contact-forms-online", component: <ProtectedRoute permission="reports.contact-forms-online.index"><ContactFormsOnline /></ProtectedRoute> },
  { path: "/reports/student-voip-comprehensive", component: <ProtectedRoute permission="reports.student-voip-comprehensive.index"><StudentVoipComprehensive /></ProtectedRoute> },
  { path: "/reports/student-call-summary", component: <ProtectedRoute permission="reports.student-call-summary.index"><StudentCallSummary /></ProtectedRoute> },
  { path: "/reports/student-contact-records", component: <ProtectedRoute permission="reports.student-contact-records.index"><StudentContactRecords /></ProtectedRoute> },
  { path: "/reports/student-contact-records/:studentId", component: <ProtectedRoute permission="reports.student-contact-records.show"><StudentContactRecordDetail /></ProtectedRoute> },
  { path: "/reports/inactive-advisers", component: <ProtectedRoute permission="reports.inactive-advisers.index"><InactiveAdvisers /></ProtectedRoute> },
  { path: "/reports/support-form-answers", component: <ProtectedRoute permission="reports.support-form-answers.index"><SupportFormAnswers /></ProtectedRoute> },
  { path: "/reports/adviser-form-capacity", component: <ProtectedRoute permission="reports.adviser-form-capacity.index"><AdviserFormCapacity /></ProtectedRoute> },
  { path: "/dynamic-reports", component: <ProtectedRoute permission="dynamic-reports.index"><DynamicReportList /></ProtectedRoute> },
  { path: "/dynamic-reports/create", component: <ProtectedRoute permission="dynamic-reports.create"><DynamicReportWizard /></ProtectedRoute> },
  { path: "/dynamic-reports/:id/edit", component: <ProtectedRoute permission="dynamic-reports.update"><DynamicReportWizard /></ProtectedRoute> },
  { path: "/dynamic-reports/:id", component: <ProtectedRoute permission="dynamic-reports.show"><DynamicReportView /></ProtectedRoute> },

  // admin - dashboard widgets
  { path: "/admin/dashboard-widgets", component: <ProtectedRoute roles={["admin"]}><DashboardWidgetsAdmin /></ProtectedRoute> },

  // Bale integration
  { path: "/settings/integrations/bale/schools", component: <ProtectedRoute permission="bale.admin.settings.show"><BaleSchoolsPage /></ProtectedRoute> },
  { path: "/settings/integrations/bale/connections", component: <ProtectedRoute permission="bale.admin.connections.index"><BaleConnectionsPage /></ProtectedRoute> },
  { path: "/settings/integrations/bale/health", component: <ProtectedRoute permission="bale.admin.health.show"><BaleHealthPage /></ProtectedRoute> },
  { path: "/settings/integrations/bale/outbox", component: <ProtectedRoute permission="bale.admin.messages.index"><BaleOutboxPage /></ProtectedRoute> },
  { path: "/settings/integrations/bale/configuration", component: <ProtectedRoute permission="bale.admin.global-settings.show"><BaleConfigurationPage /></ProtectedRoute> },
  { path: "/logs/bale", component: <ProtectedRoute permission="bale.logs.index"><BaleLogsPage /></ProtectedRoute> },
  { path: "/profile/bale", component: <BaleAccount /> },

  // admin - user sessions
  { path: "/admin/users/:userId/sessions", component: <ProtectedRoute permission="auth.sessions.index" roles={["admin"]}><AdminUserSessions /></ProtectedRoute> },
  { path: "/admin/sessions", component: <ProtectedRoute permission="auth.sessions.index" roles={["admin"]}><AdminSessions /></ProtectedRoute> },
  { path: "/security/ip-bans", component: <ProtectedRoute permission="auth.ip-bans.index" roles={["admin"]}><IpBans /></ProtectedRoute> },

  // super adviser portal
  { path: "/super-adviser-portal/schools", component: <ProtectedRoute permission="super-adviser-portal.schools.index"><SuperAdviserSchools /></ProtectedRoute> },
  { path: "/super-adviser-portal/advisers", component: <ProtectedRoute permission="super-adviser-portal.advisers.index"><SuperAdviserAdvisers /></ProtectedRoute> },
  { path: "/super-adviser-portal/support-forms", component: <ProtectedRoute permission="super-adviser-portal.support-forms.index"><SuperAdviserSupportForms /></ProtectedRoute> },
  { path: "/super-adviser-portal/students", component: <ProtectedRoute permission="super-adviser-portal.students.index"><SuperAdviserStudents /></ProtectedRoute> },
  { path: "/super-adviser-portal/performance-report", component: <ProtectedRoute permission="super-adviser-portal.performance-report.index"><SuperAdviserPerformanceReport /></ProtectedRoute> },
  { path: "/super-adviser-portal/monitoring", component: <ProtectedRoute permission="super-adviser-portal.monitoring.index"><SuperAdviserMonitoring /></ProtectedRoute> },
  { path: "/super-adviser-portal/salary", component: <ProtectedRoute permission="super-adviser-portal.salary.index"><SuperAdviserSalary /></ProtectedRoute> },
  { path: "/super-adviser-portal/answer-sheet/:formId", component: <ProtectedRoute permission="super-adviser-portal.answer-sheet.index"><SuperAdviserAnswerSheet /></ProtectedRoute> },

  // adviser portal
  { path: "/adviser-calls", component: <ProtectedRoute permission="adviser-portal.schools.index"><AdviserPortalSchools /></ProtectedRoute> },
  { path: "/adviser-calls/schools/:schoolId", component: <ProtectedRoute permission="adviser-portal.schools.index"><AdviserPortalSchoolTasks /></ProtectedRoute> },
  { path: "/adviser-calls/schools/:schoolId/planned-calls", component: <ProtectedRoute permission="adviser-portal.support-forms.index"><AdviserPortalSupportForms /></ProtectedRoute> },
  { path: "/adviser-calls/schools/:schoolId/incomplete-calls", component: <ProtectedRoute permission="adviser-portal.students.index"><AdviserPortalIncompleteCalls /></ProtectedRoute> },
  { path: "/adviser-calls/forms/:formId", component: <ProtectedRoute permission="adviser-portal.students.index"><AdviserPortalFormDetail /></ProtectedRoute> },
  { path: "/adviser-portal/support-forms/:formId/students", component: <ProtectedRoute permission="adviser-portal.students.index"><AdviserPortalFormDetail /></ProtectedRoute> },
  { path: "/adviser-calls/forms/:formId/students/:studentId", component: <ProtectedRoute permission="adviser-portal.students.show"><AdviserPortalStudentProfile /></ProtectedRoute> },
  { path: "/adviser-calls/logs", component: <ProtectedRoute permission="adviser-portal.call-logs.index"><AdviserPortalCallLogs /></ProtectedRoute> },
  { path: "/adviser-calls/stats", component: <ProtectedRoute permission="adviser-portal.stats.show"><AdviserPortalStats /></ProtectedRoute> },
  { path: "/adviser-calls/interrupted-calls", component: <ProtectedRoute roles={["adviser"]} permission="support-forms.show"><AdviserPortalInterruptedCalls /></ProtectedRoute> },

  //   //Email
  { path: "/email-inbox", component: <EmailInbox /> },
  { path: "/email-read/:id?", component: <EmailRead /> },
  { path: "/email-template-basic", component: <EmailBasicTemplte /> },
  { path: "/email-template-alert", component: <EmailAlertTemplte /> },
  { path: "/email-template-billing", component: <EmailTemplateBilling /> },

  //   //Invoices
  { path: "/invoices-list", component: <InvoicesList /> },
  { path: "/invoices-detail", component: <InvoiceDetail /> },
  { path: "/invoices-detail/:id?", component: <InvoiceDetail /> },

  //   // Tasks
  { path: "/tasks-list", component: <TasksList /> },
  { path: "/tasks-create", component: <TasksCreate /> },
  { path: "/tasks-kanban", component: <TasksKanban /> },

  //   //Projects
  { path: "/projects-grid", component: <ProjectsGrid /> },
  { path: "/projects-list", component: <ProjectsList /> },
  { path: "/projects-overview", component: <ProjectsOverview /> },
  { path: "/projects-overview/:id", component: <ProjectsOverview /> },
  { path: "/projects-create", component: <ProjectsCreate /> },

  //   //Blog
  { path: "/blog-list", component: <BlogList /> },
  { path: "/blog-grid", component: <BlogGrid /> },
  { path: "/blog-details", component: <BlogDetails /> },

  { path: "/job-grid", component: <JobGrid /> },
  { path: "/job-details", component: <JobDetails /> },
  { path: "/job-categories", component: <JobCategories /> },
  { path: "/job-list", component: <JobList /> },
  { path: "/job-apply", component: <ApplyJobs /> },
  { path: "/candidate-list", component: <CandidateList /> },
  { path: "/candidate-overview", component: <CandidateOverview /> },

  // Contacts
  { path: "/contacts-grid", component: <ContactsGrid /> },
  { path: "/contacts-list", component: <ContactsList /> },
  { path: "/contacts-profile", component: <ContactsProfile /> },

  //   //Charts
  { path: "/apex-charts", component: <ChartApex /> },
  { path: "/chartjs-charts", component: <ChartjsChart /> },
  { path: "/e-charts", component: <EChart /> },
  { path: "/sparkline-charts", component: <SparklineChart /> },
  { path: "/charts-knob", component: <ChartsKnob /> },
  { path: "/re-charts", component: <ReCharts /> },

  //   // Icons
  { path: "/icons-boxicons", component: <IconBoxicons /> },
  { path: "/icons-dripicons", component: <IconDripicons /> },
  { path: "/icons-materialdesign", component: <IconMaterialdesign /> },
  { path: "/icons-fontawesome", component: <IconFontawesome /> },

  //   // Tables
  { path: "/tables-basic", component: <BasicTables /> },
  { path: "/tables-datatable", component: <DatatableTables /> },

  //   // Maps
  { path: "/maps-google", component: <MapsGoogle /> },

  //   // Forms
  { path: "/form-elements", component: <FormElements /> },
  { path: "/form-layouts", component: <FormLayouts /> },
  { path: "/form-advanced", component: <FormAdvanced /> },
  { path: "/form-editors", component: <FormEditors /> },
  { path: "/form-mask", component: <FormMask /> },
  { path: "/form-repeater", component: <FormRepeater /> },
  { path: "/form-uploads", component: <FormUpload /> },
  { path: "/form-wizard", component: <FormWizard /> },
  { path: "/form-validation", component: <FormValidations /> },
  { path: "/dual-listbox", component: <DualListbox /> },

  //   // Ui
  { path: "/ui-alerts", component: <UiAlert /> },
  { path: "/ui-buttons", component: <UiButtons /> },
  { path: "/ui-cards", component: <UiCards /> },
  { path: "/ui-carousel", component: <UiCarousel /> },
  { path: "/ui-colors", component: <UiColors /> },
  { path: "/ui-dropdowns", component: <UiDropdown /> },
  { path: "/ui-offcanvas", component: <UiOffCanvas /> },
  { path: "/ui-general", component: <UiGeneral /> },
  { path: "/ui-grid", component: <UiGrid /> },
  { path: "/ui-images", component: <UiImages /> },
  { path: "/ui-lightbox", component: <UiLightbox /> },
  { path: "/ui-modals", component: <UiModal /> },
  { path: "/ui-progressbars", component: <UiProgressbar /> },
  { path: "/ui-tabs-accordions", component: <UiTabsAccordions /> },
  { path: "/ui-typography", component: <UiTypography /> },
  { path: "/ui-video", component: <UiVideo /> },
  { path: "/ui-session-timeout", component: <UiSessionTimeout /> },
  { path: "/ui-rating", component: <UiRating /> },
  { path: "/ui-rangeslider", component: <UiRangeSlider /> },
  { path: "/ui-notifications", component: <UiNotifications /> },
  { path: "/ui-placeholders", component: <UiPlaceholders /> },
  { path: "/ui-toasts", component: <UiToasts /> },
  { path: "/ui-utilities", component: <UiUtilities /> },

  //   //Utility
  { path: "/pages-starter", component: <PagesStarter /> },
  { path: "/pages-timeline", component: <PagesTimeline /> },
  { path: "/pages-faqs", component: <PagesFaqs /> },
  { path: "/pages-pricing", component: <PagesPricing /> },

  //   // this route should be at the end of all other routes
  //   // eslint-disable-next-line react/display-name
  { path: "/", exact: true, component: <Navigate to="/dashboard" /> },
];

const publicRoutes = [
  { path: "/logout", component: <Logout /> },
  { path: "/login", component: <Login /> },
  { path: "/forgot-password", component: <ForgetPwd /> },
  { path: "/register", component: <Register /> },

  { path: "/pages-maintenance", component: <PagesMaintenance /> },
  { path: "/pages-comingsoon", component: <PagesComingsoon /> },
  { path: "/pages-404", component: <Pages404 /> },
  { path: "/pages-500", component: <Pages500 /> },
  { path: "/crypto-ico-landing", component: <CryptoIcoLanding /> },

  //   // Authentication Inner
  { path: "/pages-login", component: <Login1 /> },
  { path: "/pages-login-2", component: <Login2 /> },
  { path: "/pages-register", component: <Register1 /> },
  { path: "/pages-register-2", component: <Register2 /> },
  { path: "/page-recoverpw", component: <Recoverpw /> },
  { path: "/page-recoverpw-2", component: <Recoverpw2 /> },
  { path: "/pages-forgot-pwd", component: <ForgetPwd1 /> },
  { path: "/pages-forgot-pwd-2", component: <ForgetPwd2 /> },
  { path: "/auth-lock-screen", component: <LockScreen /> },
  { path: "/auth-lock-screen-2", component: <LockScreen2 /> },
  { path: "/page-confirm-mail", component: <ConfirmMail /> },
  { path: "/page-confirm-mail-2", component: <ConfirmMail2 /> },
  { path: "/auth-email-verification", component: <EmailVerification /> },
  { path: "/auth-email-verification-2", component: <EmailVerification2 /> },
  { path: "/auth-two-step-verification", component: <TwostepVerification /> },
  {
    path: "/auth-two-step-verification-2",
    component: <TwostepVerification2 />,
  },
];

// export { authProtectedRoutes, publicRoutes };
export { authProtectedRoutes, publicRoutes }
