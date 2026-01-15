import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, requireRole, canManageUsers, canApproveProposals, canMakeProposals, canMakeSuggestions } from "./replitAuth";
import { appCache } from "./cache";
import { responseCacheMiddleware, queryOptimizationMiddleware } from "./middleware/cost-optimization";
import { 
  compressionMiddleware, 
  paginationHelper, 
  deduplicateRequests, 
  createLazyLoader,
  truncateResponse,
  conditionalDataLoader,
  getOptimalCacheTTL,
  requestBatcher,
  clearRequestCache
} from "./middleware/aggressive-optimization";
import { 
  staticAssetOptimization, 
  responseSizeOptimization, 
  smartRateLimit,
  healthCheckEndpoint,
  cpuOptimization
} from "./middleware/production-optimization";
import { 
  insertAgendaItemSchema, 
  insertSpeakerSchema, 
  insertProposalSchema, 
  insertCommentSchema,
  insertNotificationSchema,
  insertSessionColorSchema,
  insertSuggestionSchema,
  insertSummitButtonSchema,
  insertSessionRatingSchema,
  sessionRatings
} from "@shared/schema";
import { getCostReport } from "./middleware/cost-monitoring";
import { nanoid } from "nanoid";
import { db } from "./db";
import { agendaVersions } from "@shared/schema";
import { eq, asc, and, sql } from "drizzle-orm";

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  await setupAuth(app);
  
  // Only apply optimization middleware after auth setup and only in production
  if (process.env.NODE_ENV === 'production') {
    app.use(staticAssetOptimization());
    app.use(cpuOptimization());
    app.use(responseSizeOptimization());
    app.use(compressionMiddleware());
    app.use(responseCacheMiddleware());
    app.use(queryOptimizationMiddleware());
    app.use(smartRateLimit());
  }
  
  // Health check endpoint for autoscale monitoring
  app.get('/health', healthCheckEndpoint());

  // Cost optimization monitoring endpoint (Admin only)
  app.get('/api/cost-report', isAuthenticated, requireRole(['admin', 'super_admin']), async (req: any, res) => {
    try {
      const report = getCostReport();
      res.json(report);
    } catch (error) {
      console.error("Error generating cost report:", error);
      res.status(500).json({ error: "Failed to generate cost report" });
    }
  });

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // User management routes (Admin/Super Admin only) - Optimized with pagination
  app.get('/api/users', isAuthenticated, requireRole(['admin', 'super_admin']), async (req: any, res) => {
    try {
      const { page, limit, offset } = paginationHelper(req);
      
      // For users endpoint, check if pagination is explicitly requested
      if (req.query.page || req.query.limit) {
        const result = await deduplicateRequests(
          `users:${page}:${limit}`,
          () => requestBatcher.batchSimilarRequests('users', async () => {
            const users = await storage.getAllUsers();
            return {
              data: users.slice(offset, offset + limit),
              total: users.length,
              page,
              limit,
              hasMore: offset + limit < users.length
            };
          })
        );
        res.json(result);
      } else {
        // Return all users for backward compatibility
        const users = await storage.getAllUsers();
        console.log(`👥 Fetched ${users.length} users for admin panel:`);
        users.forEach(user => {
          console.log(`  - ${user.email} (${user.status}) - Role: ${user.role} - ID: ${user.id}`);
        });
        res.json(users);
      }
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.put('/api/users/:id/role', isAuthenticated, requireRole(['admin', 'super_admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { role } = req.body;
      
      // Super admins can manage all roles, admins cannot manage super admins
      if (req.currentUser.role !== 'super_admin' && role === 'super_admin') {
        return res.status(403).json({ error: "Cannot assign super admin role" });
      }
      
      const user = await storage.updateUserRole(id, role);
      
      // Clear users cache to ensure immediate UI updates
      clearRequestCache('users');
      clearRequestCache('users:all');
      
      res.json(user);
    } catch (error) {
      console.error("Error updating user role:", error);
      res.status(500).json({ error: "Failed to update user role" });
    }
  });

  app.delete('/api/users/:id', isAuthenticated, requireRole(['admin', 'super_admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      
      // Protect app owner account - cannot be deleted by anyone
      if (id === "44527363") {
        return res.status(403).json({ error: "Cannot delete the application owner account" });
      }
      
      // Prevent deleting yourself or other super admins (unless you're super admin)
      if (id === req.currentUser.id) {
        return res.status(400).json({ error: "Cannot delete yourself" });
      }
      
      const targetUser = await storage.getUser(id);
      if (targetUser && targetUser.role === 'super_admin' && req.currentUser.role !== 'super_admin') {
        return res.status(403).json({ error: "Cannot delete super admin" });
      }
      
      await storage.deleteUser(id);
      
      // Clear users cache to ensure immediate UI updates
      clearRequestCache('users');
      clearRequestCache('users:all');
      
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  app.post('/api/users/create-invite-link', isAuthenticated, requireRole(['admin', 'super_admin']), async (req: any, res) => {
    try {
      const { role } = req.body;
      
      if (!role) {
        return res.status(400).json({ error: "Role is required" });
      }

      // Super admins can invite anyone, admins cannot invite super admins
      if (req.currentUser.role !== 'super_admin' && role === 'super_admin') {
        return res.status(403).json({ error: "Cannot create invite for super admin role" });
      }

      const inviteToken = await storage.createInviteLink(role, req.currentUser.id);
      const inviteLink = `${req.protocol}://${req.hostname}/join?token=${inviteToken}`;
      
      res.status(201).json({ 
        token: inviteToken,
        inviteLink,
        role,
        expiresIn: '7 days'
      });
    } catch (error) {
      console.error("Error creating invite link:", error);
      res.status(500).json({ error: "Failed to create invite link" });
    }
  });

  app.post('/api/users/create-direct', isAuthenticated, requireRole(['admin', 'super_admin']), async (req: any, res) => {
    try {
      const { email, role } = req.body;
      
      if (!email || !role) {
        return res.status(400).json({ error: "Email and role are required" });
      }

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "User with this email already exists" });
      }

      // Super admins can create anyone, admins cannot create super admins
      if (req.currentUser.role !== 'super_admin' && role === 'super_admin') {
        return res.status(403).json({ error: "Cannot create super admin user" });
      }

      const user = await storage.createUserDirectly(email, role, req.currentUser.id);
      
      // Clear any cached user data to ensure fresh data on next request
      clearRequestCache('users');
      clearRequestCache('users:all');
      
      res.status(201).json(user);
    } catch (error) {
      console.error("Error creating user directly:", error);
      res.status(500).json({ error: "Failed to create user" });
    }
  });

  app.get('/api/users/validate-invite/:token', async (req, res) => {
    try {
      const { token } = req.params;
      const invite = await storage.validateInviteLink(token);
      
      if (!invite) {
        return res.status(404).json({ error: "Invalid or expired invite link" });
      }
      
      res.json({ role: invite.role, createdBy: invite.createdBy });
    } catch (error) {
      console.error("Error validating invite:", error);
      res.status(500).json({ error: "Failed to validate invite" });
    }
  });

  // Public agenda versions endpoint - returns only finalized versions for unauthenticated users
  app.get("/api/agenda/versions/public", async (req: any, res) => {
    try {
      console.log(`🌐 Public versions request - returning finalized versions only`);
      
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      // Get only finalized versions for public access
      const versions = await storage.getAgendaVersionsForRole('viewer');
      const finalizedVersions = versions.filter(v => v.status === 'finalized');
      console.log(`📋 Public access - returning ${finalizedVersions.length} finalized versions:`, finalizedVersions.map(v => `${v.id}:${v.name}`));
      res.json(finalizedVersions);
    } catch (error) {
      console.error("Error fetching public agenda versions:", error);
      res.status(500).json({ error: "Failed to get public agenda versions" });
    }
  });

  // Agenda version management routes
  app.get("/api/agenda/versions", isAuthenticated, requireRole(['super_admin', 'admin', 'approver', 'contributor', 'viewer']), async (req: any, res) => {
    try {
      const userId = req.user.claims?.sub;
      const userFromDb = await storage.getUser(userId);
      const userRole = userFromDb?.role || req.user.claims?.role || 'viewer';
      console.log(`🔍 User ID: ${userId}, DB role: ${userFromDb?.role}, Claims role: ${req.user.claims?.role}, Final role: ${userRole}`);
      
      // CRITICAL FIX: Remove aggressive cache clearing that causes UI freezing
      // Force immediate fresh data fetch - bypass caching but don't clear existing cache
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      res.set('Surrogate-Control', 'no-store');
      
      // REMOVED: Cache clearing operations that were causing UI freezing
      // The database will return fresh data without needing to clear cache
      console.log(`🚀 UI-safe fetch: Fetching fresh data without cache clearing to prevent UI freeze`);
      
      const versions = await storage.getAgendaVersionsForRole(userRole);
      console.log(`📋 ${userRole} user - returning ${versions.length} versions:`, versions.map(v => `${v.id}:${v.name}(${v.status})`));
      res.json(versions);
    } catch (error) {
      console.error("Error fetching agenda versions:", error);
      res.status(500).json({ error: "Failed to get agenda versions" });
    }
  });

  app.get("/api/agenda/versions/active", isAuthenticated, requireRole(['super_admin', 'admin', 'approver']), async (req: any, res) => {
    try {
      const versions = await storage.getActiveAgendaVersions();
      res.json(versions);
    } catch (error) {
      console.error("Error fetching active agenda versions:", error);
      res.status(500).json({ error: "Failed to get active agenda versions" });
    }
  });

  app.post("/api/agenda/versions", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { name } = req.body;
      
      if (!name) {
        return res.status(400).json({ error: "Version name is required" });
      }

      console.log(`🆕 Creating new agenda version: ${name}`);
      const version = await storage.createAgendaVersion({ name, status: 'active' });
      
      // Aggressively clear all version-related cache
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');  
      clearRequestCache('agenda:items:all');
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully created agenda version: ${version.name} (ID: ${version.id})`);
      res.status(201).json(version);
    } catch (error) {
      console.error("Error creating agenda version:", error);
      res.status(500).json({ error: "Failed to create agenda version" });
    }
  });

  app.post("/api/agenda/versions/:id/duplicate", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { name } = req.body;
      
      if (!name) {
        return res.status(400).json({ error: "New version name is required" });
      }

      console.log(`📋 Duplicating agenda version ${id} as: ${name}`);
      const newVersion = await storage.duplicateAgendaVersion(parseInt(id), name);
      
      // Aggressively clear all agenda-related cache
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');
      clearRequestCache('agenda:items:all');
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully duplicated agenda version: ${newVersion.name} (ID: ${newVersion.id})`);
      res.status(201).json(newVersion);
    } catch (error) {
      console.error("Error duplicating agenda version:", error);
      res.status(500).json({ error: "Failed to duplicate agenda version" });
    }
  });

  // REMOVED: System cache control endpoints that were causing UI freeze due to require() errors
  // These endpoints were causing ReferenceError when using require() in ES modules

  // Special route for rename operations only - completely isolated from cache system
  app.put("/api/agenda/versions/:id/rename", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { name } = req.body;
      
      console.log(`🏷️ ISOLATED RENAME: Renaming agenda version ${id} to: "${name}"`);
      
      // Direct database update bypassing all cache mechanisms
      const [updatedVersion] = await db
        .update(agendaVersions)
        .set({ name, updatedAt: new Date() })
        .where(eq(agendaVersions.id, parseInt(id)))
        .returning();
      
      console.log(`✅ ISOLATED RENAME SUCCESS: ${updatedVersion.name} (ID: ${updatedVersion.id})`);
      
      // Return immediately without any cache operations
      res.json(updatedVersion);
    } catch (error) {
      console.error("Error in isolated rename:", error);
      res.status(500).json({ error: "Failed to rename agenda version" });
    }
  });

  // Update agenda versions order (drag-and-drop) - MUST be before generic :id route
  app.put("/api/agenda/versions/reorder", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { orderedIds } = req.body; // Array of version IDs in new order
      
      if (!Array.isArray(orderedIds)) {
        return res.status(400).json({ error: "orderedIds must be an array" });
      }
      
      console.log(`🔄 Reordering agenda versions: ${orderedIds.join(', ')}`);
      
      // Update sort order for each version
      const updatePromises = orderedIds.map((id, index) => {
        console.log(`   Setting version ${id} to sortOrder ${index}`);
        return db.update(agendaVersions)
          .set({ sortOrder: index, updatedAt: new Date() })
          .where(eq(agendaVersions.id, parseInt(id)));
      });
      
      await Promise.all(updatePromises);
      
      // Verify the updates worked
      const updatedVersions = await db.select().from(agendaVersions).orderBy(asc(agendaVersions.sortOrder));
      console.log(`✅ Updated order:`, updatedVersions.map(v => `${v.id}:${v.name}(sort=${v.sortOrder})`));
      
      // Clear all version-related cache
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully reordered agenda versions`);
      res.json({ success: true });
    } catch (error) {
      console.error("Error reordering agenda versions:", error);
      res.status(500).json({ error: "Failed to reorder agenda versions" });
    }
  });

  app.put("/api/agenda/versions/:id", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { name, status } = req.body;
      
      console.log(`🔄 Updating agenda version ${id}: name="${name}", status="${status}"`);
      const version = await storage.updateAgendaVersion(parseInt(id), { name, status });
      
      // Clear cache for non-rename operations
      if (status && !name) {
        clearRequestCache('agenda-versions');
        clearRequestCache('agenda:versions:all');
      }
      
      console.log(`✅ Successfully updated agenda version: ${version.name} (ID: ${version.id})`);
      res.json(version);
    } catch (error) {
      console.error("Error updating agenda version:", error);
      res.status(500).json({ error: "Failed to update agenda version" });
    }
  });

  app.delete("/api/agenda/versions/:id", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      console.log(`🗑️ Deleting agenda version ${id}`);
      await storage.deleteAgendaVersion(parseInt(id));
      
      // Aggressively clear all agenda-related cache
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');  
      clearRequestCache('agenda:items:all');
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully deleted agenda version ${id}`);
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting agenda version:", error);
      res.status(500).json({ error: "Failed to delete agenda version" });
    }
  });

  app.post("/api/agenda/versions/:id/finalize", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      console.log(`🔒 Finalizing agenda version ${id}`);
      const finalizedVersion = await storage.finalizeAgendaVersion(parseInt(id));
      
      // Clear all version-related cache
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully finalized agenda version: ${finalizedVersion.name} (ID: ${finalizedVersion.id})`);
      res.json(finalizedVersion);
    } catch (error) {
      console.error("Error finalizing agenda version:", error);
      res.status(500).json({ error: "Failed to finalize agenda version" });
    }
  });

  app.post("/api/agenda/versions/:id/unfinalize", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      console.log(`🔓 Unfinalizing agenda version ${id}`);
      const version = await storage.updateAgendaVersion(parseInt(id), { status: 'active' });
      
      // Clear all version-related cache
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully unfinalized agenda version: ${version.name} (ID: ${version.id})`);
      res.json(version);
    } catch (error) {
      console.error("Error unfinalizing agenda version:", error);
      res.status(500).json({ error: "Failed to unfinalize agenda version" });
    }
  });

  app.post("/api/agenda/versions/:id/hide", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      console.log(`👁️‍🗨️ Hiding agenda version ${id}`);
      const version = await storage.updateAgendaVersion(parseInt(id), { status: 'hidden' });
      
      // Clear all version-related cache
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully hid agenda version: ${version.name} (ID: ${version.id})`);
      res.json(version);
    } catch (error) {
      console.error("Error hiding agenda version:", error);
      res.status(500).json({ error: "Failed to hide agenda version" });
    }
  });

  app.post("/api/agenda/versions/:id/show", isAuthenticated, requireRole(['super_admin', 'admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      console.log(`👁️ Showing agenda version ${id}`);
      const version = await storage.updateAgendaVersion(parseInt(id), { status: 'active' });
      
      // Clear all version-related cache
      clearRequestCache('agenda-versions');
      clearRequestCache('agenda:versions:all');
      clearRequestCache('versions');
      
      console.log(`✅ Successfully showed agenda version: ${version.name} (ID: ${version.id})`);
      res.json(version);
    } catch (error) {
      console.error("Error showing agenda version:", error);
      res.status(500).json({ error: "Failed to show agenda version" });
    }
  });



  // Public agenda endpoint for summit viewers - no auth required
  app.get("/api/agenda/public", async (req: any, res) => {
    try {
      console.log('🌐 GET /api/agenda/public - public access');
      
      const versionId = req.query.versionId ? parseInt(req.query.versionId) : undefined;
      
      // Get items directly from storage
      const items = await storage.getAgendaItems(versionId);
      
      console.log(`📋 Public: Fetched ${items.length} agenda items${versionId ? ` for version ${versionId}` : ''}`);
      
      res.setHeader('Content-Type', 'application/json');
      res.json(items);
    } catch (error) {
      console.error(`❌ Error fetching public agenda items:`, error);
      res.status(500).json({ error: "Failed to get agenda items" });
    }
  });

  // Working agenda endpoint - now version-aware
  app.get("/api/agenda", async (req: any, res) => {
    try {
      console.log('🔍 GET /api/agenda - fetching from database');
      console.log('Request headers:', req.headers['accept']);
      
      const versionId = req.query.versionId ? parseInt(req.query.versionId) : undefined;
      
      // Get items directly from storage
      const items = await storage.getAgendaItems(versionId);
      
      console.log(`📋 Fetched ${items.length} agenda items from database${versionId ? ` for version ${versionId}` : ''}`);
      if (items.length > 0) {
        console.log('Sample item:', { id: items[0].id, title: items[0].title, dayId: items[0].dayId, versionId: items[0].versionId });
      }
      
      // Ensure proper JSON response
      res.setHeader('Content-Type', 'application/json');
      res.json(items);
    } catch (error) {
      console.error(`❌ Error fetching agenda items:`, error);
      res.status(500).json({ error: "Failed to get agenda items" });
    }
  });

  app.get("/api/agenda/day/:dayId", isAuthenticated, async (req, res) => {
    try {
      const { dayId } = req.params;
      const versionId = req.query.versionId ? parseInt(req.query.versionId as string) : undefined;
      const items = await storage.getAgendaItemsByDay(dayId, versionId);
      res.json(items);
    } catch (error) {
      console.log(`Error getting agenda items for day: ${error}`);
      res.status(500).json({ error: "Failed to get agenda items" });
    }
  });

  app.post("/api/agenda", async (req, res) => {
    try {
      console.log("=== CREATE AGENDA ITEM DEBUG ===");
      console.log("Raw request body:", JSON.stringify(req.body, null, 2));
      console.log("Request headers:", req.headers);
      console.log("Content-Type:", req.get('Content-Type'));
      
      if (!req.body || Object.keys(req.body).length === 0) {
        console.error("Empty request body received");
        return res.status(400).json({ error: "Request body is empty" });
      }

      // Require versionId for new agenda items
      if (!req.body.versionId) {
        console.error("Version ID is required for new agenda items");
        return res.status(400).json({ error: "Version ID is required" });
      }
      
      // Generate all required fields with proper defaults
      const itemId = `agenda-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const dataWithDefaults = {
        itemId,
        versionId: parseInt(req.body.versionId),
        title: req.body.title || 'New Session',
        duration: parseInt(req.body.duration) || 30,
        startTime: req.body.startTime || '09:00',
        endTime: req.body.endTime || '',
        objective: req.body.objective || '',
        description: req.body.description || '',
        facilitator: req.body.facilitator || '',
        dayId: req.body.dayId || 'day-1',
        position: 0,
        resources: [],
        clickupUrl: req.body.clickupUrl || '',
        notesUrl: req.body.notesUrl || '',
        slidesUrl: req.body.slidesUrl || '',
        color: req.body.color || 'blue'
      };
      
      // Skip schema validation temporarily and create directly
      console.log("Creating with data:", JSON.stringify(dataWithDefaults, null, 2));
      
      const item = await storage.createAgendaItem(dataWithDefaults);
      console.log("Created item:", JSON.stringify(item, null, 2));
      
      // CRITICAL: Clear ALL agenda-related cache to ensure new item appears immediately
      console.log("🧹 Clearing server-side cache for new agenda item");
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');
      clearRequestCache('agenda:items:all');
      
      res.status(201).json(item);
    } catch (error) {
      console.error(`Error creating agenda item:`, error);
      if (error instanceof Error) {
        console.error("Error details:", error.message);
        console.error("Error stack:", error.stack);
      }
      res.status(400).json({ error: "Failed to create agenda item", details: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.put("/api/agenda/:id", async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`=== UPDATE AGENDA ITEM ${id} ===`);
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      console.log("User role:", req.user?.claims?.sub);
      
      const validatedData = insertAgendaItemSchema.partial().parse(req.body);
      console.log("Validated data:", JSON.stringify(validatedData, null, 2));
      
      const item = await storage.updateAgendaItem(parseInt(id), validatedData);
      console.log("Updated item:", JSON.stringify(item, null, 2));
      
      // CRITICAL: Clear ALL agenda-related cache to force fresh data on next GET request
      console.log("🧹 Clearing server-side cache for agenda data");
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');
      clearRequestCache('agenda:items:all');
      
      res.json(item);
    } catch (error) {
      console.error(`Error updating agenda item: ${error}`);
      if (error instanceof Error) {
        console.error("Error details:", error.message);
        console.error("Error stack:", error.stack);
      }
      res.status(400).json({ error: "Failed to update agenda item", details: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.delete("/api/agenda/:id", async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`🗑️ DELETE /api/agenda/${id}`);
      
      if (!id || isNaN(parseInt(id))) {
        return res.status(400).json({ error: "Invalid agenda item ID" });
      }
      
      await storage.deleteAgendaItem(parseInt(id));
      
      // Clear cache after deletion
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');
      
      console.log(`✅ Successfully deleted agenda item ${id}`);
      res.status(204).end();
    } catch (error) {
      console.error(`❌ Error deleting agenda item ${req.params.id}:`, error);
      res.status(500).json({ error: "Failed to delete agenda item" });
    }
  });

  app.put("/api/agenda/:id/position", async (req, res) => {
    try {
      const { id } = req.params;
      const { position } = req.body;
      await storage.updateAgendaItemPosition(parseInt(id), position);
      
      // Clear cache after position update
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');
      
      res.status(200).send();
    } catch (error) {
      console.log(`Error updating agenda item position: ${error}`);
      res.status(500).json({ error: "Failed to update position" });
    }
  });

  app.post("/api/agenda/reorder", async (req, res) => {
    try {
      const { updates } = req.body;
      if (!Array.isArray(updates)) {
        return res.status(400).json({ error: 'Updates must be an array' });
      }

      // Update positions for all items
      for (const update of updates) {
        await storage.updateAgendaItemPosition(update.id, update.position);
      }

      res.json({ success: true });
    } catch (error) {
      console.log(`Error reordering agenda items: ${error}`);
      res.status(500).json({ error: "Failed to reorder agenda items" });
    }
  });

  // PATCH endpoint for drag-and-drop time/day updates (Google Calendar-like functionality)
  app.patch("/api/agenda/:id/time", async (req, res) => {
    try {
      const { id } = req.params;
      const { startTime, endTime, dayId, duration } = req.body;
      
      console.log(`⏰ PATCH /api/agenda/${id}/time - Updating time/day`);
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      
      // Validate required fields
      if (!startTime || typeof startTime !== 'string') {
        return res.status(400).json({ error: "startTime is required and must be a string in HH:MM format" });
      }
      
      // Validate time format (HH:MM)
      const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
      if (!timeRegex.test(startTime)) {
        return res.status(400).json({ error: "startTime must be in HH:MM format" });
      }
      if (endTime && !timeRegex.test(endTime)) {
        return res.status(400).json({ error: "endTime must be in HH:MM format" });
      }
      
      // Validate dayId if provided
      const validDayIds = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
      if (dayId && !validDayIds.includes(dayId)) {
        return res.status(400).json({ error: "Invalid dayId. Must be one of: " + validDayIds.join(', ') });
      }
      
      // Build update object
      const updateData: any = { startTime };
      if (endTime) updateData.endTime = endTime;
      if (dayId) updateData.dayId = dayId;
      if (duration && typeof duration === 'number' && duration > 0) updateData.duration = duration;
      
      const item = await storage.updateAgendaItem(parseInt(id), updateData);
      console.log("✅ Updated item time:", JSON.stringify(item, null, 2));
      
      // Clear all agenda-related cache
      clearRequestCache('agenda-items');
      clearRequestCache('agenda:all');
      clearRequestCache('agenda:items:all');
      
      res.json(item);
    } catch (error) {
      console.error(`❌ Error updating agenda item time: ${error}`);
      res.status(500).json({ error: "Failed to update agenda item time" });
    }
  });

  // Draft agenda API routes (for contributors)
  app.get("/api/draft-agenda", isAuthenticated, requireRole(['contributor', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const userId = req.currentUser.id;
      const draftItems = await storage.getDraftAgendaItems(userId);
      res.json(draftItems);
    } catch (error) {
      console.log(`Error getting draft agenda items: ${error}`);
      res.status(500).json({ error: "Failed to get draft agenda items" });
    }
  });

  app.post("/api/draft-agenda", isAuthenticated, requireRole(['contributor', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const userId = req.currentUser.id;
      const itemData = { ...req.body, draftId: userId };
      const item = await storage.createDraftAgendaItem(itemData);
      res.status(201).json(item);
    } catch (error) {
      console.log(`Error creating draft agenda item: ${error}`);
      res.status(400).json({ error: "Failed to create draft agenda item" });
    }
  });

  app.put("/api/draft-agenda/:id", isAuthenticated, requireRole(['contributor', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const item = await storage.updateDraftAgendaItem(parseInt(id), req.body);
      res.json(item);
    } catch (error) {
      console.log(`Error updating draft agenda item: ${error}`);
      res.status(400).json({ error: "Failed to update draft agenda item" });
    }
  });

  app.delete("/api/draft-agenda/:id", isAuthenticated, requireRole(['contributor', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDraftAgendaItem(parseInt(id));
      res.status(204).send();
    } catch (error) {
      console.log(`Error deleting draft agenda item: ${error}`);
      res.status(500).json({ error: "Failed to delete draft agenda item" });
    }
  });

  app.post("/api/draft-agenda/copy-live", isAuthenticated, requireRole(['contributor', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const userId = req.currentUser.id;
      await storage.copyLiveAgendaToDraft(userId);
      res.status(204).send();
    } catch (error) {
      console.log(`Error copying live agenda to draft: ${error}`);
      res.status(500).json({ error: "Failed to copy live agenda to draft" });
    }
  });

  app.post("/api/draft-agenda/submit", isAuthenticated, requireRole(['contributor', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const userId = req.currentUser.id;
      const { description } = req.body;
      const proposal = await storage.submitDraftAsProposal(userId, description);
      res.status(201).json(proposal);
    } catch (error) {
      console.log(`Error submitting draft as proposal: ${error}`);
      res.status(500).json({ error: "Failed to submit draft as proposal" });
    }
  });

  app.post("/api/draft-agenda/clear", isAuthenticated, requireRole(['contributor', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const userId = req.currentUser.id;
      await storage.clearDraftAgenda(userId);
      res.status(204).send();
    } catch (error) {
      console.log(`Error clearing draft agenda: ${error}`);
      res.status(500).json({ error: "Failed to clear draft agenda" });
    }
  });

  // Speaker API routes
  app.get("/api/speakers", async (req: any, res) => {
    try {
      const includeHidden = req.query.includeHidden === 'true';
      const { page = 1, limit = 50 } = paginationHelper(req);
      
      console.log(`🔍 GET /api/speakers - includeHidden=${includeHidden}, page=${page}, limit=${limit}`);
      
      // BYPASS CACHE FOR NOW TO DEBUG - get fresh data directly
      console.log('⚠️  BYPASSING CACHE - getting fresh speakers from database');
      const speakers = await storage.getSpeakers(includeHidden);
      console.log(`📋 Fresh speakers from DB: ${speakers.length} total`);
      if (speakers.length > 0) {
        const amySpeaker = speakers.find(s => s.speakerId === 'tez');
        if (amySpeaker) {
          console.log(`🎯 Amy Tez current status in DB: ${amySpeaker.status}`);
        }
      }
      
      // For backward compatibility, return simple array format
      const startIndex = (page - 1) * limit;
      const paginatedSpeakers = speakers.slice(startIndex, startIndex + limit);
      
      // Check if pagination is requested, otherwise return all speakers
      if (req.query.page || req.query.limit) {
        res.json({
          data: paginatedSpeakers,
          meta: {
            total: speakers.length,
            page,
            limit,
            hasMore: startIndex + limit < speakers.length
          }
        });
      } else {
        // Return all speakers for backward compatibility
        console.log('📤 Returning all speakers to frontend');
        res.json(speakers);
      }
    } catch (error) {
      console.log(`Error getting speakers: ${error}`);
      res.status(500).json({ error: "Failed to get speakers" });
    }
  });

  app.get("/api/speakers/:id", async (req, res) => {
    try {
      const { id } = req.params;
      // Check if id is numeric (speaker ID) or string (speakerId)
      const isNumeric = /^\d+$/.test(id);
      let speaker;
      
      if (isNumeric) {
        speaker = await storage.getSpeaker(parseInt(id));
      } else {
        // Find speaker by speakerId string
        const speakers = await storage.getSpeakers();
        speaker = speakers.find(s => s.speakerId === id);
      }
      
      if (!speaker) {
        return res.status(404).json({ error: "Speaker not found" });
      }
      res.json(speaker);
    } catch (error) {
      console.log(`Error getting speaker: ${error}`);
      res.status(500).json({ error: "Failed to get speaker" });
    }
  });

  app.post("/api/speakers", isAuthenticated, requireRole(['super_admin', 'admin', 'approver', 'contributor']), async (req: any, res) => {
    try {
      const validatedData = insertSpeakerSchema.parse({
        ...req.body,
        proposedBy: req.user.claims.sub
      });
      const speaker = await storage.createSpeaker(validatedData);
      
      // Clear cache after creation
      clearRequestCache('speakers:true');
      clearRequestCache('speakers:false');
      clearRequestCache('speakers:visible');
      clearRequestCache('speakers:all');
      
      res.status(201).json(speaker);
    } catch (error) {
      console.log(`Error creating speaker: ${error}`);
      res.status(400).json({ error: "Failed to create speaker" });
    }
  });

  app.put("/api/speakers/:id", isAuthenticated, requireRole(['super_admin', 'admin', 'approver']), async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`🔧 Updating speaker ${id} with data:`, JSON.stringify(req.body, null, 2));
      
      const validatedData = insertSpeakerSchema.partial().parse(req.body);
      const speaker = await storage.updateSpeaker(parseInt(id), validatedData);
      
      console.log(`✅ Speaker ${id} updated successfully:`, JSON.stringify(speaker, null, 2));
      console.log(`🔍 Database now shows speaker status as: ${speaker.status}`);
      
      // CRITICAL: Clear ALL speaker-related cache to ensure updated data appears immediately
      console.log("🧹 Clearing server-side cache for speaker data");
      clearRequestCache('speakers:true'); // Clear includeHidden=true cache
      clearRequestCache('speakers:false'); // Clear includeHidden=false cache  
      clearRequestCache('speakers:visible'); // Clear legacy cache keys
      clearRequestCache('speakers:all'); // Clear all speakers cache
      
      // Also clear any paginated cache keys
      for (let page = 1; page <= 10; page++) {
        for (let limit of [25, 50, 100, 200]) {
          clearRequestCache(`speakers:true:${page}:${limit}`);
          clearRequestCache(`speakers:false:${page}:${limit}`);
        }
      }
      
      res.json(speaker);
    } catch (error) {
      console.log(`Error updating speaker: ${error}`);
      res.status(400).json({ error: "Failed to update speaker" });
    }
  });

  app.delete("/api/speakers/:id", isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteSpeaker(parseInt(id));
      
      // Clear cache after deletion
      clearRequestCache('speakers:true');
      clearRequestCache('speakers:false');
      clearRequestCache('speakers:visible');
      clearRequestCache('speakers:all');
      
      res.status(204).end();
    } catch (error) {
      console.log(`Error deleting speaker: ${error}`);
      res.status(500).json({ error: "Failed to delete speaker" });
    }
  });

  app.patch("/api/speakers/:id/hide", isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const { id } = req.params;
      const speaker = await storage.getSpeaker(parseInt(id));
      if (!speaker) {
        return res.status(404).json({ error: "Speaker not found" });
      }
      
      // Toggle visibility: if currently visible (false or null), make hidden (true)
      // if currently hidden (true), make visible (false)
      const currentlyHidden = speaker.hidden === true;
      const newHiddenState = !currentlyHidden;
      await storage.updateSpeakerVisibility(parseInt(id), newHiddenState);
      
      // Clear cache after visibility change
      clearRequestCache('speakers:true');
      clearRequestCache('speakers:false');
      clearRequestCache('speakers:visible');
      clearRequestCache('speakers:all');
      
      res.json({ success: true, hidden: newHiddenState });
    } catch (error) {
      console.log(`Error toggling speaker visibility: ${error}`);
      res.status(500).json({ error: "Failed to toggle speaker visibility" });
    }
  });

  // Speaker comments routes - NO CACHING FOR REAL-TIME UPDATES
  app.get("/api/speakers/:id/comments", isAuthenticated, requireRole(['super_admin', 'admin', 'approver', 'contributor']), async (req, res) => {
    try {
      const speakerId = parseInt(req.params.id);
      
      // Force fresh data - bypass all caching mechanisms
      const comments = await storage.getSpeakerComments(speakerId);
      console.log(`🔍 Fetched ${comments.length} comments for speaker ${speakerId} directly from database`);
      
      // Disable all caching for this response
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      res.json(comments);
    } catch (error) {
      console.error("Error fetching speaker comments:", error);
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post("/api/speakers/:id/comments", isAuthenticated, requireRole(['super_admin', 'admin', 'approver', 'contributor']), async (req: any, res) => {
    try {
      const speakerId = parseInt(req.params.id);
      const { insertSpeakerCommentSchema } = await import("@shared/schema");
      
      const commentData = {
        speakerId,
        userId: req.user.claims.sub,
        userEmail: req.user.claims.email,
        comment: req.body.comment,
        parentId: req.body.parentId || null
      };
      
      const validatedData = insertSpeakerCommentSchema.parse(commentData);
      const comment = await storage.createSpeakerComment(validatedData);
      
      // Clear ALL caching mechanisms to ensure immediate updates
      clearRequestCache(`speaker_comments:${speakerId}`);
      clearRequestCache('recent_comments');
      clearRequestCache('unread_comments');
      
      // Clear smart query cache that might be caching comment responses
      const smartCacheKey = `smart-query:/api/speakers/${speakerId}/comments:{}:${req.user.claims.sub}`;
      appCache.delete(smartCacheKey);
      
      console.log(`🧹 Cleared cache for speaker ${speakerId} comments`);
      
      // Create notification for speaker comment (appears in proposals section)
      await storage.createNotification({
        userId: req.user.claims.sub,
        type: "speaker_comment",
        title: "Speaker Comment Added",
        message: `New comment added to speaker discussion`,
        relatedId: speakerId.toString(),
        isRead: false
      });
      
      res.status(201).json(comment);
    } catch (error) {
      console.error("Error creating speaker comment:", error);
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  app.put("/api/speakers/:speakerId/comments/:commentId", isAuthenticated, async (req: any, res) => {
    try {
      const commentId = parseInt(req.params.commentId);
      const { insertSpeakerCommentSchema } = await import("@shared/schema");
      
      const validatedData = insertSpeakerCommentSchema.partial().parse(req.body);
      const comment = await storage.updateSpeakerComment(commentId, validatedData);
      res.json(comment);
    } catch (error) {
      console.error("Error updating speaker comment:", error);
      res.status(500).json({ message: "Failed to update comment" });
    }
  });

  app.delete("/api/speakers/:speakerId/comments/:commentId", isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const commentId = parseInt(req.params.commentId);
      await storage.deleteSpeakerComment(commentId);
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting speaker comment:", error);
      res.status(500).json({ message: "Failed to delete comment" });
    }
  });

  // Delete speaker comment (Admin only)
  app.delete("/api/speakers/comments/:commentId", isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const commentId = parseInt(req.params.commentId);
      await storage.deleteSpeakerComment(commentId);
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting comment:", error);
      res.status(500).json({ message: "Failed to delete comment" });
    }
  });

  // Edit speaker comment (Own comments only)
  app.patch("/api/speakers/comments/:commentId", isAuthenticated, async (req: any, res) => {
    try {
      const commentId = parseInt(req.params.commentId);
      const { comment } = req.body;
      const userId = req.user.claims.sub;

      if (!comment || !comment.trim()) {
        return res.status(400).json({ message: 'Comment content is required' });
      }

      // Get the existing comment to check ownership
      const existingComment = await storage.getSpeakerCommentById(commentId);
      
      if (!existingComment) {
        return res.status(404).json({ message: 'Comment not found' });
      }

      if (existingComment.userId !== userId) {
        return res.status(403).json({ message: 'You can only edit your own comments' });
      }

      const updatedComment = await storage.updateSpeakerComment(commentId, { comment: comment.trim() });
      
      res.json(updatedComment);
    } catch (error) {
      console.error('Error updating speaker comment:', error);
      res.status(500).json({ message: 'Failed to update comment' });
    }
  });

  // Get recent comments for notifications
  app.get("/api/recent-comments", isAuthenticated, requireRole(['super_admin', 'admin', 'approver']), async (req: any, res) => {
    try {
      const { limit = 25 } = paginationHelper(req); // Limit recent comments
      
      const recentComments = await deduplicateRequests(
        `recent-comments:${limit}`,
        createLazyLoader(
          async () => {
            const comments = await storage.getRecentComments();
            return comments.slice(0, limit); // Only return recent ones
          },
          'comments:recent',
          getOptimalCacheTTL('comments')
        )
      );
      
      res.json(recentComments);
    } catch (error) {
      console.error("Error fetching recent comments:", error);
      res.status(500).json({ message: "Failed to fetch recent comments" });
    }
  });

  // Get unread comments for current user
  app.get("/api/unread-comments", isAuthenticated, requireRole(['super_admin', 'admin', 'approver']), async (req, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const unreadComments = await storage.getUnreadComments(userId);
      res.json(unreadComments);
    } catch (error) {
      console.error("Error fetching unread comments:", error);
      res.status(500).json({ message: "Failed to fetch unread comments" });
    }
  });

  // Get read comments for current user
  app.get("/api/read-comments", isAuthenticated, requireRole(['super_admin', 'admin', 'approver']), async (req, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const readComments = await storage.getReadComments(userId);
      res.json(readComments);
    } catch (error) {
      console.error("Error fetching read comments:", error);
      res.status(500).json({ message: "Failed to fetch read comments" });
    }
  });

  // Mark comment as read
  app.post("/api/comments/:commentId/mark-read", isAuthenticated, requireRole(['super_admin', 'admin', 'approver']), async (req, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const commentId = parseInt(req.params.commentId);
      await storage.markCommentAsRead(userId, commentId);
      res.status(204).end();
    } catch (error) {
      console.error("Error marking comment as read:", error);
      res.status(500).json({ message: "Failed to mark comment as read" });
    }
  });

  // Find agenda sessions by speaker name
  app.get("/api/sessions/by-speaker/:speakerName", isAuthenticated, async (req, res) => {
    try {
      const { speakerName } = req.params;
      const sessions = await storage.findSessionsBySpeakerName(speakerName);
      res.json(sessions);
    } catch (error) {
      console.error("Error finding sessions by speaker:", error);
      res.status(500).json({ message: "Failed to find sessions" });
    }
  });

  // Session Color API routes (Admin/Super Admin only)
  app.get("/api/session-colors", isAuthenticated, async (req, res) => {
    try {
      const colors = await storage.getSessionColors();
      res.json(colors);
    } catch (error) {
      console.log(`Error getting session colors: ${error}`);
      res.status(500).json({ error: "Failed to get session colors" });
    }
  });

  app.get("/api/session-colors/active", isAuthenticated, async (req, res) => {
    try {
      const colors = await storage.getActiveSessionColors();
      res.json(colors);
    } catch (error) {
      console.log(`Error getting active session colors: ${error}`);
      res.status(500).json({ error: "Failed to get active session colors" });
    }
  });

  app.get("/api/session-colors/:id", isAuthenticated, requireRole(['admin', 'super_admin']), async (req, res) => {
    try {
      const { id } = req.params;
      const color = await storage.getSessionColor(id);
      if (!color) {
        return res.status(404).json({ error: "Session color not found" });
      }
      res.json(color);
    } catch (error) {
      console.log(`Error getting session color: ${error}`);
      res.status(500).json({ error: "Failed to get session color" });
    }
  });

  app.post("/api/session-colors", isAuthenticated, requireRole(['admin', 'super_admin']), async (req, res) => {
    try {
      const validatedData = insertSessionColorSchema.parse(req.body);
      const color = await storage.createSessionColor(validatedData);
      
      // Clear cache for session colors to ensure immediate updates
      clearRequestCache('session-colors');
      
      res.status(201).json(color);
    } catch (error) {
      console.log(`Error creating session color: ${error}`);
      res.status(400).json({ error: "Failed to create session color" });
    }
  });

  app.put("/api/session-colors/:id", isAuthenticated, requireRole(['admin', 'super_admin']), async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertSessionColorSchema.partial().parse(req.body);
      const color = await storage.updateSessionColor(id, validatedData);
      
      // Clear cache for session colors to ensure immediate updates
      clearRequestCache('session-colors');
      
      res.json(color);
    } catch (error) {
      console.log(`Error updating session color: ${error}`);
      res.status(400).json({ error: "Failed to update session color" });
    }
  });

  app.delete("/api/session-colors/:id", isAuthenticated, requireRole(['admin', 'super_admin']), async (req, res) => {
    try {
      const { id } = req.params;
      // Check if there are other colors available
      const allColors = await storage.getSessionColors();
      if (allColors.length <= 1) {
        return res.status(400).json({ error: "Cannot delete the last session color" });
      }
      
      await storage.deleteSessionColor(id);
      
      // Clear cache for session colors to ensure immediate updates
      clearRequestCache('session-colors');
      
      res.status(204).send();
    } catch (error) {
      console.log(`Error deleting session color: ${error}`);
      res.status(500).json({ error: "Failed to delete session color" });
    }
  });

  // Proposal API routes
  app.get('/api/proposals', isAuthenticated, requireRole(['approver', 'admin', 'super_admin']), async (req, res) => {
    try {
      const proposals = await storage.getProposals();
      res.json(proposals);
    } catch (error) {
      console.error("Error fetching proposals:", error);
      res.status(500).json({ error: "Failed to fetch proposals" });
    }
  });

  app.get('/api/proposals/pending', isAuthenticated, requireRole(['approver', 'admin', 'super_admin']), async (req, res) => {
    try {
      const proposals = await storage.getProposalsByStatus('pending');
      res.json(proposals);
    } catch (error) {
      console.error("Error fetching pending proposals:", error);
      res.status(500).json({ error: "Failed to fetch pending proposals" });
    }
  });

  app.post('/api/proposals', isAuthenticated, requireRole(['contributor', 'approver', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const { type, notes, ...proposalData } = req.body;
      
      if (type === 'note-based' && notes) {
        // Handle note-based proposals
        const description = `Note-based proposal with feedback at multiple levels:
${notes.overall ? `\nOverall Agenda: ${notes.overall}` : ''}
${Object.keys(notes.days).length > 0 ? '\nDay-level feedback:' : ''}
${Object.entries(notes.days).map(([dayId, note]: [string, any]) => `- ${dayId}: ${note}`).join('\n')}
${Object.keys(notes.sessions).length > 0 ? '\nSession-level feedback:' : ''}
${Object.entries(notes.sessions).map(([sessionId, note]: [string, any]) => `- Session ${sessionId}: ${note}`).join('\n')}`;

        const proposal = await storage.createProposal({
          proposalType: 'note-based',
          proposedChanges: null,
          comment: description,
          status: 'pending',
          proposedBy: req.user.claims.sub,
        });
        
        // Create notifications for approvers
        const approvers = await storage.getAllUsers();
        const approverUsers = approvers.filter(user => ['approver', 'admin', 'super_admin'].includes(user.role));
        
        for (const approver of approverUsers) {
          await storage.createNotification({
            userId: approver.id,
            type: 'proposal_submitted',
            title: 'New Note-Based Proposal Submitted',
            message: `A new strategic feedback proposal has been submitted`,
            relatedId: proposal.id,
          });
        }
        
        res.status(201).json(proposal);
      } else {
        // Handle regular proposals
        const validatedData = insertProposalSchema.parse({
          ...proposalData,
          proposedBy: req.user.claims.sub
        });
        const proposal = await storage.createProposal(validatedData);
        
        // Create notifications for approvers
        const approvers = await storage.getAllUsers();
        const approverUsers = approvers.filter(user => ['approver', 'admin', 'super_admin'].includes(user.role));
        
        for (const approver of approverUsers) {
          await storage.createNotification({
            userId: approver.id,
            type: 'proposal_submitted',
            title: 'New Proposal Submitted',
            message: `A new proposal has been submitted for agenda item`,
            relatedId: proposal.id,
          });
        }
        
        res.status(201).json(proposal);
      }
    } catch (error) {
      console.error("Error creating proposal:", error);
      res.status(400).json({ error: "Failed to create proposal" });
    }
  });

  app.put('/api/proposals/:id/approve', isAuthenticated, requireRole(['approver', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { reviewComment } = req.body;
      const proposal = await storage.approveProposal(parseInt(id), req.user.claims.sub, reviewComment);
      
      // Apply the approved changes to the agenda item
      if (proposal.proposalType === 'edit') {
        await storage.updateAgendaItem(proposal.agendaItemId, proposal.proposedChanges as any);
      }
      
      // Notify the creator
      await storage.createNotification({
        userId: proposal.proposedBy,
        type: 'proposal_approved',
        title: 'Proposal Approved',
        message: `Your proposal has been approved`,
        relatedId: proposal.id,
      });
      
      res.json(proposal);
    } catch (error) {
      console.error("Error approving proposal:", error);
      res.status(500).json({ error: "Failed to approve proposal" });
    }
  });

  app.put('/api/proposals/:id/reject', isAuthenticated, requireRole(['approver', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { reviewComment } = req.body;
      const proposal = await storage.rejectProposal(parseInt(id), req.user.claims.sub, reviewComment);
      
      // Notify the creator
      await storage.createNotification({
        userId: proposal.proposedBy,
        type: 'proposal_rejected',
        title: 'Proposal Rejected',
        message: `Your proposal has been rejected`,
        relatedId: proposal.id,
      });
      
      res.json(proposal);
    } catch (error) {
      console.error("Error rejecting proposal:", error);
      res.status(500).json({ error: "Failed to reject proposal" });
    }
  });

  // Comment API routes
  app.get('/api/agenda/:agendaItemId/comments', isAuthenticated, async (req, res) => {
    try {
      const { agendaItemId } = req.params;
      const comments = await storage.getCommentsByAgendaItem(parseInt(agendaItemId));
      res.json(comments);
    } catch (error) {
      console.error("Error fetching comments:", error);
      res.status(500).json({ error: "Failed to fetch comments" });
    }
  });

  app.post('/api/agenda/:agendaItemId/comments', isAuthenticated, requireRole(['contributor', 'approver', 'admin', 'super_admin']), async (req: any, res) => {
    try {
      const { agendaItemId } = req.params;
      const validatedData = insertCommentSchema.parse({
        ...req.body,
        agendaItemId: parseInt(agendaItemId),
        userId: req.user.claims.sub
      });
      const comment = await storage.createComment(validatedData);
      res.status(201).json(comment);
    } catch (error) {
      console.error("Error creating comment:", error);
      res.status(400).json({ error: "Failed to create comment" });
    }
  });

  // ============ SESSION RATINGS API ============
  // POST /api/ratings - Rating submission (supports both anonymous and authenticated)
  app.post('/api/ratings', async (req: any, res) => {
    try {
      const { sessionId, rating, feedback } = req.body;
      
      // Get user info if authenticated
      let userId = null;
      let userEmail = null;
      if (req.isAuthenticated && req.isAuthenticated() && req.user?.claims?.sub) {
        userId = req.user.claims.sub;
        const user = await storage.getUser(userId);
        userEmail = user?.email || null;
      }
      
      // Validate rating is between 1-5
      const validatedData = insertSessionRatingSchema.parse({
        sessionId: parseInt(sessionId),
        rating: rating,
        feedback: feedback || null,
        userId: userId,
        userEmail: userEmail
      });

      // Insert new rating
      const newRating = await db.insert(sessionRatings).values(validatedData).returning();
      res.status(201).json({ success: true, rating: newRating[0] });
    } catch (error) {
      console.error("Error submitting rating:", error);
      res.status(400).json({ error: "Failed to submit rating. Rating must be between 1 and 5." });
    }
  });

  // GET /api/admin/ratings - Admin-only aggregated ratings dashboard
  app.get('/api/admin/ratings', isAuthenticated, requireRole(['admin', 'super_admin']), async (req, res) => {
    try {
      // Aggregate ratings by session with SQL for performance
      const aggregatedRatings = await db.execute(sql`
        SELECT 
          ai.id as session_id,
          ai.title as session_name,
          ai.day_id,
          av.name as version_name,
          COUNT(sr.id) as total_votes,
          COALESCE(ROUND(AVG(sr.rating)::numeric, 2), 0) as average_score
        FROM agenda_items ai
        LEFT JOIN session_ratings sr ON ai.id = sr.session_id
        LEFT JOIN agenda_versions av ON ai.version_id = av.id
        GROUP BY ai.id, ai.title, ai.day_id, av.name
        HAVING COUNT(sr.id) > 0
        ORDER BY average_score DESC, total_votes DESC
      `);
      
      res.json(aggregatedRatings.rows);
    } catch (error) {
      console.error("Error fetching aggregated ratings:", error);
      res.status(500).json({ error: "Failed to fetch ratings data" });
    }
  });

  // GET /api/admin/ratings/details - Admin-only individual ratings list
  app.get('/api/admin/ratings/details', isAuthenticated, requireRole(['admin', 'super_admin']), async (req, res) => {
    try {
      const detailedRatings = await db.execute(sql`
        SELECT 
          sr.id,
          sr.rating,
          sr.feedback,
          sr.user_email,
          sr.created_at,
          ai.title as session_name,
          ai.day_id,
          av.name as version_name
        FROM session_ratings sr
        LEFT JOIN agenda_items ai ON sr.session_id = ai.id
        LEFT JOIN agenda_versions av ON ai.version_id = av.id
        ORDER BY sr.created_at DESC
        LIMIT 100
      `);
      
      res.json(detailedRatings.rows);
    } catch (error) {
      console.error("Error fetching detailed ratings:", error);
      res.status(500).json({ error: "Failed to fetch ratings details" });
    }
  });

  // Legacy endpoints for backward compatibility
  app.get('/api/sessions/:sessionId/ratings', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const ratings = await db.select().from(sessionRatings).where(eq(sessionRatings.sessionId, parseInt(sessionId)));
      
      // Calculate aggregate for this session
      const totalVotes = ratings.length;
      const averageScore = totalVotes > 0 
        ? Math.round((ratings.reduce((sum, r) => sum + r.rating, 0) / totalVotes) * 100) / 100
        : 0;
      
      res.json({ ratings, totalVotes, averageScore });
    } catch (error) {
      console.error("Error fetching session ratings:", error);
      res.status(500).json({ error: "Failed to fetch ratings" });
    }
  });

  // Suggestions API routes (Contributors only)
  app.post("/api/suggestions", isAuthenticated, requireRole(['contributor']), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const userRole = user?.role || 'viewer';
      
      if (!canMakeSuggestions(userRole)) {
        return res.status(403).json({ message: "Access denied: Only contributors can submit suggestions" });
      }
      
      // Get version name for tracking purposes
      let versionName = null;
      if (req.body.sessionId) {
        // For session-specific suggestions, get the version from the agenda item
        const agendaItem = await storage.getAgendaItem(req.body.sessionId);
        if (agendaItem) {
          const version = await storage.getAgendaVersion(agendaItem.versionId);
          versionName = version?.name || null;
        }
      } else {
        // For overall suggestions, get the current active version
        // You can modify this logic based on your current version selection strategy
        const activeVersions = await storage.getActiveAgendaVersions();
        if (activeVersions.length > 0) {
          versionName = activeVersions[0].name; // Use first active version
        }
      }
      
      const suggestionData = {
        ...req.body,
        userId: userId,
        userEmail: user?.email || '',
        versionName: versionName,
      };
      
      const suggestion = await storage.createSuggestion(suggestionData);
      res.json(suggestion);
    } catch (error) {
      console.error("Error creating suggestion:", error);
      res.status(500).json({ message: "Failed to create suggestion" });
    }
  });

  app.get("/api/suggestions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const userRole = user?.role || 'viewer';
      
      if (!canApproveProposals(userRole)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const suggestions = await storage.getSuggestions();
      res.json(suggestions);
    } catch (error) {
      console.error("Error fetching suggestions:", error);
      res.status(500).json({ message: "Failed to fetch suggestions" });
    }
  });

  app.put("/api/suggestions/:id/status", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const userRole = user?.role || 'viewer';
      
      if (!canApproveProposals(userRole)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const { id } = req.params;
      const { status, reviewComment } = req.body;
      const reviewedBy = req.user.claims.sub;
      
      const suggestion = await storage.updateSuggestionStatus(
        parseInt(id), 
        status, 
        reviewedBy, 
        reviewComment
      );
      res.json(suggestion);
    } catch (error) {
      console.error("Error updating suggestion status:", error);
      res.status(500).json({ message: "Failed to update suggestion status" });
    }
  });

  // Status filter configuration routes
  app.get("/api/status-filter-config/:role", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const userRole = user?.role || 'viewer';
      const { role } = req.params;
      
      // Allow users to get config for their own role, or admins to get any role
      if (role !== userRole && !['admin', 'super_admin'].includes(userRole)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const config = await storage.getStatusFilterConfig(role);
      res.json(config || { role, hiddenStatuses: [], defaultStatus: 'all' });
    } catch (error) {
      console.error("Error getting status filter config:", error);
      res.status(500).json({ message: "Failed to get status filter config" });
    }
  });

  app.post("/api/status-filter-config", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const userRole = user?.role || 'viewer';
      
      if (!['admin', 'super_admin'].includes(userRole)) {
        return res.status(403).json({ message: "Access denied: Admin access required" });
      }
      
      const config = await storage.upsertStatusFilterConfig(req.body);
      res.json(config);
    } catch (error) {
      console.error("Error saving status filter config:", error);
      res.status(500).json({ message: "Failed to save status filter config" });
    }
  });

  app.delete("/api/status-filter-config/:role", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const userRole = user?.role || 'viewer';
      
      if (!['admin', 'super_admin'].includes(userRole)) {
        return res.status(403).json({ message: "Access denied: Admin access required" });
      }
      
      const { role } = req.params;
      await storage.deleteStatusFilterConfig(role);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting status filter config:", error);
      res.status(500).json({ message: "Failed to delete status filter config" });
    }
  });

  // Notification API routes
  app.get('/api/notifications', isAuthenticated, async (req: any, res) => {
    try {
      const notifications = await storage.getNotificationsByUser(req.user.claims.sub);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  app.put('/api/notifications/:id/read', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.markNotificationAsRead(parseInt(id));
      res.status(200).send();
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  });

  app.put('/api/notifications/read-all', isAuthenticated, async (req: any, res) => {
    try {
      await storage.markAllNotificationsAsRead(req.user.claims.sub);
      res.status(200).send();
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
  });

  // Summit Button API routes
  app.get('/api/summit-buttons', async (req, res) => {
    try {
      const buttons = await storage.getSummitButtons();
      res.json(buttons);
    } catch (error) {
      console.error("Error fetching summit buttons:", error);
      res.status(500).json({ message: "Failed to fetch summit buttons" });
    }
  });

  app.get('/api/summit-buttons/:id', isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const { id } = req.params;
      const button = await storage.getSummitButton(parseInt(id));
      if (!button) {
        return res.status(404).json({ message: "Button not found" });
      }
      res.json(button);
    } catch (error) {
      console.error("Error fetching summit button:", error);
      res.status(500).json({ message: "Failed to fetch summit button" });
    }
  });

  app.post('/api/summit-buttons', isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const validatedData = insertSummitButtonSchema.parse(req.body);
      const button = await storage.createSummitButton(validatedData);
      res.status(201).json(button);
    } catch (error) {
      console.error("Error creating summit button:", error);
      res.status(500).json({ message: "Failed to create summit button" });
    }
  });

  app.put('/api/summit-buttons/:id', isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertSummitButtonSchema.partial().parse(req.body);
      const button = await storage.updateSummitButton(parseInt(id), validatedData);
      res.json(button);
    } catch (error) {
      console.error("Error updating summit button:", error);
      res.status(500).json({ message: "Failed to update summit button" });
    }
  });

  app.delete('/api/summit-buttons/:id', isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteSummitButton(parseInt(id));
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting summit button:", error);
      res.status(500).json({ message: "Failed to delete summit button" });
    }
  });

  app.put('/api/summit-buttons/:id/position', isAuthenticated, requireRole(['super_admin', 'admin']), async (req, res) => {
    try {
      const { id } = req.params;
      const { position } = req.body;
      await storage.updateSummitButtonPosition(parseInt(id), position);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error("Error updating summit button position:", error);
      res.status(500).json({ message: "Failed to update summit button position" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
