import { users, agendaItems, type User, type InsertUser, type AgendaItem, type InsertAgendaItem } from "@shared/schema";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  // Agenda management
  getAgendaItems(): Promise<AgendaItem[]>;
  getAgendaItemsByDay(dayId: string): Promise<AgendaItem[]>;
  createAgendaItem(item: InsertAgendaItem): Promise<AgendaItem>;
  updateAgendaItem(id: number, item: Partial<InsertAgendaItem>): Promise<AgendaItem>;
  deleteAgendaItem(id: number): Promise<void>;
  updateAgendaItemPosition(id: number, position: number): Promise<void>;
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
}

export const storage = new DatabaseStorage();
