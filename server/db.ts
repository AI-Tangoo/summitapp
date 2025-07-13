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

// Optimized connection pool to reduce database costs
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 5, // Limit max connections to reduce costs
  min: 1, // Keep minimum connections for performance
  idleTimeoutMillis: 30000, // Close idle connections after 30s
  connectionTimeoutMillis: 10000 // Timeout new connections after 10s
});
export const db = drizzle({ client: pool, schema });