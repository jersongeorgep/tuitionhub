# School Tutoin — AI Interactive Textbooks & School Management SaaS

> **Learn every chapter. Understand every word. Manage every school day.**

A unified multi-tenant EdTech SaaS monorepo built with **Laravel 13 REST API** (`api/`) and **Next.js App Router + TypeScript + Tailwind CSS** (`web/`).

## Portals Included
1. **Student Learning Studio (`/student`, `/student/chapters/[id]`)**
   - Curriculum explorer (`Board → Class → Subject → Published Chapters`)
   - **Tap-to-Understand Interactive Chapter Reader**: exact character-offset contextual word spans (e.g., *river bank* vs *financial bank*), IPA pronunciation, **Normal & Slow audio playback**, English / Malayalam / Hindi meanings, child-friendly examples, Personal Vocabulary Notebook, full-paragraph read-aloud, offline chapter snapshot sync, practice quizzes with instant grading, flashcards, slide outlines, and printable worksheets.
2. **Parent Multi-Child Portal (`/parent`)**
   - Multi-child switcher under one parent login showing attendance rate, chapter quiz scores, homework diary, school notices, fee invoices, and unified entitlement status.
3. **School Management ERP Workspace (`/school`)**
   - Strictly tenant-isolated per school (`school_id` enforcement): seat quota bar, classrooms, student roster, **bulk CSV student import** with automatic school seat allocation, fast daily attendance, digital diary/homework (linkable directly to interactive chapters), school announcements, and fee collection with receipt generation.
4. **Platform Admin & Human-Reviewed AI Content Studio (`/admin`)**
   - Executive SaaS KPIs (schools, students, active seats, estimated MRR)
   - **AI Content Generation Pipeline**: paste/upload textbook chapter text → extracts paragraphs, anchors contextual word spans, generates Malayalam/Hindi translations, MCQs, flashcards & worksheets → places chapter in `in_review` (never auto-publishes!)
   - **Teacher Review Queue**: inline word-span meaning/translation editor + **Approve & Publish** governance gate.
5. **Hybrid Subscriptions & Unified Entitlements (`/pricing`)**
   - Direct-to-parent plans (₹0–₹1,499/yr) + B2B school annual licenses (₹50–₹450/student/yr)
   - One student identity across home and school with automatic duplicate-billing prevention.

## Quick Start (Local Development)

### 1. Start Laravel REST API (Port 8000)
```powershell
cd c:\projects\tuitionhub\school-tutoin-saas\api
php artisan migrate:fresh --seed
php artisan serve
```

### 2. Start Next.js Web SaaS (Port 3000)
```powershell
cd c:\projects\tuitionhub\school-tutoin-saas\web
npm.cmd run dev
```

Open **http://localhost:3000** and use the **Switch Role** button in the top navigation bar (or sign in at `/login`).

## Seeded Demo Accounts (Password: `Password123!`)
| Role | Email | Highlights |
| :--- | :--- | :--- |
| **Student (School Seat)** | `aarav.student@example.com` | Class 4 • Covered by St. Mary's School License (duplicate billing blocked) |
| **Student (Free Tier)** | `rohan.free@example.com` | Class 4 • Can read Free Preview Chapter 1; upgrade gate on Paid chapters |
| **Parent (2 Children)** | `meera.parent@example.com` | Tracks Aarav (School License) & Diya (Individual Student Plus) |
| **School Principal (ERP)** | `principal@stmarys.edu.in` | Full St. Mary's Public School ERP workspace |
| **Teacher** | `anita.teacher@stmarys.edu.in` | Class 4-A attendance, homework diary & content review |
| **Platform Admin & AI** | `admin@schooltutoin.app` | AI Content Generator, Teacher Review Queue & School Onboarding |
| **School #2 Principal** | `principal@greenvalley.edu.in` | Second tenant for verifying strict multi-tenant isolation |

## Optional Production Keys (`api/.env`)
- **MySQL 8**: Set `DB_CONNECTION=mysql` with your WAMP/production MySQL credentials (all migrations are MySQL 8 compatible).
- **Live Gemini AI Generation**: Set `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-2.0-flash`.
- **Razorpay Live/Test Keys**: Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
