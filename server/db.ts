import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// AGGRESSIVE COST OPTIMIZATION: Ultra-minimal connection pool
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 2, // REDUCED: Maximum 2 connections to minimize costs
  min: 0, // REDUCED: No persistent connections when idle
  idleTimeoutMillis: 15000, // REDUCED: Close idle connections after 15s
  connectionTimeoutMillis: 8000, // REDUCED: Faster timeout for new connections
  // COST OPTIMIZATION: Additional pool settings
  acquireTimeoutMillis: 5000, // Faster acquisition timeout
  keepAlive: false, // Disable keepalive to save bandwidth
});
export const db = drizzle({ client: pool, schema });