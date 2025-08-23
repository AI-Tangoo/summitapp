import {
  users,
  agendaItems,
  agendaVersions,
  draftAgendaItems,
  speakers,
  speakerComments,
  proposals,
  comments,
  notifications,
  invites,
  sessionColors,
  suggestions,
  statusFilterConfig,
  notificationReadStatus,
  summitButtons,
  publicViewConfigs,
  type User,
  type UpsertUser,
  type AgendaItem,
  type InsertAgendaItem,
  type AgendaVersion,
  type InsertAgendaVersion,
  type DraftAgendaItem,
  type InsertDraftAgendaItem,
  type Speaker,
  type InsertSpeaker,
  type SpeakerComment,
  type InsertSpeakerComment,
  type Proposal,
  type InsertProposal,
  type Comment,
  type InsertComment,
  type Notification,
  type InsertNotification,
  type Invite,
  type InsertInvite,
  type SessionColor,
  type InsertSessionColor,
  type Suggestion,
  type InsertSuggestion,
  type StatusFilterConfig,
  type InsertStatusFilterConfig,
  type SummitButton,
  type InsertSummitButton,
  type PublicViewConfig,
  type InsertPublicViewConfig,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, gt, asc, isNull, sql, ne, inArray, max } from "drizzle-orm";
import { appCache } from "./cache";
import { getDynamicLimits, requestQueue, RequestPriority } from "./middleware/autoscale-optimization";
import { batchSimilarQueries } from "./middleware/database-optimization";

export interface IStorage {
  // User management for Replit Auth
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUserRole(id: string, role: string): Promise<User>;
  updateUserStatus(id: string, status: string): Promise<User>;
  deleteUser(id: string): Promise<void>;
  inviteUser(email: string, role: string, invitedBy: string): Promise<User>;
  getUserByEmail(email: string): Promise<User | undefined>;
  updateExistingUserWithReplitId(currentId: string, newReplitId: string, firstName?: string, lastName?: string, profileImageUrl?: string): Promise<User>;
  createInviteLink(role: string, createdBy: string): Promise<string>;
  validateInviteLink(token: string): Promise<{ role: string; createdBy: string } | null>;
  markInviteAsUsed(token: string, userId: string): Promise<void>;
  createUserDirectly(email: string, role: string, createdBy: string): Promise<User>;
  
  // Agenda version management
  getAgendaVersions(): Promise<AgendaVersion[]>;
  getActiveAgendaVersions(): Promise<AgendaVersion[]>;
  getAgendaVersion(id: number): Promise<AgendaVersion | undefined>;
  createAgendaVersion(version: InsertAgendaVersion): Promise<AgendaVersion>;
  updateAgendaVersion(id: number, version: Partial<InsertAgendaVersion>): Promise<AgendaVersion>;
  deleteAgendaVersion(id: number): Promise<void>;
  getAgendaVersionsForRole(userRole: string): Promise<AgendaVersion[]>;
  duplicateAgendaVersion(sourceVersionId: number, newVersionName: string): Promise<AgendaVersion>;
  finalizeAgendaVersion(versionId: number): Promise<AgendaVersion>;
  checkImplicitFinalization(): Promise<void>;
  
  // Agenda management (now version-aware)
  getAgendaItems(versionId?: number): Promise<AgendaItem[]>;
  getAgendaItem(id: number): Promise<AgendaItem | undefined>;
  getAgendaItemsByDay(dayId: string, versionId?: number): Promise<AgendaItem[]>;
  getAgendaItemsByVersion(versionId: number): Promise<AgendaItem[]>;
  createAgendaItem(item: InsertAgendaItem): Promise<AgendaItem>;
  updateAgendaItem(id: number, item: Partial<InsertAgendaItem>): Promise<AgendaItem>;
  deleteAgendaItem(id: number): Promise<void>;
  updateAgendaItemPosition(id: number, position: number): Promise<void>;
  
  // Draft agenda management
  getDraftAgendaItems(userId: string): Promise<DraftAgendaItem[]>;
  createDraftAgendaItem(item: InsertDraftAgendaItem): Promise<DraftAgendaItem>;
  updateDraftAgendaItem(id: number, item: Partial<InsertDraftAgendaItem>): Promise<DraftAgendaItem>;
  deleteDraftAgendaItem(id: number): Promise<void>;
  clearDraftAgenda(userId: string): Promise<void>;
  copyLiveAgendaToDraft(userId: string): Promise<void>;
  submitDraftAsProposal(userId: string, description?: string): Promise<Proposal>;
  
  // Speaker management
  getSpeakers(includeHidden?: boolean): Promise<Speaker[]>;
  getSpeaker(id: number): Promise<Speaker | undefined>;
  createSpeaker(speaker: InsertSpeaker): Promise<Speaker>;
  updateSpeaker(id: number, speaker: Partial<InsertSpeaker>): Promise<Speaker>;
  deleteSpeaker(id: number): Promise<void>;
  updateSpeakerVisibility(id: number, hidden: boolean): Promise<void>;
  
  // Speaker comment management
  getSpeakerComments(speakerId: number): Promise<SpeakerComment[]>;
  createSpeakerComment(comment: InsertSpeakerComment): Promise<SpeakerComment>;
  getSpeakerCommentById(commentId: number): Promise<SpeakerComment | null>;
  updateSpeakerComment(id: number, comment: Partial<InsertSpeakerComment>): Promise<SpeakerComment>;
  deleteSpeakerComment(id: number): Promise<void>;
  
