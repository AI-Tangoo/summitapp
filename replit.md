# Tangoo Sync Summit 2025 - Event Management Platform

## Overview

This is a comprehensive React-based event management platform for the Tangoo Sync Summit 2025. It provides tools for managing event agendas and speaker analysis through an interactive dashboard. The system features a robust role-based access control system with 5 distinct user roles (Super Admin, Admin, Approver, Contributor, Viewer), supporting draft agenda functionality, proposal workflows, and AI-assisted planning capabilities. The project aims to streamline event management, offering a centralized hub for planning, collaboration, and content organization.

## Event Details

- **Event Dates**: January 19-23, 2025
- **Core Summit**: January 20-22, 2025
- **Location**: Sicily, Italy (Slopes of Mount Etna)

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
- **Design System**: Shadcn/ui components built on Radix UI primitives.
- **Styling**: "Milky Glass & Deep Purple" Theme with Tailwind CSS:
  - **Global Background**: Milky lavender base (#F8F7FC) with gradient from #EBE5FF to #F8F7FC
  - **Hero Sections (Summit Topics Overview)**: Deep purple glass with gradient from rgba(46, 16, 101, 0.95) to rgba(88, 28, 135, 0.9), white headlines, lavender body text
  - **Control Panels (Agenda Versions)**: Light glass with rgba(255, 255, 255, 0.6) background, purple border accents
  - **Version Cards Active**: Dark purple (#6D28D9) with white text and neon purple glow
  - **Session Cards (Deep Glass)**: Dark purple gradient with pure white (#FFFFFF) text for maximum contrast
  - **Break Cards (Ghost Glass)**: Very faint purple tint (rgba(139, 92, 246, 0.08)) with dark indigo text (#4C1D95) and dashed borders
- **Typography**: Inter font family with explicit font weights for headlines and body copy
- **Button Styling**: Pill-shaped buttons (fully rounded corners) on the Home Landing Page
- **Visual Design**: Premium "Milky Glass" aesthetic with deep purple accent elements
- **Mobile Optimization**: Comprehensive mobile optimization for speaker management, including vertical button layouts, compact text sizing, and touch-friendly controls.

### Technical Implementations
- **Frontend**: React 18 with TypeScript, using Wouter for routing and TanStack Query for server state management. Vite is used for builds.
- **Backend**: Node.js with Express.js framework, written in TypeScript. RESTful API design with a `/api` prefix.
- **Data Storage**: PostgreSQL (configured for Neon Database serverless) accessed via Drizzle ORM for type-safe operations. Drizzle Kit manages schema and migrations.
- **Data Flow**: Client requests via TanStack Query, handled by Express routes through an abstract storage interface, interacting with the database.
- **Authentication**: Comprehensive redirect system preserving user's intended destination, OAuth state parameter usage for session persistence, and a reusable `ProtectedRoute` component for role-based access control. Automatic account activation for pending users on first sign-in.
- **Agenda Management**: Comprehensive versioning system with rename, unfinalize, hide/show capabilities, and advanced role-based visibility. Unlimited version creation is supported.
- **Speaker Management**: Integrated system at `/speakers` with full CRUD operations, a 6-tier status workflow, rich comment system, role-based permissions, theme management, and media integration. Individual speaker pages (`/speakers/:speakerId`) support in-place editing for authorized roles.
- **Notifications & Comments**: Centralized "Notifications" page displaying recent comment activity with direct navigation to specific comment locations. Admin users have comment moderation capabilities.
- **PDF Export**: Professional PDF export of agenda details with a cover page, comprehensive content, and Tangoo branding.
- **Suggestion System**: Contributor-only suggestion workflow for overall agenda and individual sessions.
- **Cost Optimization**: Implemented database connection pooling (max: 5, min: 1), in-memory caching, reduced session TTL (2 days), request caching middleware, strategic PostgreSQL indexes, query batching/deduplication, aggressive response compression, and dynamic resource allocation.
- **Cache Synchronization**: Robust cache invalidation strategies across agenda and speaker data to ensure immediate UI updates and prevent stale data.

### Feature Specifications
- **Role-Based Access Control**: Five distinct roles: Super Admin, Admin, Approver, Contributor, Viewer.
- **Agenda Planning**: Interactive agenda planner with drag-and-drop functionality, duration-based blocks for strategic overview, and tiered content display for calendar tiles.
- **Speaker Analysis**: Dashboard with speaker profiles and comparison views.
- **User Management**: Direct user creation and deletion capabilities.
- **Invitation System**: Link-based invitation system with automatic role assignment.
- **AI Integration**: Infrastructure prepared for AI-assisted agenda planning and suggestions.

## External Dependencies

- **@neondatabase/serverless**: PostgreSQL serverless driver.
- **drizzle-orm**: Type-safe ORM for database operations.
- **@tanstack/react-query**: Server state management library.
- **wouter**: Lightweight React router.
- **@radix-ui/***: Accessible UI primitives.
- **tailwindcss**: Utility-first CSS framework.