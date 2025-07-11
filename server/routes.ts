import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertAgendaItemSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Agenda API routes
  app.get("/api/agenda", async (req, res) => {
    try {
      const items = await storage.getAgendaItems();
      res.json(items);
    } catch (error) {
      console.log(`Error getting agenda items: ${error}`);
      res.status(500).json({ error: "Failed to get agenda items" });
    }
  });

  app.get("/api/agenda/day/:dayId", async (req, res) => {
    try {
      const { dayId } = req.params;
      const items = await storage.getAgendaItemsByDay(dayId);
      res.json(items);
    } catch (error) {
      console.log(`Error getting agenda items for day: ${error}`);
      res.status(500).json({ error: "Failed to get agenda items" });
    }
  });

  app.post("/api/agenda", async (req, res) => {
    try {
      const validatedData = insertAgendaItemSchema.parse(req.body);
      const item = await storage.createAgendaItem(validatedData);
      res.status(201).json(item);
    } catch (error) {
      console.log(`Error creating agenda item: ${error}`);
      res.status(400).json({ error: "Failed to create agenda item" });
    }
  });

  app.put("/api/agenda/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertAgendaItemSchema.partial().parse(req.body);
      const item = await storage.updateAgendaItem(parseInt(id), validatedData);
      res.json(item);
    } catch (error) {
      console.log(`Error updating agenda item: ${error}`);
      res.status(400).json({ error: "Failed to update agenda item" });
    }
  });

  app.delete("/api/agenda/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteAgendaItem(parseInt(id));
      res.status(204).send();
    } catch (error) {
      console.log(`Error deleting agenda item: ${error}`);
      res.status(500).json({ error: "Failed to delete agenda item" });
    }
  });

  app.put("/api/agenda/:id/position", async (req, res) => {
    try {
      const { id } = req.params;
      const { position } = req.body;
      await storage.updateAgendaItemPosition(parseInt(id), position);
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

  const httpServer = createServer(app);
  return httpServer;
}
