# TuitionHub MVP — Laravel 13 + Vue 3

A starter MVP for an English-language tuition marketplace supporting online and offline tuition. Includes account registration/login, teacher/student roles, teacher profile verification state, subject catalogue, tutor listings, marketplace filters, booking requests/teacher acceptance, and Razorpay order/signature verification endpoints.

## Requirements
- PHP 8.3+ and Composer 2
- MySQL 8+
- Node.js 20+ and npm
- PHP extensions required by Laravel (including `pdo_mysql`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `fileinfo`, `curl`)

## Install
1. Create a MySQL database named `tuitionhub`.
2. Copy `.env.example` to `.env` and set DB credentials.
3. Run:
   ```bash
   composer install
   php artisan key:generate
   php artisan migrate --seed
   npm install
   npm run build
   php artisan serve
   ```
4. Open `http://127.0.0.1:8000`.

Demo accounts (change these immediately outside local development):
- Admin: `admin@tuitionhub.test` / `Password123!`
- Teacher: `teacher@tuitionhub.test` / `Password123!`
- Student: `student@tuitionhub.test` / `Password123!`

## Razorpay setup
Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env`. Use Razorpay test keys first. This project creates an order server-side and verifies the returned HMAC signature server-side. Add a verified Razorpay webhook before production release; do not rely on browser callbacks alone for final payment reconciliation. Never expose the secret key in frontend code.

## MVP scope and known gaps
- Teacher verification status is stored; approval/rejection UI and document upload workflow are not included yet. Seeded demo teacher is approved.
- Booking requests can be created and accepted/rejected. Slot-overlap detection, rescheduling, cancellation/refunds, attendance, group classes, parent-child accounts, messaging, notifications and teacher payouts are future milestones.
- Razorpay order creation and payment signature verification are implemented. Webhook reconciliation, refund handling, provider idempotency and production monitoring still need implementation.
- Student/parent accounts are represented by the student role in this first slice; parent role is provisioned for extension.
- Marketplace cards currently route to login; authenticated booking form is a next UI increment. Backend booking endpoint is implemented.
- No production claim: run tests, security review, payment sandbox tests and deployment hardening before accepting real payments.

## Useful commands
```bash
php artisan test
php artisan route:list
php artisan migrate:fresh --seed
npm run dev
```

## Architecture notes
- Laravel handles validation, authorization, booking state and payment signature verification.
- Spatie Laravel Permission provides role assignments (`admin`, `teacher`, `student`, `parent`).
- Inertia transports server-rendered page props to Vue 3 + TypeScript pages.
- Tailwind CSS 4 provides styling. The current screens use lightweight Tailwind components so the MVP stays easy to install. The UI includes a shadcn-vue-style Button primitive and `cn()` utility, with Reka UI and class-variance dependencies ready for additional shadcn-vue components.

## Before production
Configure HTTPS, secure cookies, mail, queue/cache drivers, rate limiting, backups, error monitoring, Razorpay webhooks, teacher KYC/verification and child-safety/privacy controls. Have legal counsel review Indian DPDP Act obligations and payment/marketplace settlement flows. Avoid storing card data.
