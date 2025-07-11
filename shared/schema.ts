import { pgTable, text, serial, integer, boolean, timestamp, json, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const agendaItems = pgTable("agenda_items", {
  id: serial("id").primaryKey(),
  itemId: text("item_id").notNull().unique(),
  title: text("title").notNull(),
  duration: integer("duration").notNull(),
  objective: text("objective").notNull(),
  description: text("description").notNull(),
  facilitator: text("facilitator").default(""),
  dayId: text("day_id").notNull(),
  position: integer("position").notNull(),
  resources: json("resources").default([]),
  createdAt: timestamp("created_at").defaultNow(),
});

export const speakers = pgTable("speakers", {
  id: serial("id").primaryKey(),
  speakerId: text("speaker_id").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  status: text("status").notNull(),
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
});

export const insertAgendaItemSchema = createInsertSchema(agendaItems).omit({
  id: true,
  createdAt: true,
});

export const insertSpeakerSchema = createInsertSchema(speakers).omit({
  id: true,
});

export type InsertAgendaItem = z.infer<typeof insertAgendaItemSchema>;
export type AgendaItem = typeof agendaItems.$inferSelect;
export type InsertSpeaker = z.infer<typeof insertSpeakerSchema>;
export type Speaker = typeof speakers.$inferSelect;

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique(),
  password: text("password"),
  email: text("email").unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  profileImageUrl: text("profile_image_url"),
  googleId: text("google_id").unique(),
  displayName: text("display_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Session storage table for authentication
export const sessions = pgTable(
  "sessions",
  {
    sid: text("sid").primaryKey(),
    sess: json("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  firstName: true,
  lastName: true,
  profileImageUrl: true,
  googleId: true,
  displayName: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
