# Domain Map

Compact locator for active product features. Routes not listed here are mostly inherited template/demo routes even if still registered in `src/routes/index.jsx`.

| Domain | Pages | Service | API route key | Main routes |
|---|---|---|---|---|
| Dashboard | `pages/Dashboard`, `pages/Admin/DashboardWidgets` | `dashboardService` | `dashboard` | `/dashboard`, `/admin/dashboard-widgets` |
| Auth/profile/sessions | `pages/Authentication`, `pages/Sessions` | `authService`, `profileService`, `sessionService` | `auth`, `profile` | `/login`, `/profile`, `/admin/users/:userId/sessions` |
| Authorization | `pages/Permissions`, `pages/Roles` | `permissionService`, `roleService` | `permissions`, `roles` | `/permissions*`, `/roles*` |
| Users/impersonation/role import | `pages/Users` | `userService`, `userSwitchService` | `users`, `userSwitch` | `/users*` |
| Managers | `pages/Managers` | `managerService` | `managers` | `/managers*` |
| Data managers | `pages/DataManagers` | `dataManagerService` | `dataManagers` | `/data-managers*` |
| Advisers | `pages/Advisers` | `adviserService` | `advisers` | `/advisers*` |
| Students | `pages/Students` | `studentService` | `students` | `/students*` |
| Schools | `pages/Schools` | `schoolService` | `schools` | `/schools*` |
| Grades | `pages/Grades` | `gradeService` | `grades` | `/grades*` |
| Parent tags | `pages/ParentTags` | `parentTagService` | `parentTags` | `/parent-tags*` |
| Support forms | `pages/SupportForms` | `supportFormService` | `supportForms` | `/support-forms*` |
| Answer sheets | `pages/AnswerSheets` | `answerSheetService` | `answerSheets` | `/answer-sheets` |
| Files | `pages/Files` | `fileService` | `files` | `/files*` |
| Tickets | `pages/Tickets` | `ticketService` | `tickets` | `/tickets*` |
| School chat | `pages/Chat` | `chatService` | `chat` | `/chat` |
| Chat AI assistant | `pages/ChatAi`, `pages/Chat` | `chatAiService` | `chat.ai*` | `/settings/chat-ai`, `/chat` |
| Notifications | `pages/Notifications` | `notificationService` | `notifications` | `/notifications*` |
| Audit logs | `pages/AuditLogs` | `auditLogService` | `auditLogs` | `/audit-logs` |
| Import logs | `pages/ImportLogs` | `importLogService` | `importLogs` | `/import-logs*` |
| Local backups | `pages/Backups` | `backupService`, `backupController`, `backupDirectoryStore` | `backups` | `/backups` |
| Billing and subscriptions | `pages/Billing` | `billingService` | `billing` | `/billing/invoices`, `/billing/invoices/:id`, `/billing/pricing`, `/billing/payment/callback`, `/billing/capacity-cases`, `/billing/call-access` (call overrides and monthly form grace) |
| VoIP history/live/traces/call queue/duration processing | `pages/Voip` | `voipService`, `callQueueService`, `voipDurationProcessingService` | `voip` | `/voip/outbound-call-histories*`, `/voip/call-traces`, `/voip/call-queue`, `/voip/duration-processing` |
| VoIP analytics | `pages/Voip/Analytics` | `voipAnalyticsService` | `voipAnalytics` | `/voip/analytics` |
| VoIP webhooks | `pages/VoipWebhooks` | `voipWebhookService` | `voipWebhooks` | `/voip-webhooks*` |
| Live monitor | `pages/LiveMonitor`, `components/PresenceHeartbeat.jsx` | `liveMonitorService` | `liveMonitor`, `auth.heartbeat` | `/live-monitor` (admin or manager with `live-monitor.index`) |
| Incoming calls | `pages/IncomingCalls`, `components/IncomingCalls` | `incomingCallService` | `incomingCalls` | `/incoming-calls*`, `/incoming-calls/support-form` |
| External API clients | `pages/ExternalApi` | `externalApiService` | `externalApiClients` | `/external-api-clients*` |
| Reports | `pages/Reports` | `reportService`, `adviserFormPerformanceReportService`, `studentCallSummaryService`, `studentContactRecordService` | `reports`, `adviserFormPerformanceReports` | `/reports`, `/reports/adviser-call-performance`, `/reports/adviser-performance`, `/reports/adviser-form-performance`, `/reports/contact-forms-comprehensive`, `/reports/contact-forms-online`, `/reports/student-voip-comprehensive`, `/reports/student-call-summary`, `/reports/student-contact-records*`, `/reports/inactive-advisers`, `/reports/support-form-answers` |
| Dynamic reports | `pages/DynamicReports` | `dynamicReportService` | `dynamicReports` | `/dynamic-reports*` |
| Adviser portal | `pages/AdviserPortal` | `adviserPortalService` | `adviserPortal` | `/adviser-calls*` |
| Super-adviser portal | `pages/SuperAdviserPortal` | `superAdviserPortalService` | `superAdviserPortal` | `/super-adviser-portal*` |
| Bale integration | `pages/BaleMiniApp`, `pages/BaleAdmin` | `baleService` | `bale` | `/bale-mini-app`, `/settings/integrations/bale/*` (schools, connections, health, outbox), `/logs/bale`, `/profile/bale` |
| School SMS | `pages/SchoolSms`, student edit profile, billing invoice bulk action | `schoolSmsService` | `schoolSms` | `/settings/integrations/school-sms`, `/settings/integrations/school-sms/system-templates`, `/school-sms/jobs`, `/students/:id/edit` |
| Next-call reminders | `pages/CallReminders`, `pages/SupportForms`, `pages/AdviserPortal` | `callReminderService` | `callReminders` | `/call-reminders/jobs`, `/support-forms/:id`, adviser answer drawer |