  // Proposal management
  getProposals(): Promise<Proposal[]>;
  getProposal(id: number): Promise<Proposal | undefined>;
  getProposalsByStatus(status: string): Promise<Proposal[]>;
  getProposalsByUser(userId: string): Promise<Proposal[]>;
  createProposal(proposal: InsertProposal): Promise<Proposal>;
  updateProposal(id: number, proposal: Partial<InsertProposal>): Promise<Proposal>;
  approveProposal(id: number, reviewedBy: string, reviewComment?: string): Promise<Proposal>;
  rejectProposal(id: number, reviewedBy: string, reviewComment?: string): Promise<Proposal>;
  
  // Comment management
  getCommentsByAgendaItem(agendaItemId: number): Promise<Comment[]>;
  createComment(comment: InsertComment): Promise<Comment>;
  updateComment(id: number, comment: Partial<InsertComment>): Promise<Comment>;
  deleteComment(id: number): Promise<void>;
  
  // Notification management
  getNotificationsByUser(userId: string): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: number): Promise<void>;
  markAllNotificationsAsRead(userId: string): Promise<void>;
  
  // Session Color management
  getSessionColors(): Promise<SessionColor[]>;
  getSessionColor(id: string): Promise<SessionColor | undefined>;
  createSessionColor(color: InsertSessionColor): Promise<SessionColor>;
  updateSessionColor(id: string, color: Partial<InsertSessionColor>): Promise<SessionColor>;
  deleteSessionColor(id: string): Promise<void>;
  getActiveSessionColors(): Promise<SessionColor[]>;
  
  // Suggestion management
  createSuggestion(suggestion: InsertSuggestion): Promise<Suggestion>;
  getSuggestions(): Promise<Suggestion[]>;
  getSuggestionsByType(type: string): Promise<Suggestion[]>;
  updateSuggestionStatus(id: number, status: string, reviewedBy?: string, reviewComment?: string): Promise<Suggestion>;
  
  // Status filter configuration management
  getStatusFilterConfig(role: string): Promise<StatusFilterConfig | undefined>;
  upsertStatusFilterConfig(config: InsertStatusFilterConfig): Promise<StatusFilterConfig>;
  deleteStatusFilterConfig(role: string): Promise<void>;
  
  // Summit Button management
  getSummitButtons(): Promise<SummitButton[]>;
  getSummitButton(id: number): Promise<SummitButton | undefined>;
  createSummitButton(button: InsertSummitButton): Promise<SummitButton>;
  updateSummitButton(id: number, button: Partial<InsertSummitButton>): Promise<SummitButton>;
  deleteSummitButton(id: number): Promise<void>;
  updateSummitButtonPosition(id: number, position: number): Promise<void>;
  
  // Public view management
  getPublicAgendaVersions(): Promise<AgendaVersion[]>;
  getPublicAgenda(): Promise<AgendaItem[]>;
  getPublicViewConfig(viewType: string): Promise<PublicViewConfig | undefined>;
  getAllPublicViewConfigs(): Promise<PublicViewConfig[]>;
  createPublicViewConfig(data: InsertPublicViewConfig): Promise<PublicViewConfig>;
  updatePublicViewConfig(id: number, data: Partial<InsertPublicViewConfig>): Promise<PublicViewConfig>;
  getGuestAgenda(): Promise<AgendaItem[]>;
}

