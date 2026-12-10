# Offline Data Storage & Online Sync - Tools and Packages

## Overview
This document lists all tools, packages, and technologies used for saving data offline and syncing records online in the **StudentOfflineApp** project.

## Programming Languages & Runtimes

| Language | Version | Usage |
|---|---|---|
| **TypeScript** | `~6.0.3` (dev) | Primary client-side language. All Expo/React Native source files in `src/` are written in TypeScript (`.ts`, `.tsx`). |
| **JavaScript (Node.js)** | CommonJS modules | Backend server code. All files in `backend/src/` and `backend/scripts/` use plain JavaScript (`.js`). |
| **SQL** | — | SQLite queries (CREATE TABLE, INSERT, SELECT, UPDATE, DELETE, PRAGMA) executed via `expo-sqlite` on client and `node:sqlite` (if applicable) on backend JSON models. |
| **JSON** | — | Configuration (`app.json`, `eas.json`, `package.json`), seed data files in `backend/src/data/*.json`, and data exchange format for sync API payloads. |

### Runtime Environments
| Environment | Purpose |
|---|---|
| **Expo Go / Development Client** | Runs the React Native app on iOS/Android during development |
| **EAS Build** (`eas.json`) | Build configuration for Android APK and iOS builds |
| **Node.js** | Backend server runtime (native `http`, `fs/promises`, `crypto` modules) |
| **Render.com** | Hosts the backend Node.js server (`https://studentoffineappforagri.onrender.com`) |
| **Supabase Edge/Compute** | Hosts the Supabase REST API endpoints for cloud sync

## 1. Offline Storage (Client-side)

| Tool/Package | Version | Purpose |
|---|---|---|
| **`expo-sqlite`** | `~57.0.1` | Core SQLite database plugin for local offline storage. Declared in `app.json` plugins and imported in `src/lib/auth-api.ts` via `import * as SQLite from "expo-sqlite"`. |
| **SQLite WAL mode** | — | Enabled via `PRAGMA journal_mode = WAL` for better concurrent read/write performance. |

### Description
- The app opens a local SQLite database file named `student-offline-auth.db` on the device.
- All app data is stored locally first, enabling full offline functionality.
- On startup (when online), the app syncs pending records to the cloud via the backend API.

### Local SQLite Tables (Offline + Sync)
| Table | Description |
|---|---|
| `users` | Student accounts (offline authentication) |
| `student_info` | Student profile data |
| `question_answers` | Student quiz answers |
| `job_sheet_answers` | Student job sheet responses |
| `performance_answer` | Performance checklist answers |
| `lesson_content_progress` | Lesson read progress tracking |
| `lesson_content_bookmark` | Bookmarked content |
| `student_lesson_achievement` | Lesson completion badges |
| `student_module_achievement` | Module completion badges |
| `student_tutorials` | Tutorial guide progress |
| `app_settings` | Settings like `active_user_id` (local only) |

## 2. Online Sync (Backend → Supabase)

| Tool/Package | Purpose |
|---|---|
| **`Supabase`** | Cloud backend-as-a-service used for online sync. The backend (`/backend/src/services/studentSyncService.js`) connects to Supabase via REST API (`/rest/v1/`) using environment variables `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. |
| **Custom Node.js HTTP server** (`backend/src/server.js`) | A lightweight HTTP server (using native `http` module, no Express) that exposes REST endpoints and acts as the sync bridge between the offline SQLite client and Supabase cloud. |
| **`fetch` / `node:http`** | Server-side uses native `fetch` for Supabase API calls; client uses `fetch` to call the backend's `/api/sync/student-records` endpoint. |

## 3. Sync Flow

### 3.1 Client-side Sync Initiation
- **File**: `src/lib/auth-api.ts:2259`
- **Function**: `syncStudentRecordsIfOnline(userId)`
- Reads all user-related records from 9 local SQLite tables (`SYNC_TABLES`)
- POSTs records to `${BACKEND_URL}/api/sync/student-records`
- Default backend URL: `https://studentoffineappforagri.onrender.com`
- Retry logic: 2 attempts with 3-second timeout and 1.5s delay between retries

