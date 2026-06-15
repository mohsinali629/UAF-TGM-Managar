# API Reference

Base URL: `https://your-api.railway.app`  
All protected routes require header: `Authorization: Bearer <token>`

---

## Auth  `/api/auth`

| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| POST | `/auth/login` | — | `{ identifier, password }` | Login (email or AG number) |
| POST | `/auth/validate-student` | — | `{ agNumber, tgmCode }` | Validate before registration |
| POST | `/auth/register-student` | — | `{ agNumber, tgmCode, password }` | Student self-registration |
| POST | `/auth/change-password` | Any | `{ currentPassword, newPassword }` | Change own password |
| GET | `/auth/me` | Any | — | Get current user from token |

---

## Student  `/api/student`

All require `student` role.

| Method | Path | Description |
|---|---|---|
| GET | `/student/profile` | Own profile (includes committeeRole) |
| GET | `/student/tgm-info` | TGM details + professor + president info |
| GET | `/student/attendance` | Own attendance history |
| GET | `/student/tasks` | Assigned tasks |
| POST | `/student/tasks/:id/complete` | Mark task as completed |
| GET | `/student/fines` | Fine breakdown |
| GET | `/student/leave-requests` | Own leave requests |
| POST | `/student/leave-requests` | Submit leave request |
| GET | `/student/notifications` | TGM notifications |

### Committee  `/api/student/committee`

Requires `president`, `vice_president`, or `general_secretary` committee role.

| Method | Path | Roles | Description |
|---|---|---|---|
| GET | `/committee/students` | all | All students in own TGM |
| GET | `/committee/sessions` | all | List attendance sessions |
| POST | `/committee/sessions` | president | Create new session |
| GET | `/committee/sessions/:id` | all | Session detail |
| GET | `/committee/sessions/:id/records` | all | Attendance records |
| POST | `/committee/sessions/:id/records` | all | Mark/update attendance |
| POST | `/committee/sessions/:id/submit` | all | Submit with photo + GPS |

---

## Professor  `/api/professor`

Requires `professor` or `admin` role.

| Method | Path | Description |
|---|---|---|
| GET | `/professor/tgm` | Own TGM details |
| GET | `/professor/students` | List students |
| POST | `/professor/students` | Create student |
| POST | `/professor/students/upload` | Bulk CSV import |
| GET/PATCH/DELETE | `/professor/students/:id` | Get / update / delete student |
| GET/POST | `/professor/roles` | List / assign committee roles |
| DELETE | `/professor/roles/:id` | Remove committee role |
| GET/POST | `/professor/sessions` | List / create sessions |
| GET | `/professor/sessions/:id` | Session detail |
| POST | `/professor/sessions/:id/submit` | Submit session |
| GET/POST | `/professor/sessions/:id/records` | List / mark attendance |
| PATCH | `/professor/sessions/:id/records/:rid` | Update record (same day) |
| GET/PATCH | `/professor/fine-settings` | Fine per absence + multiplier |
| GET/POST/PATCH/DELETE | `/professor/tasks` | Task management |
| GET | `/professor/leave-requests` | All leave requests |
| PATCH | `/professor/leave-requests/:id` | Approve / reject leave |
| GET/POST | `/professor/notifications` | List / send notifications |

---

## Admin  `/api/admin`

Requires `admin` role.

| Method | Path | Description |
|---|---|---|
| GET/POST | `/admin/professors` | List / create professors |
| GET/PATCH/DELETE | `/admin/professors/:id` | Manage professor |
| GET/POST | `/admin/tgms` | List / create TGMs |
| GET/PATCH/DELETE | `/admin/tgms/:id` | Manage TGM |
| GET | `/admin/students` | All students (global) |
| GET | `/admin/attendance/overview` | Color-coded health overview |
| GET | `/admin/reports/attendance` | Attendance report |
| GET | `/admin/reports/fines` | Fine report |
| POST | `/admin/control/reset-password` | Reset student password |
| GET | `/admin/control/export-pdf` | Export PDF report |

---

## Upload  `/api/upload`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/upload/signature` | Any | Cloudinary signed upload params |

---

## Response format

Success:
```json
{ "data": "..." }
```

Error:
```json
{ "error": "Human-readable message" }
```

Authentication error: HTTP 401  
Authorization error: HTTP 403  
Validation error: HTTP 400 with field-level details