export class DatabaseStorage implements IStorage {
  // User management for Replit Auth
  async getUser(id: string): Promise<User | undefined> {
    // Enhanced caching with batch operations
    const cacheKey = `user:${id}`;
    const cachedUser = appCache.get<User>(cacheKey);
    if (cachedUser) {
      return cachedUser;
    }

    // Use batch operation to prevent duplicate queries
    return await batchSimilarQueries(
      `getUser:${id}`,
      async () => {
        const [user] = await db.select().from(users).where(eq(users.id, id));
        // Extended cache for user data since it changes infrequently
        if (user) {
          appCache.set(cacheKey, user, 10 * 60 * 1000); // 10 minutes
          // Also cache by email for faster lookups
          if (user.email) {
            appCache.set(`user:email:${user.email}`, user, 10 * 60 * 1000);
          }
        }
        return user;
      }
    );
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async markInviteAsUsed(token: string, userId: string): Promise<void> {
    await db
      .update(invites)
      .set({
        used: true,
        usedBy: userId,
      })
      .where(eq(invites.token, token));
  }

  async getAllUsers(): Promise<User[]> {
    // In development, use simple query without optimization queue
    if (process.env.NODE_ENV === 'development') {
      const allUsers = await db.select().from(users).orderBy(users.createdAt);
      console.log(`🔍 getAllUsers() returning ${allUsers.length} users from database`);
      return allUsers;
    }
    
    return await requestQueue.enqueue(
      async () => {
        const limits = getDynamicLimits();
        const userList = await db.select().from(users).orderBy(users.createdAt);
        // Return only what the current instance can handle
        return userList.slice(0, limits.maxUsers);
      },
      RequestPriority.HIGH
    );
  }

  async updateUserRole(id: string, role: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    
    // Clear cache for updated user
    appCache.delete(`user:${id}`);
    if (user.email) {
      appCache.delete(`user:email:${user.email}`);
    }
    
    return user;
  }

  async updateUserStatus(id: string, status: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ status, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    // Get user data before deletion to clear email cache
    const userToDelete = await db.select().from(users).where(eq(users.id, id)).limit(1);
    const userEmail = userToDelete[0]?.email;
    
    // Delete all related records first to avoid foreign key constraint violations
    
    // Delete user's notifications
    await db.delete(notifications).where(eq(notifications.userId, id));
    
    // Delete user's comments
    await db.delete(comments).where(eq(comments.userId, id));
    
    // Delete user's draft agenda items
    await db.delete(draftAgendaItems).where(eq(draftAgendaItems.draftId, id));
    
    // Update suggestions to set reviewedBy to null (since user might have reviewed suggestions)
    await db.update(suggestions)
      .set({ reviewedBy: null })
      .where(eq(suggestions.reviewedBy, id));
    
    // Delete proposals where the user is the creator (can't set to null due to NOT NULL constraint)
    await db.delete(proposals).where(eq(proposals.proposedBy, id));
    
    // Update proposals to set reviewedBy to null (this field can be null)
    await db.update(proposals)
      .set({ reviewedBy: null })
      .where(eq(proposals.reviewedBy, id));
    
    // Delete invites created by this user (can't set to null due to NOT NULL constraint)
    await db.delete(invites).where(eq(invites.createdBy, id));
      
    // Update invites to set usedBy to null (this field can be null)
    await db.update(invites)
      .set({ usedBy: null })
      .where(eq(invites.usedBy, id));
    
    // Update users who were invited by this user
    await db.update(users)
      .set({ invitedBy: null })
      .where(eq(users.invitedBy, id));
    
    // Finally delete the user
    await db.delete(users).where(eq(users.id, id));
    
    // Clear all user-related cache entries
    appCache.delete(`user:${id}`);
    if (userEmail) {
      appCache.delete(`user:email:${userEmail}`);
      console.log(`🗑️ Cleared cache for user email: ${userEmail}`);
    }
  }

  async inviteUser(email: string, role: string, invitedBy: string): Promise<User> {
    // Generate a temporary ID for invited user (will be replaced when they sign in)
    const tempId = `invite_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const [user] = await db
      .insert(users)
      .values({
        id: tempId,
        email,
        role,
        status: 'invited',
        invitedBy,
      })
      .returning();
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    // Enhanced caching with batch operations
    const cacheKey = `user:email:${email}`;
    const cachedUser = appCache.get<User>(cacheKey);
    if (cachedUser) {
      return cachedUser;
    }

    // Use batch operation to prevent duplicate queries
    return await batchSimilarQueries(
      `getUserByEmail:${email}`,
      async () => {
        const [user] = await db.select().from(users).where(eq(users.email, email));
        // Extended cache for user data since it changes infrequently
        if (user) {
          appCache.set(cacheKey, user, 10 * 60 * 1000); // 10 minutes
          // Also cache by ID for consistency
          appCache.set(`user:${user.id}`, user, 10 * 60 * 1000);
        }
        return user;
      }
    );
  }

  async updateExistingUserWithReplitId(
    currentId: string, 
    newReplitId: string, 
    firstName?: string, 
    lastName?: string, 
    profileImageUrl?: string
  ): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        id: newReplitId,
        firstName,
        lastName,
        profileImageUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, currentId))
      .returning();
    return user;
  }

  async createInviteLink(role: string, createdBy: string): Promise<string> {
    // Create a secure token for the invite link
    const token = `inv_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
    
    // Store the invite in the database (we'll add an invites table)
    await db.insert(invites).values({
      token,
      role,
      createdBy,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    });
    
    return token;
  }

  async createUserDirectly(email: string, role: string, createdBy: string): Promise<User> {
    // Generate a unique ID for the user (they'll use this until they sign in with Replit)
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const [user] = await db
      .insert(users)
      .values({
        id: userId,
        email,
        role,
        status: 'pending', // Will be auto-activated on first successful sign-in
        invitedBy: createdBy,
      })
      .returning();
    
    console.log(`✅ Created user directly: ${email} with role ${role} - will be activated on first sign-in`);
    return user;
  }

  async validateInviteLink(token: string): Promise<{ role: string; createdBy: string } | null> {
    const [invite] = await db
      .select()
      .from(invites)
      .where(and(
        eq(invites.token, token),
        eq(invites.used, false),
        gt(invites.expiresAt, new Date())
      ));
    
    if (!invite) return null;
    
    return {
      role: invite.role,
      createdBy: invite.createdBy,
    };
  }



  // Agenda version management methods
  async getAgendaVersions(): Promise<AgendaVersion[]> {
    // Return all non-hidden versions for admin+ users
    return await db.select().from(agendaVersions).where(ne(agendaVersions.status, 'hidden')).orderBy(asc(agendaVersions.id));
  }

  async getAgendaVersionsForRole(userRole: string): Promise<AgendaVersion[]> {
    console.log(`🔍 getAgendaVersionsForRole called with role: ${userRole}`);
    
    if (userRole === 'super_admin') {
      // Super admins can see ALL versions including hidden ones
      const versions = await db.select().from(agendaVersions)
        .orderBy(asc(agendaVersions.sortOrder), asc(agendaVersions.id));
      console.log(`📋 Super admin user - returning ${versions.length} ALL versions:`, versions.map(v => `${v.id}:${v.name}(${v.status})`));
      return versions;
    } else if (['admin', 'approver'].includes(userRole)) {
      // Admin+ can see all non-hidden versions (active + finalized)
      const versions = await db.select().from(agendaVersions)
        .where(ne(agendaVersions.status, 'hidden'))
        .orderBy(asc(agendaVersions.sortOrder), asc(agendaVersions.id));
      console.log(`📋 Admin+ user - returning ${versions.length} non-hidden versions:`, versions.map(v => `${v.id}:${v.name}(${v.status})`));
      return versions;
    } else if (userRole === 'contributor') {
      // Contributors see active + finalized, but not hidden
      const versions = await db.select().from(agendaVersions)
        .where(or(
          eq(agendaVersions.status, 'active'),
          eq(agendaVersions.status, 'finalized')
        ))
        .orderBy(asc(agendaVersions.sortOrder), asc(agendaVersions.id));
      console.log(`📋 Contributor user - returning ${versions.length} active+finalized versions:`, versions.map(v => `${v.id}:${v.name}(${v.status})`));
      return versions;
    } else if (userRole === 'viewer') {
      // Viewers see active + finalized versions, but not hidden
      const versions = await db.select().from(agendaVersions)
        .where(or(
          eq(agendaVersions.status, 'active'),
          eq(agendaVersions.status, 'finalized')
        ))
        .orderBy(asc(agendaVersions.sortOrder), asc(agendaVersions.id));
      console.log(`📋 Viewer user - returning ${versions.length} active+finalized versions:`, versions.map(v => `${v.id}:${v.name}(${v.status})`));
      return versions;
    }
    console.log(`⚠️ Unknown role ${userRole} - returning empty array`);
    return [];
  }

  async getActiveAgendaVersions(): Promise<AgendaVersion[]> {
    return await db.select().from(agendaVersions).where(eq(agendaVersions.status, 'active')).orderBy(asc(agendaVersions.id));
  }

  async getAgendaVersion(id: number): Promise<AgendaVersion | undefined> {
    const [version] = await db.select().from(agendaVersions).where(eq(agendaVersions.id, id));
    return version;
  }

  async createAgendaVersion(version: InsertAgendaVersion): Promise<AgendaVersion> {
    // Get the highest current sort order
    const [maxOrder] = await db
      .select({ maxSort: max(agendaVersions.sortOrder) })
      .from(agendaVersions);
    
    // New versions should appear at the end
    const nextSortOrder = (maxOrder?.maxSort ?? -1) + 1;
    
    const [newVersion] = await db
      .insert(agendaVersions)
      .values({ ...version, sortOrder: nextSortOrder })
      .returning();
    return newVersion;
  }

  async updateAgendaVersion(id: number, version: Partial<InsertAgendaVersion>): Promise<AgendaVersion> {
    const [updatedVersion] = await db
      .update(agendaVersions)
      .set({ ...version, updatedAt: new Date() })
      .where(eq(agendaVersions.id, id))
      .returning();
    
    return updatedVersion;
  }

  async deleteAgendaVersion(id: number): Promise<void> {
    // Get the version name first for updating suggestions
    const [versionToDelete] = await db.select().from(agendaVersions).where(eq(agendaVersions.id, id));
    if (!versionToDelete) {
      throw new Error(`Version with id ${id} not found`);
    }
    
    // Get all agenda items for this version
    const itemsToDelete = await db.select().from(agendaItems).where(eq(agendaItems.versionId, id));
    const itemIds = itemsToDelete.map(item => item.id);
    
    // Instead of deleting suggestions, mark them as orphaned and store the version name
    // This preserves the suggestion history even when versions are deleted
    if (itemIds.length > 0) {
      await db.update(suggestions)
        .set({ 
          sessionId: null,
          versionName: versionToDelete.name // Store the version name for display
        })
        .where(inArray(suggestions.sessionId, itemIds));
    }
    
    // Delete all agenda items belonging to this version
    await db.delete(agendaItems).where(eq(agendaItems.versionId, id));
    
    // Finally delete the version
    await db.delete(agendaVersions).where(eq(agendaVersions.id, id));
    
    // Check for implicit finalization
    await this.checkImplicitFinalization();
  }

  async duplicateAgendaVersion(sourceVersionId: number, newVersionName: string): Promise<AgendaVersion> {
    // Create new version
    const [newVersion] = await db
      .insert(agendaVersions)
      .values({ name: newVersionName, status: 'active' })
      .returning();

    // Get all agenda items from source version
    const sourceItems = await db.select().from(agendaItems).where(eq(agendaItems.versionId, sourceVersionId));

    // Duplicate each agenda item to the new version
    for (const item of sourceItems) {
      const { id, versionId, createdAt, ...itemData } = item;
      await db.insert(agendaItems).values({
        ...itemData,
        versionId: newVersion.id,
        itemId: `${item.itemId}_v${newVersion.id}`, // Make itemId unique
      });
    }

    return newVersion;
  }

  async finalizeAgendaVersion(versionId: number): Promise<AgendaVersion> {
    // Set all other versions to hidden
    await db
      .update(agendaVersions)
      .set({ status: 'hidden', updatedAt: new Date() })
      .where(sql`id != ${versionId}`);

    // Set the chosen version to finalized
    const [finalizedVersion] = await db
      .update(agendaVersions)
      .set({ status: 'finalized', updatedAt: new Date() })
      .where(eq(agendaVersions.id, versionId))
      .returning();

    return finalizedVersion;
  }

  async checkImplicitFinalization(): Promise<void> {
    const activeVersions = await this.getActiveAgendaVersions();
    
    if (activeVersions.length === 1) {
      // Automatically finalize the last remaining active version
      await this.finalizeAgendaVersion(activeVersions[0].id);
      console.log(`🎯 Automatically finalized version "${activeVersions[0].name}" as it's the only remaining active version`);
    }
  }

  async getAgendaItems(versionId?: number): Promise<AgendaItem[]> {
    // CRITICAL: Cache disabled for real-time agenda updates
    console.log('🔄 Fetching fresh agenda items directly from database');
    
    let query = db.select().from(agendaItems);
    
    if (versionId) {
      query = query.where(eq(agendaItems.versionId, versionId));
    }
    
    const items = await query.orderBy(asc(agendaItems.position));
    
    console.log(`📋 Returning ${items.length} total agenda items${versionId ? ` for version ${versionId}` : ''}`);
    return items;
  }

  async getAgendaItem(id: number): Promise<AgendaItem | undefined> {
    const [item] = await db.select().from(agendaItems).where(eq(agendaItems.id, id));
    return item;
  }

  async getAgendaItemsByVersion(versionId: number): Promise<AgendaItem[]> {
    return await db.select().from(agendaItems).where(eq(agendaItems.versionId, versionId)).orderBy(asc(agendaItems.position));
  }

  async getAgendaItemsByDay(dayId: string, versionId?: number): Promise<AgendaItem[]> {
    let whereCondition = eq(agendaItems.dayId, dayId);
    
    if (versionId) {
      whereCondition = and(whereCondition, eq(agendaItems.versionId, versionId));
    }
    
    return await db.select().from(agendaItems).where(whereCondition).orderBy(asc(agendaItems.position));
  }

  async createAgendaItem(item: InsertAgendaItem): Promise<AgendaItem> {
    const { db } = await import("./db");
    const [newItem] = await db
      .insert(agendaItems)
      .values(item)
      .returning();
    
    return newItem;
  }

  async updateAgendaItem(id: number, item: Partial<InsertAgendaItem>): Promise<AgendaItem> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const [updatedItem] = await db
      .update(agendaItems)
      .set(item)
      .where(eq(agendaItems.id, id))
      .returning();
    
    return updatedItem;
  }