### 3.2 Backend Sync Processing
- **File**: `backend/src/controllers/syncController.js` → `backend/src/services/studentSyncService.js`
- Receives payload, creates/finds student user in Supabase
- Upserts records into Supabase tables using `on_conflict` semantics
- Uses header: `Prefer: resolution=merge-duplicates,return=minimal`

### Sync Tables (Online ↔ Supabase)
| Local Table | Supabase Table |
|---|---|
| `student_info` | `student_info` |
| `question_answers` | `question_answers` |
| `job_sheet_answers` | `job_sheet_answers` |
| `performance_answer` | `performance_answer` |
| `lesson_content_progress` | `lesson_content_progress` |
| `lesson_content_bookmark` | `lesson_content_bookmark` |
| `student_lesson_achievement` | `student_lesson_achievement` |
| `student_module_achievement` | `student_module_achievement` |
| `student_tutorials` | `student_tutorials` |

## 4. Key Client-side Packages (package.json)

| Package | Version | Role |
|---|---|---|
| `expo-sqlite` | `~57.0.1` | **Offline storage engine** — SQLite database on device |
| `expo-image-picker` | `~57.0.6` | Offline image capture/upload for student photos |
| `expo-file-system` | `~57.0.1` | File system access for offline assets |
| `expo-router` | `~57.0.7` | Navigation framework |
| `react-native` | `0.86.0` | Core React Native framework |
| `react-native-webview` | `^14.0.1` | Webview for PDF/content rendering (offline materials) |
| `expo-sharing` | `~57.0.9` | Share/export records (e.g., PDF reports) |
| `expo-print` | `~57.0.1` | Print/export student reports offline |
| `expo-web-browser` | `~57.0.1` | Open external links (lesson references) |
| `react-native-safe-area-context` | `~5.7.0` | Safe area handling |
| `react-native-screens` | `4.25.2` | Screen navigation |
| `react-native-gesture-handler` | `~2.32.0` | Gesture handling |
| `react-native-reanimated` | `4.5.0` | Animations |
| `expo-splash-screen` | `~57.0.4` | Splash screen management |
| `expo-status-bar` | `~57.0.1` | Status bar control |
| `expo-av` (via expo) | — | Audio/video playback (if lesson media included) |
| `expo-font` | `~57.0.1` | Font loading |
| `expo-image` | `~57.0.1` | Optimized image rendering |
| `@expo/vector-icons` | `^15.0.2` | Icon set (Ionicons) |
| `react` | `19.2.3` | React framework (client) |
| `eslint` | `^9.0.0` | Linting |
| `eslint-config-expo` | `~57.0.0` | Expo-specific ESLint rules |

## 5. Key Backend Packages (backend/package.json)

| Package | Purpose |
|---|---|
| Node.js `http` module | Built-in HTTP server (no external framework) |
| Node.js `url` module | URL parsing for routing |
| Node.js `fs/promises` | File-based JSON storage for seed data and staff records |
| Node.js `crypto` | Password hashing (scrypt) for staff accounts |

### Backend Storage (Offline-First File-based)
| Tool | Purpose |
|---|---|
| **File-based JSON storage** | Backend models use `fs/promises` to read/write JSON files in `backend/src/data/` for staff/users data |
| **Supabase** | Cloud sync target for student records (upsert via REST API) |

## 6. Sync Tables Configuration

Defined in both client (`src/lib/auth-api.ts:1615`) and backend (`backend/src/services/studentSyncService.js:1-11`):

```
SYNC_TABLES = [
  "student_info",
  "question_answers",
  "job_sheet_answers",
  "performance_answer",
  "lesson_content_progress",
  "lesson_content_bookmark",
  "student_lesson_achievement",
  "student_module_achievement",
  "student_tutorials"
]
```

## 7. Environment Configuration

### Client-side (TypeScript)
```typescript
const BACKEND_URL = process.env.EXPO_PUBLIC_API_URL ??
  "https://studentoffineappforagri.onrender.com";
```

### Backend (`.env` variables)
| Variable | Description |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key for authenticated API access |
| `CORS_ORIGINS` | Allowed CORS origins |
| `PORT` | Server port (default: 3001) |
| `HOST` | Server host (default: 0.0.0.0) |