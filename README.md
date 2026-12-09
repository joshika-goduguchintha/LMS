# Library Management System (LMS)

A modern, full-stack, enterprise-grade Library Management System designed for educational institutions, libraries, and universities. Built with **React.js**, **Node.js/Express**, and **Supabase (PostgreSQL + Auth)**.

---

## 🌟 Key Features

### 🔐 Authentication & Security
- **Multi-Role Access Control**: Dedicated dashboards and route protection for **Admin/Librarian**, **Faculty**, and **Student**.
- **CAPTCHA & OTP Verification**: Integrated hCaptcha protection and email OTP verification across registration and authentication.
- **Mandatory First-Login Password Change**: Forces any new user created by administrators or self-registered to choose their own personal password upon initial sign-in.
- **Session Management**: JWT token storage, automatic expiry detection, and graceful redirection to login.
- **Supabase Row Level Security (RLS)**: Enforces database-level isolation between users and roles.
- **Security Audit Trail**: Logs critical system events, auth attempts, fine transactions, and catalog modifications.

### 📚 Book Catalog & Inventory Management
- Full catalog management: ISBN, Title, Categories/Genres, Authors, Shelf Location, Publisher, Year, and Synopses.
- Real-time inventory tracking: `total_copies` vs `available_copies`.
- Hold & reservation queues with automated position updates when copies are returned.

### 🔄 Circulation & Circulation Policies
- **Issue Books**: Associate books to members with configurable due dates.
- **Returns & Renewals**: Automatic return stamping and renewal allowances.
- **Role-based Lending Privileges**:
  - **Students**: 14-day borrowing period, max 3 books simultaneously.
  - **Faculty**: 30-day extended borrowing period, max 10 books simultaneously, priority queue.

### 💰 Fines & Penalties
- Automatic late-fee calculation ($1.00/day configurable).
- Direct online payment settlement or administrative cash/card payment collection.
- Fine waivers for academic exemptions.

### 📊 Intelligence & Reporting
- Summary dashboards with active circulation cards, metrics, and overdue highlights.
- One-click **CSV** and **PDF** exports for Books, Loans, and Fine transactions.

---

## 📁 Project Structure

```
kotha/
├── client/                     # React (Vite) Frontend
│   ├── src/
│   │   ├── components/         # DashboardLayout, HCaptcha, UI components
│   │   ├── contexts/           # AuthContext (session, roles, profile)
│   │   ├── pages/
│   │   │   ├── auth/           # Login, Register, Forgot/Reset/Change Password
│   │   │   ├── admin/          # AdminDashboard, ManageBooks, Loans, Fines, Users, Reports
│   │   │   ├── student/        # StudentDashboard, BrowseBooks, MyLoans, MyFines, Wishlist
│   │   │   ├── faculty/        # FacultyDashboard (extended privileges)
│   │   │   └── shared/         # Profile, Notifications
│   │   ├── services/           # API and Supabase client
│   │   ├── App.jsx             # Route definitions & protected routes
│   │   ├── main.jsx            # React root
│   │   └── index.css           # Modern design system & styles
│   └── .env.example
├── server/                     # Node.js + Express Backend
│   ├── middleware/             # Auth JWT verification, RBAC, Captcha validation
│   ├── routes/                 # Books, Users, Loans, Fines, Reservations, Reports, Settings
│   ├── services/               # Supabase admin client, Nodemailer
│   ├── utils/                  # Audit logging, fee calculators
│   ├── server.js               # Express app entrypoint
│   └── .env.example
└── database/
    └── migrations/
        └── 001_schema.sql      # Supabase PostgreSQL schema & RLS policies
```

---

## 🚀 Quick Setup & Installation

### 1. Database Setup (Supabase)
1. Log in to your [Supabase Dashboard](https://supabase.com) and create a new project.
2. Go to the **SQL Editor** tab in your Supabase dashboard.
3. Open `database/migrations/001_schema.sql` and run the entire script to create all tables, views, RLS policies, and triggers.

### 2. Configure Backend (`server/`)
1. Open the `server/` directory:
   ```bash
   cd server
   npm install
   ```
2. Create a `.env` file from `.env.example`:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   PORT=5000
   NODE_ENV=development
   HCAPTCHA_SECRET=0x0000000000000000000000000000000000000000
   ```
3. Start the server:
   ```bash
   npm run dev
   ```

### 3. Configure Frontend (`client/`)
1. Open the `client/` directory:
   ```bash
   cd client
   npm install
   ```
2. Create a `.env` file from `.env.example`:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_HCAPTCHA_SITE_KEY=10000000-ffff-ffff-ffff-000000000000
   VITE_API_URL=http://localhost:5000/api
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Access the web app at `http://localhost:5173`.

---

## 👥 Default Roles & Capabilities

| Feature | Admin / Librarian | Faculty | Student |
|---|:---:|:---:|:---:|
| Manage Catalog & Inventory | ✅ | ❌ | ❌ |
| Issue / Return Circulation | ✅ | ❌ | ❌ |
| User Account Management | ✅ | ❌ | ❌ |
| Fine Waivers & Overrides | ✅ | ❌ | ❌ |
| System Policy Settings | ✅ | ❌ | ❌ |
| CSV / PDF Analytics Export | ✅ | ❌ | ❌ |
| Security Audit Trail | ✅ | ❌ | ❌ |
| Borrow Limits | N/A | **10 Books** | **3 Books** |
| Borrow Period | N/A | **30 Days** | **14 Days** |
| Hold Reservations | ✅ | ✅ | ✅ |
| Online Fine Payment | N/A | Exemption | ✅ |
