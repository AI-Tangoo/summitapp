import { pgTable, text, serial, integer, boolean, timestamp, json, index, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Agenda versions table for managing multiple independent agenda drafts
export const agendaVersions = pgTable("agenda_versions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // e.g., "Version 1", "Version 2", "Version 3"
  status: text("status").notNull().default("active"), // active, hidden, finalized
  sortOrder: integer("sort_order").default(0), // For drag-and-drop ordering
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const agendaItems = pgTable("agenda_items", {
  id: serial("id").primaryKey(),
  versionId: integer("version_id").references(() => agendaVersions.id).notNull(),
  itemId: text("item_id").notNull(),
  title: text("title").notNull(),
  duration: integer("duration").notNull(),
  startTime: text("start_time"), // Format: "HH:MM" or "YYYY-MM-DD HH:MM"
  endTime: text("end_time"), // Format: "HH:MM" or "YYYY-MM-DD HH:MM"
  objective: text("objective").default(""),
  description: text("description").default(""),
  facilitator: text("facilitator").default(""),
  dayId: text("day_id").notNull(),
  position: integer("position").notNull(),
  resources: json("resources").default([]),
  // CTA Resource URLs
  clickupUrl: text("clickup_url"),
  notesUrl: text("notes_url"),
  slidesUrl: text("slides_url"),
  // Tile color theme
  color: text("color").default("blue"), // blue, emerald, amber, purple, indigo
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_agenda_items_version").on(table.versionId),
  index("idx_agenda_items_day_version").on(table.dayId, table.versionId),
]);

export const speakers = pgTable("speakers", {
  id: serial("id").primaryKey(),
  speakerId: text("speaker_id").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  status: text("status").notNull().default("Proposed"), // Proposed, In Review, To be contacted, Available, Shortlisted, Finalized
  country: text("country").notNull(),
  domain: text("domain").notNull(),
  signatureConcepts: text("signature_concepts").notNull(),
  style: text("style").notNull(),
  tone: text("tone").notNull(),
  eventTypes: text("event_types").notNull(),
  languages: text("languages").notNull(),
  linkedin: text("linkedin"),
  video: text("video"),
  imageUrl: text("image_url"),
  price: text("price"),
  hidden: boolean("hidden").default(false),
  theme: text("theme"), // For backend theme management
  proposedBy: varchar("proposed_by").references(() => users.id), // Who proposed this speaker
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Speaker comments table
export const speakerComments = pgTable("speaker_comments", {
  id: serial("id").primaryKey(),
  speakerId: integer("speaker_id").references(() => speakers.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  userEmail: varchar("user_email").notNull(), // Denormalized for easy display
  comment: text("comment").notNull(), // Rich text content
  parentId: integer("parent_id").references(() => speakerComments.id, { onDelete: "cascade" }),
  likes: integer("likes").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Notification read status for tracking which comments users have seen
export const notificationReadStatus = pgTable("notification_read_status", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  commentId: integer("comment_id").notNull().references(() => speakerComments.id),
  readAt: timestamp("read_at").defaultNow(),
}, (table) => [
  index("idx_notification_user_comment").on(table.userId, table.commentId),
]);

// Dynamic summit buttons for homepage
export const summitButtons = pgTable("summit_buttons", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  url: text("url").notNull(),
  position: integer("position").notNull().default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_summit_buttons_position").on(table.position),
]);

// Session ratings table for user feedback on agenda items (supports anonymous and authenticated)
export const sessionRatings = pgTable("session_ratings", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").references(() => agendaItems.id, { onDelete: "cascade" }).notNull(),
  rating: integer("rating").notNull(), // 1-5 star rating (strictly enforced)
  feedback: text("feedback"), // Optional feedback comment
  userId: varchar("user_id"), // Optional - null for anonymous ratings
  userEmail: varchar("user_email"), // Optional - null for anonymous ratings
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_session_ratings_session").on(table.sessionId),
]);

export const insertSessionRatingSchema = createInsertSchema(sessionRatings).omit({
  id: true,
  createdAt: true,
}).extend({
  rating: z.number().int().min(1).max(5, "Rating must be between 1 and 5"),
  feedback: z.string().nullable().optional(),
  userId: z.string().nullable().optional(),
  userEmail: z.string().nullable().optional(),
});

export type InsertSessionRating = z.infer<typeof insertSessionRatingSchema>;
export type SessionRating = typeof sessionRatings.$inferSelect;

export const insertAgendaItemSchema = createInsertSchema(agendaItems).omit({
  id: true,
  createdAt: true,
});

// Update the agenda item schema to require versionId for new items
export const createAgendaItemSchema = insertAgendaItemSchema.extend({
  versionId: z.number().int().positive("Version ID is required"),
});

export const insertSpeakerSchema = createInsertSchema(speakers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSpeakerCommentSchema = createInsertSchema(speakerComments).omit({
  id: true,
  likes: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSpeakerComment = z.infer<typeof insertSpeakerCommentSchema>;



export type InsertAgendaItem = z.infer<typeof insertAgendaItemSchema>;
export type AgendaItem = typeof agendaItems.$inferSelect;
export type InsertSpeaker = z.infer<typeof insertSpeakerSchema>;
export type Speaker = typeof speakers.$inferSelect;
export type InsertSpeakerComment = z.infer<typeof insertSpeakerCommentSchema>;
export type SpeakerComment = typeof speakerComments.$inferSelect;
export type InsertStatusFilterConfig = z.infer<typeof insertStatusFilterConfigSchema>;
export type StatusFilterConfig = typeof statusFilterConfig.$inferSelect;

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: json("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Updated users table for role-based access
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(), // Replit user ID
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role", { length: 20 }).notNull().default("viewer"), // super_admin, admin, approver, contributor, viewer
  invitedBy: varchar("invited_by").references(() => users.id),
  status: varchar("status", { length: 20 }).notNull().default("active"), // active, inactive, pending
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Status filter configuration table for admin control
export const statusFilterConfig = pgTable("status_filter_config", {
  id: serial("id").primaryKey(),
  role: varchar("role", { length: 20 }).notNull().unique(), // which role this config applies to
  hiddenStatuses: text("hidden_statuses").array().default([]), // statuses to hide from filter
  defaultStatus: varchar("default_status", { length: 20 }).default("all"), // default filter status
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertStatusFilterConfigSchema = createInsertSchema(statusFilterConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Suggestions for agenda improvements
export const suggestions = pgTable("suggestions", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 20 }).notNull(), // 'session' or 'overall'
  sessionTitle: text("session_title").notNull(), // Title of the session or "Overall Agenda"
  sessionId: integer("session_id").references(() => agendaItems.id), // null for overall suggestions or orphaned suggestions
  versionName: text("version_name"), // Store the version name for display in notifications
  userEmail: varchar("user_email").notNull(), // Email of the person making the suggestion
  suggestion: text("suggestion").notNull(), // The actual suggestion text
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, approved, rejected
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  reviewComment: text("review_comment"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Legacy proposals table (kept for backward compatibility)
export const proposals = pgTable("proposals", {
  id: serial("id").primaryKey(),
  agendaItemId: integer("agenda_item_id").references(() => agendaItems.id),
  proposedBy: varchar("proposed_by").references(() => users.id).notNull(),
  proposalType: varchar("proposal_type", { length: 20 }).notNull(), // edit, delete, create, full_agenda, ai_suggestion
  proposedChanges: json("proposed_changes"), // The actual proposed changes or full agenda (nullable for note-based)
  comment: text("comment"), // Optional comment explaining the proposal
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, approved, rejected
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  reviewComment: text("review_comment"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Draft agenda items table for contributor's draft mode
export const draftAgendaItems = pgTable("draft_agenda_items", {
  id: serial("id").primaryKey(),
  draftId: varchar("draft_id").notNull(), // User's draft identifier (user_id)
  itemId: varchar("item_id").notNull(),
  dayId: varchar("day_id").notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  duration: integer("duration").notNull(), // in minutes
  startTime: varchar("start_time"),
  objective: text("objective"),
  description: text("description"),
  facilitator: varchar("facilitator", { length: 100 }),
  resources: json("resources").default([]),
  position: integer("position").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Comments on agenda items (separate from proposals)
export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  agendaItemId: integer("agenda_item_id").references(() => agendaItems.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  content: text("content").notNull(),
  parentId: integer("parent_id").references(() => comments.id), // For replies
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Notifications for users
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  type: varchar("type", { length: 20 }).notNull(), // proposal_submitted, proposal_approved, proposal_rejected, user_invited
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  relatedId: integer("related_id"), // ID of the related entity (proposal, comment, etc.)
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const invites = pgTable("invites", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  role: varchar("role", { length: 20 }).notNull(),
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  used: boolean("used").notNull().default(false),
  usedBy: varchar("used_by").references(() => users.id),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Session Colors table for persistent color management
export const sessionColors = pgTable("session_colors", {
  id: varchar("id", { length: 50 }).primaryKey(), // e.g., 'blue', 'emerald'
  name: varchar("name", { length: 100 }).notNull(), // e.g., 'Ocean Blue'
  label: varchar("label", { length: 50 }).notNull(), // e.g., 'Blue'
  bgClass: varchar("bg_class", { length: 100 }).notNull(), // e.g., 'bg-blue-500'
  borderClass: varchar("border_class", { length: 100 }).notNull(), // e.g., 'border-blue-500'
  textClass: varchar("text_class", { length: 100 }).notNull().default("text-white"),
  gradient: text("gradient").notNull(), // CSS gradient string
  primaryColor: varchar("primary_color", { length: 7 }).notNull(), // hex color
  secondaryColor: varchar("secondary_color", { length: 7 }).notNull(), // hex color
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Schema definitions for new tables
export const insertUserSchema = createInsertSchema(users).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertProposalSchema = createInsertSchema(proposals).omit({
  id: true,
  createdAt: true,
}).extend({
  proposedChanges: z.any().optional(), // Make proposedChanges optional for note-based proposals
});

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDraftAgendaItemSchema = createInsertSchema(draftAgendaItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export const insertSuggestionSchema = createInsertSchema(suggestions).omit({
  id: true,
  createdAt: true,
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertProposal = z.infer<typeof insertProposalSchema>;
export type Proposal = typeof proposals.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;
export type Comment = typeof comments.$inferSelect;
export type InsertDraftAgendaItem = z.infer<typeof insertDraftAgendaItemSchema>;
export type DraftAgendaItem = typeof draftAgendaItems.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertSuggestion = z.infer<typeof insertSuggestionSchema>;
export type Suggestion = typeof suggestions.$inferSelect;
export type InsertStatusFilterConfig = z.infer<typeof insertStatusFilterConfigSchema>;
export type StatusFilterConfig = typeof statusFilterConfig.$inferSelect;

export const insertInviteSchema = createInsertSchema(invites).omit({
  id: true,
  createdAt: true,
});

export const insertSessionColorSchema = createInsertSchema(sessionColors).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertSummitButtonSchema = createInsertSchema(summitButtons).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  url: z.string().url("Please enter a valid URL"),
  label: z.string().min(1, "Button label is required"),
});

export type InsertInvite = z.infer<typeof insertInviteSchema>;
export type Invite = typeof invites.$inferSelect;
export type InsertSessionColor = z.infer<typeof insertSessionColorSchema>;
export type SessionColor = typeof sessionColors.$inferSelect;
export type InsertSummitButton = z.infer<typeof insertSummitButtonSchema>;
export type SummitButton = typeof summitButtons.$inferSelect;

// Agenda version schema definitions
export const insertAgendaVersionSchema = createInsertSchema(agendaVersions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAgendaVersion = z.infer<typeof insertAgendaVersionSchema>;
export type AgendaVersion = typeof agendaVersions.$inferSelect;
