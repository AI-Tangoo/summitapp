import { users, agendaItems, speakers, type User, type InsertUser, type AgendaItem, type InsertAgendaItem, type Speaker, type InsertSpeaker } from "@shared/schema";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User>;
  // Agenda management
  getAgendaItems(): Promise<AgendaItem[]>;
  getAgendaItemsByDay(dayId: string): Promise<AgendaItem[]>;
  createAgendaItem(item: InsertAgendaItem): Promise<AgendaItem>;
  updateAgendaItem(id: number, item: Partial<InsertAgendaItem>): Promise<AgendaItem>;
  deleteAgendaItem(id: number): Promise<void>;
  updateAgendaItemPosition(id: number, position: number): Promise<void>;
  // Speaker management
  getSpeakers(): Promise<Speaker[]>;
  getSpeaker(id: number): Promise<Speaker | undefined>;
  createSpeaker(speaker: InsertSpeaker): Promise<Speaker>;
  updateSpeaker(id: number, speaker: Partial<InsertSpeaker>): Promise<Speaker>;
  deleteSpeaker(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const { db } = await import("./db");
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async updateUser(id: number, updateData: Partial<InsertUser>): Promise<User> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const [user] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async getAgendaItems(): Promise<AgendaItem[]> {
    const { db } = await import("./db");
    const { asc } = await import("drizzle-orm");
    return await db.select().from(agendaItems).orderBy(asc(agendaItems.position));
  }

  async getAgendaItemsByDay(dayId: string): Promise<AgendaItem[]> {
    const { db } = await import("./db");
    const { eq, asc } = await import("drizzle-orm");
    return await db.select().from(agendaItems).where(eq(agendaItems.dayId, dayId)).orderBy(asc(agendaItems.position));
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

  // Speaker management methods
  async getSpeakers(): Promise<Speaker[]> {
    const { db } = await import("./db");
    const { asc } = await import("drizzle-orm");
    return await db.select().from(speakers).orderBy(asc(speakers.name));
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
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    await db.delete(speakers).where(eq(speakers.id, id));
  }
}

export const storage = new DatabaseStorage();
