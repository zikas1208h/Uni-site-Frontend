# HNU University Portal — Frontend

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-v5-FF4154?style=flat-square)
![i18n](https://img.shields.io/badge/i18n-EN%20%2F%20AR%20RTL-26A69A?style=flat-square)
![Playwright](https://img.shields.io/badge/Tests-Vitest%20%2B%20Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)

Modern, bilingual (English & Arabic RTL) React + Vite web application for the **HNU University Portal**.

- **Live Demo:** [https://hnu-portal.vercel.app](https://hnu-portal.vercel.app)
- **Backend API:** [zikas1208h/Uni-site-2.0](https://github.com/zikas1208h/Uni-site-2.0)

---

## Key Features

- **Role-Based Portals:** Dedicated workflows and route protection for `student`, `doctor`, `assistant`, `admin`, and `superadmin`.
- **Student Experience:** Dashboard, course registration, assignments, interactive quiz taking, schedule viewer, grade tracking, profile management, guided tour, and draggable dock interface.
- **Staff & Admin Console:** Course creation, student & staff management, registration period control, schedule configuration, quiz builder & attempt reviews, grade analytics, material uploads, PDF import, Excel/PDF exports (`exceljs`, `jspdf`), and audit logs.
- **Full Internationalization (EN / AR):** Built with `i18next`, `react-i18next`, and `arabic-persian-reshaper` for full RTL layout and PDF rendering support, verified with `scripts/audit-i18n.mjs`.
- **Security & Performance:** RAM-only auth token handling, React Error Boundaries, TanStack Query caching, Vite 8 + Oxc fast builds, and Vercel same-origin `/api` proxy for cross-browser cookie/Safari reliability.
- **Automated Quality Checks:** Unit testing with **Vitest**, E2E browser testing with **Playwright**, and strict zero-warning **ESLint** checks.

---

## Tech Stack

| Category | Tools |
| :--- | :--- |
| **Core** | React 18, React Router 7, Vite 8 (Oxc) |
| **Data & HTTP** | TanStack React Query, Axios |
| **Localization** | i18next, react-i18next, arabic-persian-reshaper |
| **Exports & UI** | Lucide React, ExcelJS, jsPDF, jsPDF-AutoTable, Vercel Analytics |
| **Testing & Lint** | Vitest, Playwright, ESLint |

---

## Project Structure

```text
├── e2e/          # Playwright end-to-end tests
├── public/       # Static assets
├── scripts/      # i18n audit & build utilities
├── src/
│   ├── components/  # Reusable UI components & modals
│   ├── context/     # Auth, theme & app state contexts
│   ├── i18n/        # English & Arabic translation resources
│   ├── pages/       # Student & Admin route views
│   ├── services/    # API service modules
│   ├── styles/      # Monochrome Liquid Glass styling & themes
│   └── utils/       # Client helpers & formatters
├── vercel.json   # SPA rewrites, cache headers & /api proxy
└── vite.config.mjs
```

---

## Local Setup

### Prerequisites
- Node.js `>= 18.0.0`

### Commands
```bash
git clone https://github.com/zikas1208h/Uni-site-Frontend.git
cd Uni-site-Frontend
npm install
cp .env.example .env
# Configure VITE_API_URL / REACT_APP_API_URL in .env

npm run dev        # Start Vite dev server on http://localhost:3000
npm run build      # Production build
npm test           # Run Vitest unit tests
npx playwright test # Run Playwright E2E suite
```

---

## Author
**Mazen Hossam** — [Zikas1208h@gmail.com](mailto:Zikas1208h@gmail.com)
