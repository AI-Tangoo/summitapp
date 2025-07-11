import { pgTable, text, serial, integer, boolean, timestamp, json, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const agendaItems = pgTable("agenda_items", {
  id: serial("id").primaryKey(),
  itemId: text("item_id").notNull().unique(),
  title: text("title").notNull(),
  duration: integer("duration").notNull(),
  startTime: text("start_time"), // Format: "HH:MM" or "YYYY-MM-DD HH:MM"
  endTime: text("end_time"), // Format: "HH:MM" or "YYYY-MM-DD HH:MM"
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
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
