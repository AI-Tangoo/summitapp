import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertAgendaItemSchema, insertSpeakerSchema } from "@shared/schema";
import { setupGoogleAuth, requireAuth } from "./googleAuth";

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup Google OAuth authentication
  await setupGoogleAuth(app);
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

  // Speaker API routes
  app.get("/api/speakers", async (req, res) => {
    try {
      const speakers = await storage.getSpeakers();
      res.json(speakers);
    } catch (error) {
      console.log(`Error getting speakers: ${error}`);
      res.status(500).json({ error: "Failed to get speakers" });
    }
  });

  app.get("/api/speakers/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const speaker = await storage.getSpeaker(parseInt(id));
      if (!speaker) {
        return res.status(404).json({ error: "Speaker not found" });
      }
      res.json(speaker);
    } catch (error) {
      console.log(`Error getting speaker: ${error}`);
      res.status(500).json({ error: "Failed to get speaker" });
    }
  });

  app.post("/api/speakers", async (req, res) => {
    try {
      const validatedData = insertSpeakerSchema.parse(req.body);
      const speaker = await storage.createSpeaker(validatedData);
      res.status(201).json(speaker);
    } catch (error) {
      console.log(`Error creating speaker: ${error}`);
      res.status(400).json({ error: "Failed to create speaker" });
    }
  });

  app.put("/api/speakers/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertSpeakerSchema.partial().parse(req.body);
      const speaker = await storage.updateSpeaker(parseInt(id), validatedData);
      res.json(speaker);
    } catch (error) {
      console.log(`Error updating speaker: ${error}`);
      res.status(400).json({ error: "Failed to update speaker" });
    }
  });

  app.delete("/api/speakers/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteSpeaker(parseInt(id));
      res.status(204).send();
    } catch (error) {
      console.log(`Error deleting speaker: ${error}`);
      res.status(500).json({ error: "Failed to delete speaker" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
