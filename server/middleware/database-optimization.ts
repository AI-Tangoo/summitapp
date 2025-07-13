// Database optimization utilities for cost reduction

import { pool } from '../db';

// Monitor database connections to prevent overspending
export function monitorDatabaseConnections() {
  setInterval(() => {
    console.log(`Database pool stats: {
      total: ${pool.totalCount},
      idle: ${pool.idleCount},
      waiting: ${pool.waitingCount}
    }`);
    
    // Warn if too many connections are being used
    if (pool.totalCount > 3) {
      console.warn('High database connection usage detected - potential cost impact');
    }
  }, 60000); // Check every minute
}

// Graceful database connection cleanup
export function setupGracefulShutdown() {
  process.on('SIGTERM', async () => {
    console.log('Received SIGTERM, gracefully closing database connections...');
    await pool.end();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    console.log('Received SIGINT, gracefully closing database connections...');
    await pool.end();
    process.exit(0);
  });
}

// Database query performance tracking
export class QueryTracker {
  private static queries: Array<{ query: string; duration: number; timestamp: Date }> = [];
  
  static trackQuery(query: string, duration: number) {
    this.queries.push({
      query: query.substring(0, 100), // Truncate for storage
      duration,
      timestamp: new Date()
    });
    
    // Keep only last 100 queries to prevent memory issues
    if (this.queries.length > 100) {
      this.queries = this.queries.slice(-100);
    }
    
    // Log expensive queries
    if (duration > 500) {
      console.warn(`Expensive query detected: ${query.substring(0, 50)}... took ${duration}ms`);
    }
  }
  
  static getSlowQueries(threshold: number = 200) {
    return this.queries.filter(q => q.duration > threshold);
  }
  
  static getAverageQueryTime() {
    if (this.queries.length === 0) return 0;
    const total = this.queries.reduce((sum, q) => sum + q.duration, 0);
    return total / this.queries.length;
  }
}