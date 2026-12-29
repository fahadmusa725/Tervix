# Tervix

Multi-tenant CRM for real estate agencies in Pakistan.

![Next.js](https://img.shields.io/badge/Next.js-16.5.0-black?logo=next.js)
![React](https://img.shields.io/badge/React-19.3.1-61dafb?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Mongoose](https://img.shields.io/badge/Mongoose-9.13.2-green?logo=mongodb)
![Auth.js](https://img.shields.io/badge/Auth.js-5.0.0--beta.32-purple)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-38bdf8?logo=tailwindcss)
![Zod](https://img.shields.io/badge/Zod-4.6.7-3068b7)
![Nodemailer](https://img.shields.io/badge/Nodemailer-8.0.11-0f766e)

**Live Demo:** https://tervix-crm.vercel.app

## Demo Logins

Public demo with sample Pakistani real estate data. Risky actions (password change, admin password reset, blocking or allowing login, deleting leads or properties, uploading or removing property photos, changing agency settings, and adding agents) and outgoing emails are turned off in the demo account.

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@pakestates.pk` | `Demo1234!` |
| Agent 1 | `hamza@pakestates.pk` | `Demo1234!` |
| Agent 2 | `ayesha@pakestates.pk` | `Demo1234!` |

## Overview

Tervix is built for real estate agencies in Pakistan. Most agencies track buyer calls, property listings, and reminders in notebooks or scattered WhatsApp chats, which leads to missed calls, duplicate leads between agents, and lost deals. Tervix puts everything in one workspace with PKR prices, marla/kanal/sq ft units, and strict data separation for each agency via a server-side `orgId`.

## Features

- **Roles and Permissions**: Admins manage all leads, properties, team members, and settings. Agents see and edit only their assigned leads, view all properties, and cannot delete leads or properties.
- **Leads Board and Table**: Drag-and-drop Board view (`New`, `Contacted`, `Site Visit`, `Negotiation`, `Closed Won`, `Closed Lost`) plus a searchable, paginated table view with horizontal filter chips.
- **Suggested Properties and Shortlist**: On each lead, Tervix suggests up to 5 available properties matching the buyer's city, property type, and budget (with up to 10% headroom). Area matches rank first, and agents can send details via WhatsApp or shortlist them.
- **Customer Inquiry Form**: Each agency can turn on a public form at `/f/<slug>` (no login required) with required PKR budget, city suggestions, honeypot spam protection, and rate limits. Submissions create a new unassigned lead.
- **Duplicate Phone Warning**: Checks the last 10 digits across spaces, dashes, and `+92` prefixes. Admins see a warning with links; agents are blocked from saving or importing a number that already belongs to another agent or an unassigned lead.
- **Reminders**: Schedule date and time reminders in Pakistan time (Asia/Karachi) with `Today`, `Overdue`, `Upcoming`, and `Completed` views and a live notification badge.
- **Call Notes and History**: Log calls, notes, and automatic status changes per lead.
- **Properties Inventory**: Track houses, plots, flats, and commercial units in PKR with marla, kanal, or sq ft sizes and `Available`, `Reserved`, or `Sold` status. Admins can add, edit, and delete listings, and upload up to 5 photos per property (JPG, PNG, or WebP, max 5 MB each) directly to Cloudinary via server-signed uploads. Removed photos and photos belonging to deleted properties or agencies are cleaned up from Cloudinary.
- **Account Controls**: Every user has a My Account page to change their own password (keeps the current session active and signs out other devices). Admins can reset an agent's password or block/allow their login from the Team page; blocking signs the user out immediately via `sessionVersion` and shows how many leads remain assigned.
- **Password Reset**: Forgot password and reset password pages using single-use, 30-minute SHA-256 hashed tokens and rate limiting.
- **Request a Demo**: Public signup is closed. Agencies can submit a request at `/request-demo` (protected by phone validation, honeypot, and MongoDB rate limiting). Requests are saved as platform data, emailed to all `PlatformAdmin` accounts, and managed in the super admin Demo Requests inbox (`/platform/demo-requests`) with `New`/`Contacted` status and delete controls.
- **Excel Download and CSV Import**: Admins can download all leads as a UTF-8 BOM CSV file formatted for Excel (formula-safe, readable Pakistan timestamps, hyphenated 11-digit phones). Users can also import leads from CSV with column validation and error preview.
- **WhatsApp Click-to-Chat**: Direct `wa.me` links on leads and suggested properties.
- **Dashboard**: Total leads, new this week, reminders today, Deals Won percentage, status breakdown, Where Leads Came From, and admin-only agent performance.
- **Light and Dark Theme**: Persistent theme toggle with responsive mobile and desktop layouts.
- **Email Alerts**: When a buyer submits the public Customer Inquiry Form, active admins of that agency receive an email alert with escaped HTML content (skipped for the demo account).
- **Super Admin Panel (`/platform`)**: Separate platform owner login (`/platform/login`) with isolated `PlatformAdmin` sessions. Lists all agencies with user, lead, and property counts, supports creating new agencies (emails a 24-hour set-password link to the new admin; no password is set by the platform owner), activating/deactivating agencies, setting monthly PKR fees, recording manual payments (`Cash`, `Bank transfer`, `Easypaisa`, `JazzCash`), viewing Demo Requests (`/platform/demo-requests`), and permanently deleting deactivated non-demo agencies in a MongoDB transaction while keeping payment records for accounting and cleaning up Cloudinary photos.
- **Tenant Isolation Guard and Tests**: A Mongoose plugin on `Lead`, `LeadActivity`, `FollowUp`, `Property`, and `User` rejects queries and aggregations that do not include a concrete `orgId` filter unless explicitly opted out with `allowCrossTenant: true`. Automated `node:test` tests cover the guard, cross-agency isolation, agent scoping, platform API protection, closed public registration, Cloudinary photo ownership checks, and transactional agency deletion using `mongodb-memory-server`.

## Screenshots

<table>
  <tr>
    <th>Landing</th>
    <th>Dashboard</th>
    <th>Leads Board</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/landing.png" alt="Landing page" /></td>
    <td><img src="docs/screenshots/dashboard.png" alt="Dashboard" /></td>
    <td><img src="docs/screenshots/pipeline.png" alt="Leads Board" /></td>
  </tr>
  <tr>
    <th>Lead Detail</th>
    <th>Properties</th>
    <th>Reminders</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/lead-detail.png" alt="Lead detail" /></td>
    <td><img src="docs/screenshots/properties.png" alt="Properties" /></td>
    <td><img src="docs/screenshots/follow-ups.png" alt="Reminders" /></td>
  </tr>
  <tr>
    <th>Inquiry Form</th>
    <th>Dark Mode</th>
    <th>Phone View</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/inquiry-form.png" alt="Customer Inquiry Form" /></td>
    <td><img src="docs/screenshots/dark-mode.png" alt="Dark mode" /></td>
    <td><img src="docs/screenshots/mobile.png" alt="Phone view" /></td>
  </tr>
</table>

The screenshots show seeded demo data from the seed script.

## Local Setup

1. **Requirements**: Node.js 20+ and MongoDB running as a replica set (MongoDB Atlas already is). Agency deletion uses a MongoDB transaction.

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Environment variables**: Copy `.env.example` to `.env.local` and fill in your values:

   ```env
   MONGODB_URI=mongodb://localhost:27017/tervix
   AUTH_SECRET=replace-with-a-secure-random-secret-at-least-32-chars
   APP_URL=http://localhost:3000
   EMAIL_HOST=smtp.example.com
   EMAIL_PORT=465
   EMAIL_USER=no-reply@example.com
   EMAIL_PASS=replace-with-smtp-password
   EMAIL_FROM_NAME=Tervix
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   # DEMO_ORG_SLUG=pak-estates-demo
   # SEED_ALLOW=true
   ```

4. **Seed demo data** (refuses to run when `NODE_ENV=production` or without `SEED_ALLOW=true`):

   ```bash
   SEED_ALLOW=true npm run seed
   ```

5. **Create a super admin account** (prompts interactively for name, email, and hidden password; running it again for the same email resets the password and ends old sessions):

   ```bash
   npm run create-super-admin
   ```

6. **Run tests**:

   ```bash
   npm test
   ```

7. **Run the development server**:

   ```bash
   npm run dev
   ```

8. **Build for production**:

   ```bash
   npm run build
   ```
