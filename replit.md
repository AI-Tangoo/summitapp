# Tangoo Sync Summit 2025 - Event Management Platform

## Overview

This is a React-based event management platform built for the Tangoo Sync Summit 2025. The application provides tools for managing event agendas and speaker analysis with an interactive dashboard interface. The system uses a full-stack TypeScript architecture with React frontend and Express backend, utilizing PostgreSQL for data persistence through Drizzle ORM.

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

The application currently uses in-memory storage for development but is architected to easily switch to PostgreSQL database operations.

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

## Recent Changes: Latest modifications with dates

### July 11, 2025 - Google Single Sign-On Implementation
- **Added Google OAuth 2.0 Authentication**: Implemented comprehensive Google SSO system with passport-google-oauth20
- **Domain Security**: Added @tangoomedia.com email domain validation for enterprise security
- **Authentication Flow**: Created login page, user session management, and logout functionality
- **UI Components**: Built Google Sign-In button with proper branding and user profile dropdown
- **Database Schema**: Extended user table with Google ID, profile images, and display names
- **Session Management**: Implemented secure session storage with PostgreSQL
- **Error Handling**: Added proper error states for missing OAuth credentials
- **Status**: Requires Google OAuth credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) to be fully functional