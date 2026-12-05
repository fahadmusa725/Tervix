# Tervix

Multi-tenant SaaS CRM built for real estate agencies in Pakistan.

![Next.js](https://img.shields.io/badge/Next.js-16.5.0-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9.13-green?logo=mongodb)
![Auth.js](https://img.shields.io/badge/Auth.js-v5_beta-purple)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-38bdf8?logo=tailwindcss)
![Zod](https://img.shields.io/badge/Zod-4.6-3068b7)

**Live Demo:** [Coming Soon](#)

## Overview

Tervix helps Pakistani real estate agencies manage buyer/seller leads, property inventory (in PKR, marla, kanal, and sq ft), follow-up reminders, and agent performance in a single multi-tenant workspace. Every organization is strictly isolated via server-side `orgId` scoping.

## Features

- **Multi-Tenant Auth & Roles**: Agency registration (creates org + admin), credentials login with rate limiting, and Admin/Agent role-based access.
- **Leads & Visual Pipeline**: Drag-and-drop Kanban board (`New`, `Contacted`, `Site Visit`, `Negotiation`, `Closed Won`, `Closed Lost`) plus searchable, filterable, paginated table view.
- **Activity Timeline**: Log calls, notes, and automatic status changes per lead.
- **Follow-ups & Notifications**: Due date/time reminders with `Today`, `Overdue`, `Upcoming`, and `Completed` views plus a live notification badge.
- **Properties Inventory**: Track houses, plots, flats, and commercial units with PKR pricing, marla/kanal/sq ft units, status (`Available`, `Reserved`, `Sold`), and lead linking.
- **Dashboard Analytics**: Total leads, new this week, follow-ups due today, conversion rate, leads by status/source, and admin-only agent performance.
- **CSV Bulk Import**: Column validation and error preview before importing leads.
- **WhatsApp Click-to-Chat**: Direct `wa.me` links on every lead.
- **Light & Dark Mode**: Responsive layout usable on desktop and mobile.

## Screenshots

The screenshots below show seeded demo data from the seed script.

<table>
  <tr>
    <th>Landing Page</th>
    <th>Leads & Pipeline</th>
    <th>Lead Detail</th>
  </tr>
  <tr>
    <td><img src="/docs/screenshots/landing.png" alt="Landing Page" /></td>
    <td><img src="/docs/screenshots/pipeline.png" alt="Leads and Pipeline" /></td>
    <td><img src="/docs/screenshots/lead-detail.png" alt="Lead Detail" /></td>
  </tr>
  <tr>
    <th>Properties</th>
    <th>Dashboard</th>
    <th>Notifications & Follow-ups</th>
  </tr>
  <tr>
    <td><img src="/docs/screenshots/properties.png" alt="Properties" /></td>
    <td><img src="/docs/screenshots/dashboard.png" alt="Dashboard" /></td>
    <td><img src="/docs/screenshots/follow-ups.png" alt="Follow-ups" /></td>
  </tr>
  <tr>
    <th>Admin & Team</th>
    <th>Dark Mode</th>
    <th>Phone View</th>
  </tr>
  <tr>
    <td><img src="/docs/screenshots/team.png" alt="Team" /></td>
    <td><img src="/docs/screenshots/dark-mode.png" alt="Dark Mode" /></td>
    <td><img src="/docs/screenshots/mobile.png" alt="Phone View" /></td>
  </tr>
</table>

## Setup Instructions

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` and set your MongoDB connection string and Auth.js secret:

   ```bash
   cp .env.example .env.local
   ```

3. **Seed demo data**

   ```bash
   npm run seed
   ```

   Demo credentials created by the seed script:
   - **Admin**: `admin@pakestates.pk` / `Demo1234!`
   - **Agent 1**: `hamza@pakestates.pk` / `Demo1234!`
   - **Agent 2**: `ayesha@pakestates.pk` / `Demo1234!`

4. **Run the development server**

   ```bash
   npm run dev
   ```
