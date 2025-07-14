import type { Request, Response, NextFunction } from 'express';
import { appCache } from '../cache';
import { pool } from '../db';

// Advanced query optimization and connection management
let queryStats = {
  totalQueries: 0,
  slowQueries: 0,
  cachedQueries: 0,
  connectionTime: 0
};

// Database connection monitoring
export function monitorDatabaseConnections() {
  setInterval(() => {
    const stats = {
      total: pool.totalCount,
      idle: pool.idleCount,
      waiting: pool.waitingCount
    };
    
    if (stats.total > 1 || stats.waiting > 0) {
      console.warn(`🔍 DB Pool Warning: ${JSON.stringify(stats)}`);
    }
    
    // Log query performance stats
    if (queryStats.totalQueries > 0) {
      const slowPercentage = (queryStats.slowQueries / queryStats.totalQueries * 100).toFixed(1);
      const cacheHitRate = (queryStats.cachedQueries / queryStats.totalQueries * 100).toFixed(1);
      console.log(`📊 Query Stats: ${queryStats.totalQueries} total, ${slowPercentage}% slow, ${cacheHitRate}% cached`);
    }
  }, 60000); // Every minute
}

// Smart query caching middleware
export function smartQueryCache() {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Only cache specific expensive queries
    const expensiveEndpoints = [
      '/api/agenda',
      '/api/speakers',
      '/api/session-colors',
      '/api/users'
    ];
    
    // Skip caching for real-time data that needs immediate updates
    if (req.method !== 'GET' || 
        !expensiveEndpoints.some(ep => req.path.includes(ep)) ||
        req.path.includes('/comments') ||
        req.path.includes('/recent-comments') ||
        req.path.includes('/unread-comments')) {
      return next();
    }
    
    const cacheKey = `smart-query:${req.path}:${JSON.stringify(req.query)}:${req.user?.claims?.sub || 'anonymous'}`;
    const cached = appCache.get(cacheKey);
    
    if (cached) {
      queryStats.cachedQueries++;
      queryStats.totalQueries++;
      return res.json(cached);
    }
    
    const originalJson = res.json;
    res.json = function(data: any) {
      // Dynamic TTL based on data type and user role
      let ttl = 30000; // 30 seconds default
      
      if (req.path.includes('/session-colors')) ttl = 300000; // 5 minutes for colors
      if (req.path.includes('/users') && req.user?.role === 'viewer') ttl = 180000; // 3 minutes for user lists
      if (req.path.includes('/speakers')) ttl = 120000; // 2 minutes for speakers
      if (req.path.includes('/agenda')) ttl = 60000; // 1 minute for agenda
      
      appCache.set(cacheKey, data, ttl);
      queryStats.totalQueries++;
      return originalJson.call(this, data);
    };
    
    next();
  };
}

// Batch operations for expensive queries
const batchOperations = new Map<string, {
  promise: Promise<any>;
  timestamp: number;
}>();

export function batchSimilarQueries<T>(
  key: string, 
  operation: () => Promise<T>,
  maxAge: number = 5000
): Promise<T> {
  const existing = batchOperations.get(key);
  
  if (existing && (Date.now() - existing.timestamp) < maxAge) {
    return existing.promise;
  }
  
  const promise = operation().finally(() => {
    // Clean up after operation completes
    setTimeout(() => batchOperations.delete(key), maxAge);
  });
  
  batchOperations.set(key, {
    promise,
    timestamp: Date.now()
  });
  
  return promise;
}

// Query performance tracking
export function trackQueryPerformance() {
  return (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      queryStats.connectionTime += duration;
      
      if (duration > 500) {
        queryStats.slowQueries++;
        console.warn(`🐌 Slow query: ${req.method} ${req.path} took ${duration}ms`);
      }
    });
    
    next();
  };
}

// Graceful database shutdown
export function setupGracefulShutdown() {
  process.on('SIGTERM', async () => {
    console.log('🔄 Gracefully shutting down database connections...');
    await pool.end();
    process.exit(0);
  });
  
  process.on('SIGINT', async () => {
    console.log('🔄 Gracefully shutting down database connections...');
    await pool.end();
    process.exit(0);
  });
}

// Data pruning helpers
export async function autoDataPruning() {
  if (process.env.NODE_ENV !== 'production') return;
  
  // Run once daily in production
  setInterval(async () => {
    try {
      const { db } = await import('../db');
      const { lt } = await import('drizzle-orm');
      const { sessions } = await import('@shared/schema');
      
      // Clean up expired sessions older than 7 days
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      await db.delete(sessions).where(lt(sessions.expire, weekAgo));
      
      console.log('🧹 Completed automatic data pruning');
    } catch (error) {
      console.error('❌ Data pruning error:', error);
    }
  }, 24 * 60 * 60 * 1000); // Daily
}