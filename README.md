# Tervix

Multi-tenant SaaS CRM for real estate agencies in Pakistan.

![Next.js](https://img.shields.io/badge/Next.js-16.5.0-black?logo=next.js)
![React](https://img.shields.io/badge/React-19.3.1-61dafb?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Mongoose](https://img.shields.io/badge/Mongoose-9.13.2-green?logo=mongodb)
![Auth.js](https://img.shields.io/badge/Auth.js-5.0.0--beta.32-purple)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-38bdf8?logo=tailwindcss)
![Zod](https://img.shields.io/badge/Zod-4.6.7-3068b7)

**Live Demo:** https://tervix-crm.vercel.app

## Demo Credentials

Public demo with sample Pakistani real estate data:

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@pakestates.pk` | `Demo1234!` |
| Agent 1 | `hamza@pakestates.pk` | `Demo1234!` |
| Agent 2 | `ayesha@pakestates.pk` | `Demo1234!` |

## Overview

Tervix is a multi-tenant CRM built for real estate agencies in Pakistan. It helps teams manage buyer and seller leads, property inventory in PKR (marla, kanal, and sq ft), follow-up reminders, and agent performance in one workspace. Every tenant-owned record carries an indexed `orgId` taken strictly from the server session, keeping each agency's data isolated.

## Features

- **Auth & Agency Registration**: Registering creates a new organization and first admin user; credentials login via Auth.js.
- **Role-Based Access**: `admin` manages team members, organization settings, properties, and all leads; `agent` views/edits assigned leads and views properties.
- **Leads & Pipeline**: Drag-and-drop Kanban board (`New`, `Contacted`, `Site Visit`, `Negotiation`, `Closed Won`, `Closed Lost`) plus searchable, paginated table view with horizontal filter chips.
- **Activity Timeline**: Log notes, calls, and automatic status changes per lead.
- **Follow-ups & Notifications**: Schedule due date/time reminders with `Today`, `Overdue`, `Upcoming`, and `Completed` views and an in-app notification badge.
- **Properties Inventory**: Track houses, plots, flats, and commercial units in PKR with marla, kanal, or sq ft units, status (`Available`, `Reserved`, `Sold`), and lead linking.
- **Dashboard**: Total leads, new this week, follow-ups due today, conversion rate, leads by status/source, and admin-only agent performance.
- **CSV Import**: Bulk import leads with column validation and error preview before saving.
- **WhatsApp Click-to-Chat**: Direct `wa.me` links on every lead.
- **Team & Organization Settings**: Admin-only member management and agency profile settings.
- **Light & Dark Theme**: Responsive layout for desktop and mobile with persistent light/dark mode.

## Screenshots

<table>
  <tr>
    <th>Landing page</th>
    <th>Leads pipeline</th>
    <th>Lead detail</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/landing.png" alt="Landing page" /></td>
    <td><img src="docs/screenshots/pipeline.png" alt="Leads pipeline" /></td>
    <td><img src="docs/screenshots/lead-detail.png" alt="Lead detail" /></td>
  </tr>
  <tr>
    <th>Properties</th>
    <th>Dashboard</th>
    <th>Follow-ups</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/properties.png" alt="Properties" /></td>
    <td><img src="docs/screenshots/dashboard.png" alt="Dashboard" /></td>
    <td><img src="docs/screenshots/follow-ups.png" alt="Follow-ups" /></td>
  </tr>
  <tr>
    <th>Team and admin</th>
    <th>Dark mode</th>
    <th>Phone view</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/team.png" alt="Team and admin" /></td>
    <td><img src="docs/screenshots/dark-mode.png" alt="Dark mode" /></td>
    <td><img src="docs/screenshots/mobile.png" alt="Phone view" /></td>
  </tr>
</table>

The screenshots show seeded demo data from the seed script.

## Security and Architecture Notes

- `orgId` is always read from the server session, never from request body, query, or URL.
- Server-side role checks enforce admin-only access on `/team`, `/settings`, team/org APIs, and property write operations.
- All API inputs are validated on the server with Zod.
- Login and register endpoints use MongoDB TTL-backed atomic rate limiting.

## Getting Started

1. **Requirements**: Node.js 20+ and a MongoDB instance (local or Atlas).
2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Environment variables**: Copy `.env.example` to `.env.local` and configure:
   - `MONGODB_URI`: MongoDB connection string
   - `AUTH_SECRET`: Secret key for Auth.js JWT/session signing
   - `APP_URL`: Public base URL of the app (used for password reset and alert links)
   - `EMAIL_HOST`: SMTP server host
   - `EMAIL_PORT`: SMTP server port (e.g. `465` or `587`)
   - `EMAIL_USER`: SMTP username / sender address
   - `EMAIL_PASS`: SMTP password or app password
   - `EMAIL_FROM_NAME`: Display name for outgoing emails
   - `DEMO_ORG_SLUG` (optional): Slug of the public demo agency to lock down destructive actions and outgoing emails
   - `SEED_ALLOW` (optional): Set to `true` to allow running the seed script

4. **Seed demo data** (refuses to run in `production` or without `SEED_ALLOW=true`):

   ```bash
   SEED_ALLOW=true npm run seed
   ```

5. **Run development server**:

   ```bash
   npm run dev
   ```

6. **Build for production**:

   ```bash
   npm run build
   ```

## Deployment

Deploy on Vercel with MongoDB Atlas. Set `MONGODB_URI`, `AUTH_SECRET`, `APP_URL`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, and `EMAIL_FROM_NAME` in your Vercel project environment variables. Optionally set `DEMO_ORG_SLUG=pak-estates-demo` to protect the public demo agency. Do not set `SEED_ALLOW` in production; the seed script refuses to run when `NODE_ENV=production`.