## Cross-cutting ownership

- Route registration is centralized in `src/routes/index.jsx`; routes do not currently carry permission metadata.
- Sidebar visibility is separately controlled in `SidebarContent.jsx`. Adding a route does not add navigation or authorization automatically.
- `<Can>` and `useAuth()` hide/guard actions in the UI. Backend authorization remains authoritative.
- Shared notifications are rendered in the topbar and use the notification service.
- Dashboard widgets have both user customization endpoints and admin role/status management endpoints.
- Support forms are the most connected aggregate: questions, advisers, adviser students, bulk assignment, status changes, interrupted calls, and portal answer flows.
- School, adviser, student, support-form, call-history, and report filters often share IDs but do not share global state; check payload naming in the specific service.

## High-value references by task

| Task | Canonical reference |
|---|---|
| Standard server-paginated CRUD list | `pages/Users/Users.jsx` or `pages/Schools/SchoolList.jsx` |
| Create/edit controlled form | `pages/Schools/SchoolForm.jsx` |
| Complex dynamic form/questions | `pages/SupportForms/SupportFormForm.jsx` |
| CSV streaming/export progress | `pages/Voip/OutboundCallHistories.jsx` |
| XLSX bulk import/preview | `pages/Students/StudentList.jsx` |
| Live socket updates | `pages/Voip/OutboundCallHistoriesLive.jsx` |
| Role/permission assignment | `pages/Roles/RolePermissions.jsx`, `pages/Users/UserPermissions.jsx` |
| Multi-step portal workflow | `pages/AdviserPortal/FormDetail.jsx`, `StudentProfile.jsx` |
| Analytics filters/charts | `pages/Reports/ReportsDashboard.jsx`, `pages/Voip/Analytics/VoipAnalytics.jsx` |
| Runtime dashboard composition | `pages/Dashboard/index.jsx`, `WidgetConfigModal.jsx`, `WidgetPicker.jsx` |

- My incoming support submissions: `/incoming-calls/my-submissions`, `MyIncomingSubmissions.jsx`, `incomingCallService.jsx`, API keys `incomingCalls.mySubmissions` / `mySubmission`; permission `incoming-calls.result.update`. List and answer editing are scoped by school and the authenticated supporter; backend enforces ownership.
