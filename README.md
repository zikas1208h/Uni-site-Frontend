# HNU University Portal — Frontend

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8%20(Oxc)-646CFF?style=flat-square&logo=vite&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-v5-FF4154?style=flat-square)
![i18n](https://img.shields.io/badge/i18n-EN%20%2F%20AR%20RTL-26A69A?style=flat-square)
![Playwright](https://img.shields.io/badge/Tests-Vitest%20%2B%20Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-2EA44F?style=flat-square)

Modern, bilingual (English & Arabic RTL) React + Vite application for the **HNU University Portal**, featuring a monochrome Liquid Glass interface, role-based dashboards, interactive quiz workflows, and automated unit + E2E test coverage.

- **Live Deployment:** [https://hnu-portal.vercel.app](https://hnu-portal.vercel.app)
- **Backend API:** [zikas1208h/Uni-site-2.0](https://github.com/zikas1208h/Uni-site-2.0)

---

## Architecture & Request Flow

```mermaid
flowchart LR
    UI["React 18 UI (Liquid Glass + Draggable Dock)"] --> Router["React Router 7 (Role Guards)"]
    Router --> Query["TanStack React Query + RAM-only Auth"]
    UI --> I18N["i18next (EN / AR RTL + Arabic PDF Reshaper)"]
    Query --> Axios["Axios Client"]
    Axios --> Proxy["Vercel Same-Origin Proxy (/api/* & /health)"]
    Proxy --> API["Uni-site-2.0 Express Backend"]
```

*Vercel rewrites `/api/:path*` and `/health` to the backend so auth cookies remain same-origin across browsers (including Safari).*

---

## Role-Based Capabilities

| Portal Area | Student | Doctor / Assistant | Admin / Superadmin |
| :--- | :---: | :---: | :---: |
| Dashboard, Profile, Help & Guided Tour | Yes | Yes | Yes |
| Course Registration & Schedule Viewer | Yes | View | Full Control |
| Assignments & Submissions | Submit | Create & Grade | Manage |
| Interactive Quizzes (`TakeQuiz` / `QuizBuilderModal`) | Take Quizzes | Build & Review Attempts | Full Access |
| Course Materials (`UploadMaterial` / `ViewMaterials`) | View / Download | Upload & Manage | Full Access |
| Grades & Grade Statistics | View Own | Manage & Analyze | Full Access |
| PDF Roster Import & Excel/PDF Data Exports | — | — | Yes |
| Registration Periods, Staff Management & Audit Logs | — | — | Yes |

---

## Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Core** | React 18, React Router 7, Vite 8 (Oxc JSX transform) |
| **Data & Networking** | TanStack React Query v5, Axios |
| **Internationalization** | `i18next`, `react-i18next`, `arabic-persian-reshaper` |
| **Exports & UI** | `lucide-react`, `exceljs`, `jspdf`, `jspdf-autotable`, Vercel Analytics |
| **Testing & Lint** | Vitest, Playwright E2E, ESLint (`--max-warnings=0`), custom i18n auditor |

---

## Environment Variables

Copy `.env.example` to `.env`:

| Variable | Description |
| :--- | :--- |
| `REACT_APP_API_URL` | Backend API base URL (e.g. `http://localhost:5000/api`) |
| `REACT_APP_ENV` | Application environment identifier (`development` / `production`) |

---

## Available Scripts

| Command | Action |
| :--- | :--- |
| `npm run dev` / `npm start` | Start Vite dev server on `http://localhost:3000` |
| `npm run build` | Build production bundle (`vite build`) |
| `npm run preview` | Preview production build locally (`vite preview`) |
| `npm test` | Run Vitest unit tests (`vitest run`) |
| `npm run test:e2e` | Execute Playwright end-to-end suite (`playwright test`) |
| `npm run lint` | Run ESLint with zero warnings allowed (`eslint src --max-warnings=0`) |
| `npm run audit:i18n` | Audit EN/AR translation keys (`node scripts/audit-i18n.mjs`) |

---

## Local Setup

```bash
git clone https://github.com/zikas1208h/Uni-site-Frontend.git
cd Uni-site-Frontend
npm install
cp .env.example .env
npm run dev
```

*Requires Node.js `>= 18.0.0`.*

---

## License & Author
Released under the [MIT License](LICENSE).  
**Mazen Hossam** — [Zikas1208h@gmail.com](mailto:Zikas1208h@gmail.com)