  async deleteAgendaItem(id: number): Promise<void> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    await db.delete(agendaItems).where(eq(agendaItems.id, id));
  }

  async updateAgendaItemPosition(id: number, position: number): Promise<void> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    await db
      .update(agendaItems)
      .set({ position })
      .where(eq(agendaItems.id, id));
  }

  // Draft agenda management methods
  async getDraftAgendaItems(userId: string): Promise<DraftAgendaItem[]> {
    const { asc } = await import("drizzle-orm");
    return await db.select().from(draftAgendaItems).where(eq(draftAgendaItems.draftId, userId)).orderBy(asc(draftAgendaItems.position));
  }

  async createDraftAgendaItem(item: InsertDraftAgendaItem): Promise<DraftAgendaItem> {
    const [newItem] = await db
      .insert(draftAgendaItems)
      .values(item)
      .returning();
    return newItem;
  }

  async updateDraftAgendaItem(id: number, item: Partial<InsertDraftAgendaItem>): Promise<DraftAgendaItem> {
    const [updatedItem] = await db
      .update(draftAgendaItems)
      .set({ ...item, updatedAt: new Date() })
      .where(eq(draftAgendaItems.id, id))
      .returning();
    return updatedItem;
  }

  async deleteDraftAgendaItem(id: number): Promise<void> {
    await db.delete(draftAgendaItems).where(eq(draftAgendaItems.id, id));
  }

  async clearDraftAgenda(userId: string): Promise<void> {
    await db.delete(draftAgendaItems).where(eq(draftAgendaItems.draftId, userId));
  }

  async copyLiveAgendaToDraft(userId: string): Promise<void> {
    // First clear existing draft
    await this.clearDraftAgenda(userId);
    
    // Get all live agenda items
    const liveItems = await this.getAgendaItems();
    
    // Copy each item to draft
    for (const item of liveItems) {
      await this.createDraftAgendaItem({
        draftId: userId,
        itemId: item.itemId,
        dayId: item.dayId,
        title: item.title,
        duration: item.duration,
        startTime: item.startTime,
        objective: item.objective,
        description: item.description,
        facilitator: item.facilitator,
        resources: item.resources,
        position: item.position,
      });
    }
  }

  async submitDraftAsProposal(userId: string, description?: string): Promise<Proposal> {
    // Get all draft items for this user
    const draftItems = await this.getDraftAgendaItems(userId);
    
    // Create a proposal with the full draft agenda
    const proposal = await this.createProposal({
      proposedBy: userId,
      proposalType: 'full_agenda',
      proposedChanges: draftItems,
      comment: description || 'Full agenda proposal submitted for review',
    });
    
    return proposal;
  }

  // Speaker management methods
  async getSpeakers(includeHidden: boolean = false): Promise<Speaker[]> {
    // CRITICAL: Cache disabled for real-time speaker updates
    console.log(`🔄 Fetching fresh speakers directly from database (includeHidden: ${includeHidden})`);
    const { db } = await import("./db");
    const { asc, eq, or, isNull } = await import("drizzle-orm");
    
    let speakersList: Speaker[];
    
    if (!includeHidden) {
      speakersList = await db.select().from(speakers)
        .where(or(eq(speakers.hidden, false), isNull(speakers.hidden)))
        .orderBy(asc(speakers.name));
    } else {
      speakersList = await db.select().from(speakers)
        .orderBy(asc(speakers.name));
    }
    
    return speakersList;
  }

  async getSpeaker(id: number): Promise<Speaker | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const [speaker] = await db.select().from(speakers).where(eq(speakers.id, id));
    return speaker || undefined;
  }

  async createSpeaker(speaker: InsertSpeaker): Promise<Speaker> {
    const { db } = await import("./db");
    const [newSpeaker] = await db
      .insert(speakers)
      .values(speaker)
      .returning();
    
    return newSpeaker;
  }

  async updateSpeaker(id: number, speaker: Partial<InsertSpeaker>): Promise<Speaker> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const [updatedSpeaker] = await db
      .update(speakers)
      .set(speaker)
      .where(eq(speakers.id, id))
      .returning();
    
    return updatedSpeaker;
  }

  async deleteSpeaker(id: number): Promise<void> {
    console.log(`🗑️ Deleting speaker with ID: ${id}`);
    try {
      // First delete all comments for this speaker
      console.log(`🗑️ Deleting comments for speaker ${id}`);
      await db.delete(speakerComments).where(eq(speakerComments.speakerId, id));
      console.log(`🗑️ Comments deleted for speaker ${id}`);
      
      // Then delete the speaker
      console.log(`🗑️ Deleting speaker ${id}`);
      await db.delete(speakers).where(eq(speakers.id, id));
      console.log(`✅ Speaker ${id} deleted successfully`);
    } catch (error) {
      console.error(`❌ Error in deleteSpeaker for ID ${id}:`, error);
      throw error;
    }
  }

  async updateSpeakerVisibility(id: number, hidden: boolean): Promise<void> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    await db
      .update(speakers)
      .set({ hidden })
      .where(eq(speakers.id, id));
  }

  // Speaker comment management
  async getSpeakerComments(speakerId: number): Promise<SpeakerComment[]> {
    console.log(`🔍 getSpeakerComments() - Fetching fresh comments from database for speaker ${speakerId} at ${new Date().toISOString()}`);
    const comments = await db
      .select()
      .from(speakerComments)
      .where(eq(speakerComments.speakerId, speakerId))
      .orderBy(desc(speakerComments.createdAt));
    console.log(`📋 Found ${comments.length} comments in database for speaker ${speakerId}`);
    if (comments.length > 0) {
      console.log(`📝 Latest comment: ID ${comments[0].id} - "${comments[0].comment.substring(0, 50)}..." created at ${comments[0].createdAt}`);
      console.log(`📋 All comment IDs: [${comments.map(c => c.id).join(', ')}]`);
    }
    return comments;
  }

  async createSpeakerComment(comment: InsertSpeakerComment): Promise<SpeakerComment> {
    const [newComment] = await db
      .insert(speakerComments)
      .values(comment)
      .returning();
    return newComment;
  }

  async getSpeakerCommentById(commentId: number): Promise<SpeakerComment | null> {
    const [comment] = await db
      .select()
      .from(speakerComments)
      .where(eq(speakerComments.id, commentId));
    return comment || null;
  }

  async updateSpeakerComment(commentId: number, updates: Partial<InsertSpeakerComment>): Promise<SpeakerComment> {
    const [updatedComment] = await db
      .update(speakerComments)
      .set({ 
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(speakerComments.id, commentId))
      .returning();
    return updatedComment;
  }



  async getRecentComments(): Promise<any[]> {
    const comments = await db
      .select({
        id: speakerComments.id,
        speakerId: speakerComments.speakerId,
        userEmail: speakerComments.userEmail,
        comment: speakerComments.comment,
        createdAt: speakerComments.createdAt,
        speakerName: speakers.name,
      })
      .from(speakerComments)
      .leftJoin(speakers, eq(speakerComments.speakerId, speakers.id))
      .orderBy(desc(speakerComments.createdAt))
      .limit(20);
    
    return comments;
  }

  async getUnreadComments(userId: string): Promise<any[]> {
    const unreadComments = await db
      .select({
        id: speakerComments.id,
        speakerId: speakerComments.speakerId,
        userEmail: speakerComments.userEmail,
        comment: speakerComments.comment,
        createdAt: speakerComments.createdAt,
        speakerName: speakers.name,
      })
      .from(speakerComments)
      .leftJoin(speakers, eq(speakerComments.speakerId, speakers.id))
      .leftJoin(notificationReadStatus, and(
        eq(notificationReadStatus.commentId, speakerComments.id),
        eq(notificationReadStatus.userId, userId)
      ))
      .where(isNull(notificationReadStatus.id)) // Not in read status table
      .orderBy(desc(speakerComments.createdAt))
      .limit(20);
    
    return unreadComments;
  }

  async getReadComments(userId: string): Promise<any[]> {
    const readComments = await db
      .select({
        id: speakerComments.id,
        speakerId: speakerComments.speakerId,
        userEmail: speakerComments.userEmail,
        comment: speakerComments.comment,
        createdAt: speakerComments.createdAt,
        speakerName: speakers.name,
        readAt: notificationReadStatus.readAt,
      })
      .from(speakerComments)
      .leftJoin(speakers, eq(speakerComments.speakerId, speakers.id))
      .innerJoin(notificationReadStatus, and(
        eq(notificationReadStatus.commentId, speakerComments.id),
        eq(notificationReadStatus.userId, userId)
      ))
      .orderBy(desc(notificationReadStatus.readAt))
      .limit(20);
    
    return readComments;
  }

  async markCommentAsRead(userId: string, commentId: number): Promise<void> {
    await db
      .insert(notificationReadStatus)
      .values({
        userId,
        commentId,
      })
      .onConflictDoNothing();
  }

  // Find agenda sessions where a speaker is the facilitator
  async findSessionsBySpeakerName(speakerName: string): Promise<AgendaItem[]> {
    try {
      const sessions = await db.select()
        .from(agendaItems)
        .where(sql`LOWER(${agendaItems.facilitator}) LIKE LOWER(${'%' + speakerName + '%'})`);
      
      return sessions;
    } catch (error) {
      console.error("Error finding sessions by speaker name:", error);
      return [];
    }
  }

  async updateSpeakerComment(id: number, comment: Partial<InsertSpeakerComment>): Promise<SpeakerComment> {
    const [updatedComment] = await db
      .update(speakerComments)
      .set({ ...comment, updatedAt: new Date() })
      .where(eq(speakerComments.id, id))
      .returning();
    return updatedComment;
  }

  async deleteSpeakerComment(id: number): Promise<void> {
    // First delete related notification read status records
    await db.delete(notificationReadStatus).where(eq(notificationReadStatus.commentId, id));
    
    // Then delete the comment itself
    await db.delete(speakerComments).where(eq(speakerComments.id, id));
  }

  // Proposal management
  async getProposals(): Promise<Proposal[]> {
    return await db.select().from(proposals).orderBy(desc(proposals.createdAt));
  }

  async getProposal(id: number): Promise<Proposal | undefined> {
    const [proposal] = await db.select().from(proposals).where(eq(proposals.id, id));
    return proposal;
  }

  async getProposalsByStatus(status: string): Promise<Proposal[]> {
    return await db.select().from(proposals).where(eq(proposals.status, status)).orderBy(desc(proposals.createdAt));
  }

  async getProposalsByUser(userId: string): Promise<Proposal[]> {
    return await db.select().from(proposals).where(eq(proposals.proposedBy, userId)).orderBy(desc(proposals.createdAt));
  }

  async createProposal(proposal: InsertProposal): Promise<Proposal> {
    const [newProposal] = await db
      .insert(proposals)
      .values(proposal)
      .returning();
    return newProposal;
  }

  async updateProposal(id: number, proposal: Partial<InsertProposal>): Promise<Proposal> {
    const [updatedProposal] = await db
      .update(proposals)
      .set(proposal)
      .where(eq(proposals.id, id))
      .returning();
    return updatedProposal;
  }

  async approveProposal(id: number, reviewedBy: string, reviewComment?: string): Promise<Proposal> {
    const [approvedProposal] = await db
      .update(proposals)
      .set({
        status: 'approved',
        reviewedBy,
        reviewedAt: new Date(),
        reviewComment,
      })
      .where(eq(proposals.id, id))
      .returning();
    return approvedProposal;
  }

  async rejectProposal(id: number, reviewedBy: string, reviewComment?: string): Promise<Proposal> {
    const [rejectedProposal] = await db
      .update(proposals)
      .set({
        status: 'rejected',
        reviewedBy,
        reviewedAt: new Date(),
        reviewComment,
      })
      .where(eq(proposals.id, id))
      .returning();
    return rejectedProposal;
  }

  // Comment management
  async getCommentsByAgendaItem(agendaItemId: number): Promise<Comment[]> {
    return await db.select().from(comments).where(eq(comments.agendaItemId, agendaItemId)).orderBy(comments.createdAt);
  }

  async createComment(comment: InsertComment): Promise<Comment> {
    const [newComment] = await db
      .insert(comments)
      .values(comment)
      .returning();
    return newComment;
  }

  async updateComment(id: number, comment: Partial<InsertComment>): Promise<Comment> {
    const [updatedComment] = await db
      .update(comments)
      .set({ ...comment, updatedAt: new Date() })
      .where(eq(comments.id, id))
      .returning();
    return updatedComment;
  }

  async deleteComment(id: number): Promise<void> {
    await db.delete(comments).where(eq(comments.id, id));
  }

  // Notification management
  async getNotificationsByUser(userId: string): Promise<Notification[]> {
    return await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db
      .insert(notifications)
      .values(notification)
      .returning();
    return newNotification;
  }

  async markNotificationAsRead(id: number): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id));
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  }

  // Session Color management methods
  async getSessionColors(): Promise<SessionColor[]> {
    return await db.select().from(sessionColors).orderBy(asc(sessionColors.sortOrder), asc(sessionColors.name));
  }

  async getSessionColor(id: string): Promise<SessionColor | undefined> {
    const [color] = await db.select().from(sessionColors).where(eq(sessionColors.id, id));
    return color;
  }

  async createSessionColor(color: InsertSessionColor): Promise<SessionColor> {
    const [newColor] = await db.insert(sessionColors).values(color).returning();
    return newColor;
  }

  async updateSessionColor(id: string, color: Partial<InsertSessionColor>): Promise<SessionColor> {
    const [updatedColor] = await db
      .update(sessionColors)
      .set({ ...color, updatedAt: new Date() })
      .where(eq(sessionColors.id, id))
      .returning();
    return updatedColor;
  }

  async deleteSessionColor(id: string): Promise<void> {
    await db.delete(sessionColors).where(eq(sessionColors.id, id));
  }

  async getActiveSessionColors(): Promise<SessionColor[]> {
    return await db
      .select()
      .from(sessionColors)
      .where(eq(sessionColors.isActive, true))
      .orderBy(asc(sessionColors.sortOrder), asc(sessionColors.name));
  }

  // Suggestion management methods
  async createSuggestion(suggestion: InsertSuggestion): Promise<Suggestion> {
    const [newSuggestion] = await db
      .insert(suggestions)
      .values(suggestion)
      .returning();
    return newSuggestion;
  }

  async getSuggestions(): Promise<Suggestion[]> {
    return await db
      .select()
      .from(suggestions)
      .orderBy(desc(suggestions.createdAt));
  }

  async getSuggestionsByType(type: string): Promise<Suggestion[]> {
    return await db
      .select()
      .from(suggestions)
      .where(eq(suggestions.type, type))
      .orderBy(desc(suggestions.createdAt));
  }

  async updateSuggestionStatus(
    id: number, 
    status: string, 
    reviewedBy?: string, 
    reviewComment?: string
  ): Promise<Suggestion> {
    const [updatedSuggestion] = await db
      .update(suggestions)
      .set({
        status,
        reviewedBy,
        reviewComment,
        reviewedAt: new Date(),
      })
      .where(eq(suggestions.id, id))
      .returning();
    return updatedSuggestion;
  }

  // Status filter configuration management
  async getStatusFilterConfig(role: string): Promise<StatusFilterConfig | undefined> {
    const [config] = await db
      .select()
      .from(statusFilterConfig)
      .where(eq(statusFilterConfig.role, role));
    return config;
  }

  async upsertStatusFilterConfig(configData: InsertStatusFilterConfig): Promise<StatusFilterConfig> {
    const [config] = await db
      .insert(statusFilterConfig)
      .values(configData)
      .onConflictDoUpdate({
        target: statusFilterConfig.role,
        set: {
          hiddenStatuses: configData.hiddenStatuses,
          defaultStatus: configData.defaultStatus,
          updatedAt: new Date(),
        },
      })
      .returning();
    return config;
  }

  async deleteStatusFilterConfig(role: string): Promise<void> {
    await db
      .delete(statusFilterConfig)
      .where(eq(statusFilterConfig.role, role));
  }

  // Summit Button management
  async getSummitButtons(): Promise<SummitButton[]> {
    const buttons = await db
      .select()
      .from(summitButtons)
      .where(eq(summitButtons.isActive, true))
      .orderBy(asc(summitButtons.position));
    return buttons;
  }

  async getSummitButton(id: number): Promise<SummitButton | undefined> {
    const [button] = await db
      .select()
      .from(summitButtons)
      .where(eq(summitButtons.id, id));
    return button;
  }

  async createSummitButton(buttonData: InsertSummitButton): Promise<SummitButton> {
    // Get the next position
    const lastButton = await db
      .select()
      .from(summitButtons)
      .orderBy(desc(summitButtons.position))
      .limit(1);
    
    const nextPosition = lastButton.length > 0 ? (lastButton[0].position || 0) + 1 : 0;
    
    const [button] = await db
      .insert(summitButtons)
      .values({
        ...buttonData,
        position: nextPosition,
      })
      .returning();
    
    return button;
  }

  async updateSummitButton(id: number, buttonData: Partial<InsertSummitButton>): Promise<SummitButton> {
    const [button] = await db
      .update(summitButtons)
      .set({
        ...buttonData,
        updatedAt: new Date(),
      })
      .where(eq(summitButtons.id, id))
      .returning();
    
    return button;
  }

  async deleteSummitButton(id: number): Promise<void> {
    await db
      .update(summitButtons)
      .set({ isActive: false })
      .where(eq(summitButtons.id, id));
  }

  async updateSummitButtonPosition(id: number, position: number): Promise<void> {
    await db
      .update(summitButtons)
      .set({ position, updatedAt: new Date() })
      .where(eq(summitButtons.id, id));
  }

  // ==========================================
  // PUBLIC VIEW METHODS
  // ==========================================

  async getPublicAgendaVersions(): Promise<AgendaVersion[]> {
    // Return only finalized and visible versions for public access
    const versions = await db
      .select()
      .from(agendaVersions)
      .where(
        and(
          eq(agendaVersions.status, 'finalized'),
          eq(agendaVersions.isVisible, true)
        )
      )
      .orderBy(desc(agendaVersions.finalizedAt));
    
    return versions;
  }

  async getPublicAgenda(): Promise<AgendaItem[]> {
    // Get the latest finalized agenda items for Tangoers view
    const finalizedVersions = await this.getPublicAgendaVersions();
    
    if (finalizedVersions.length === 0) {
      return [];
    }

    // Get items from the most recent finalized version
    const latestVersion = finalizedVersions[0];
    const items = await db
      .select()
      .from(agendaItems)
      .where(eq(agendaItems.versionId, latestVersion.id))
      .orderBy(agendaItems.dayId, agendaItems.startTime);

    return items;
  }

  async getGuestAgenda(): Promise<AgendaItem[]> {
    // For now, return a curated subset of the public agenda
    // This can be enhanced later with admin controls to select specific items
    const publicAgenda = await this.getPublicAgenda();
    
    // Filter to show only main sessions (no breaks, free time, etc.)
    // This is a basic implementation - can be enhanced with admin configuration
    const guestAgenda = publicAgenda.filter(item => {
      const title = item.title.toLowerCase();
      // Include workshops, presentations, major sessions
      // Exclude breaks, free time, etc.
      return !title.includes('coffee') && 
             !title.includes('break') && 
             !title.includes('free time') &&
             !title.includes('lunch') &&
             item.duration >= 30; // Only include sessions 30+ minutes
    });

    return guestAgenda;
  }

  // Public view config management
  async getPublicViewConfig(viewType: string): Promise<PublicViewConfig | undefined> {
    const [config] = await db.select().from(publicViewConfigs).where(eq(publicViewConfigs.viewType, viewType));
    return config;
  }

  async getAllPublicViewConfigs(): Promise<PublicViewConfig[]> {
    return await db.select().from(publicViewConfigs).orderBy(publicViewConfigs.viewType);
  }

  async createPublicViewConfig(data: InsertPublicViewConfig): Promise<PublicViewConfig> {
    const [config] = await db.insert(publicViewConfigs).values(data).returning();
    return config;
  }

  async updatePublicViewConfig(id: number, data: Partial<InsertPublicViewConfig>): Promise<PublicViewConfig> {
    const [config] = await db.update(publicViewConfigs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(publicViewConfigs.id, id))
      .returning();
    return config;
  }
}

export const storage = new DatabaseStorage();
