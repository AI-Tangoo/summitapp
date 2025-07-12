# Tangoo Sync Summit 2025 - Event Management Platform

## Overview

This is a comprehensive React-based event management platform built for the Tangoo Sync Summit 2025. The application provides tools for managing event agendas and speaker analysis with an interactive dashboard interface. The system features a complete role-based access control system with 5 distinct user roles (Super Admin, Admin, Approver, Proposer, Viewer) and includes draft agenda functionality, proposal workflows, and AI-assisted planning capabilities. The system uses a full-stack TypeScript architecture with React frontend and Express backend, utilizing PostgreSQL for data persistence through Drizzle ORM.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **UI Library**: Shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom brand colors (Tangoo orange #FF6A00, navy #003366)
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query for server state management
- **Build Tool**: Vite for development and production builds

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **API Pattern**: RESTful API design with `/api` prefix
- **Development**: TSX for TypeScript execution in development

### Data Storage Solutions
- **Database**: PostgreSQL (configured for Neon Database serverless)
- **ORM**: Drizzle ORM for type-safe database operations
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Storage Interface**: Abstract storage interface with memory-based implementation for development

## Key Components

### Database Schema
- **agenda_items**: Stores agenda items with title, duration, objectives, facilitator info
- **speakers**: Comprehensive speaker profiles including domains, styles, languages, and media
- **users**: Basic user management structure

### Frontend Pages
- **Home**: Landing page with hero section and feature overview
- **Agenda**: Interactive agenda planner with drag-and-drop functionality
- **Speakers**: Speaker analysis dashboard with profile and comparison views
- **Not Found**: 404 error handling

### UI Components
- Comprehensive Shadcn/ui component library
- Custom agenda board with timeline visualization
- Speaker profile cards and comparison tables
- Session modal for agenda item creation
- Responsive header with navigation

## Data Flow

1. **Client Requests**: React components use TanStack Query for API calls
2. **API Layer**: Express routes handle CRUD operations through storage interface
3. **Data Layer**: Storage interface abstracts database operations
4. **Response**: Type-safe data transfer using shared schema definitions

The application uses PostgreSQL database with comprehensive schema including users, agenda items, draft agenda items, proposals, comments, notifications, and invitations. Key features include:

## Recent Changes (July 2025)

### Major Architecture Evolution
- **Proposer Role System**: Evolved from basic commenter role to full proposer capability with draft agenda functionality
- **Draft Agenda Management**: Added complete draft agenda system allowing proposers to create, edit, and submit full agenda proposals
- **Enhanced Proposal Workflow**: Supports both individual item changes and complete agenda proposals
- **Link-based Invitation System**: Implemented shareable invitation links with automatic role assignment
- **AI Helper Integration**: Prepared infrastructure for AI-assisted agenda planning and suggestions

### Strategic Dashboard Implementation (July 11, 2025)
- **Refined Dual-View System**: Implemented sophisticated "Full Summit View" and "Single Day View" for strategic planning
- **Note-Based Proposal System**: Elegant three-level proposal system (Overall/Day/Session) with Draft Mode integration
- **Read-Only Draft Mode**: Draft Mode completely disabled editing, focusing purely on proposal functionality
- **Visual Design Enhancement**: Professional UI with consistent button styling and strategic block visualization
- **Duration-Based Blocks**: Proportional session blocks in Full Summit View for strategic overview comparison

### Enhanced Single Day View with Hybrid Navigation (July 12, 2025)
- **Compact Time Column**: Reduced time display to 64px width with stacked hour/AM-PM format
- **Expanded Day Columns**: CSS Grid layout maximizes horizontal space for session content
- **Hybrid Day Navigation**: Previous/next arrows with disabled states for first/last days
- **Jump-to-Day Dropdown**: Clickable date opens full day list with current day highlighting
- **Consistent Design Language**: All navigation elements match existing UI components and styling
- **Smart Navigation Logic**: Arrows disabled appropriately, dropdown shows all available days

### Single Day View Refinements - Focus, Density, and Detail (July 12, 2025)
- **Focused Day Display**: Single Day View strictly limited to one day at a time, no horizontal scrolling
- **Compact Timeline Rows**: Reduced hourly row height from 80px to 60px in Single Day View for increased density
- **Fixed Side Panel**: Replaced on-click popovers with 384px fixed side panel docked to right viewport
- **Enhanced Session Details**: Larger, more stable area for viewing session information with smooth slide-in animation
- **Improved Visual Feedback**: Selected sessions show orange ring indicator with consistent styling
- **Responsive Time Calculations**: Adjusted pixel-per-minute calculations for compact timeline (60px vs 80px per hour)

### Database Schema Updates
- Added `draftAgendaItems` table for proposer draft management
- Extended `proposals` table to support full agenda proposals and AI suggestions
- Updated user roles to include 'proposer' replacing 'commenter'
- Enhanced invitation system with token-based links

### API Enhancements
- Complete draft agenda API endpoints (`/api/draft-agenda/*`)
- Copy live agenda to draft functionality
- Submit draft as proposal endpoint
- Enhanced role-based authentication middleware

### Frontend Improvements
- Strategic dashboard with dual-view controls and professional styling
- Enhanced agenda page with draft mode toggle and proposal integration
- Improved role-based UI permissions and consistent button design
- Better error handling and user feedback

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL serverless driver
- **drizzle-orm**: Type-safe ORM for database operations
- **@tanstack/react-query**: Server state management
- **wouter**: Lightweight React router
- **@radix-ui/***: Accessible UI primitives
- **tailwindcss**: Utility-first CSS framework

### Development Tools
- **vite**: Fast build tool and dev server
- **tsx**: TypeScript execution for development
- **esbuild**: Fast bundler for production builds
- **@replit/vite-plugin-runtime-error-modal**: Development error overlay

## Deployment Strategy

### Development
- Vite dev server with HMR (Hot Module Replacement)
- TSX for backend development execution
- Replit-specific plugins for development environment

### Production Build
1. **Frontend**: Vite builds React app to `dist/public`
2. **Backend**: ESBuild bundles server code to `dist/index.js`
3. **Database**: Drizzle migrations applied via `db:push` command

### Environment Configuration
- Database URL required via `DATABASE_URL` environment variable
- Node.js production mode via `NODE_ENV=production`
- Single command deployment with `npm start`

The architecture supports easy scaling from development to production with minimal configuration changes, particularly around database connectivity and static asset serving.