// Aggressive cost optimization middleware for autoscale deployments

import type { Request, Response, NextFunction } from 'express';
import { appCache } from '../cache';
import { gzipSync } from 'zlib';

// Request batching for multiple similar operations
class RequestBatcher {
  private batches = new Map<string, { requests: any[], timer: NodeJS.Timeout }>();
  private readonly BATCH_SIZE = 5;
  private readonly BATCH_TIMEOUT = 100; // 100ms

  async batchSimilarRequests(key: string, operation: () => Promise<any>): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.batches.has(key)) {
        this.batches.set(key, { requests: [], timer: setTimeout(() => {
          this.processBatch(key);
        }, this.BATCH_TIMEOUT) });
      }

      const batch = this.batches.get(key)!;
      batch.requests.push({ resolve, reject, operation });

      if (batch.requests.length >= this.BATCH_SIZE) {
        clearTimeout(batch.timer);
        this.processBatch(key);
      }
    });
  }

  private async processBatch(key: string) {
    const batch = this.batches.get(key);
    if (!batch) return;

    this.batches.delete(key);
    
    try {
      // Execute first operation and share result with all requests
      const result = await batch.requests[0].operation();
      batch.requests.forEach(req => req.resolve(result));
    } catch (error) {
      batch.requests.forEach(req => req.reject(error));
    }
  }
}

export const requestBatcher = new RequestBatcher();

// Compression middleware to reduce bandwidth costs
export function compressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalJson = res.json;
    
    res.json = function(data: any) {
      // Only compress responses larger than 1KB
      const jsonString = JSON.stringify(data);
      if (jsonString.length > 1024 && req.headers['accept-encoding']?.includes('gzip')) {
        try {
          const compressed = gzipSync(jsonString);
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Type', 'application/json');
          return res.send(compressed);
        } catch (error) {
          // Fallback to uncompressed
          return originalJson.call(this, data);
        }
      }
      return originalJson.call(this, data);
    };
    
    next();
  };
}

// Pagination helper to reduce large query costs
export function paginationHelper(req: Request) {
  const page = parseInt(req.query.page as string) || 1;
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 100); // Max 100 items
  const offset = (page - 1) * limit;
  
  return { page, limit, offset };
}

// Smart caching with aggressive TTL for different data types
export function getOptimalCacheTTL(dataType: string): number {
  const cacheTTLs: Record<string, number> = {
    'users': 15 * 60 * 1000,          // 15 minutes (rarely changes)
    'speakers': 30 * 60 * 1000,       // 30 minutes (static most of time)
    'agenda': 10 * 60 * 1000,         // 10 minutes (changes during planning)
    'comments': 2 * 60 * 1000,        // 2 minutes (more dynamic)
    'notifications': 1 * 60 * 1000,   // 1 minute (very dynamic)
    'session-colors': 60 * 60 * 1000, // 1 hour (very static)
    'proposals': 5 * 60 * 1000,       // 5 minutes (moderate changes)
    'suggestions': 3 * 60 * 1000,     // 3 minutes (moderate changes)
  };
  
  return cacheTTLs[dataType] || 5 * 60 * 1000; // Default 5 minutes
}

// Request deduplication to prevent duplicate database calls
const pendingRequests = new Map<string, Promise<any>>();

export function deduplicateRequests(key: string, operation: () => Promise<any>): Promise<any> {
  if (pendingRequests.has(key)) {
    return pendingRequests.get(key)!;
  }
  
  const promise = operation().finally(() => {
    pendingRequests.delete(key);
  });
  
  pendingRequests.set(key, promise);
  return promise;
}

// Lazy loading helper for expensive operations
export function createLazyLoader<T>(operation: () => Promise<T>, cacheKey: string, ttl: number = 5 * 60 * 1000) {
  return async (): Promise<T> => {
    const cached = appCache.get<T>(cacheKey);
    if (cached) return cached;
    
    const result = await operation();
    appCache.set(cacheKey, result, ttl);
    return result;
  };
}

// Database connection warming for autoscale
export function warmDatabaseConnections() {
  setInterval(async () => {
    try {
      // Keep one connection warm with a lightweight query
      const { db } = await import('../db');
      await db.execute('SELECT 1');
    } catch (error) {
      // Ignore errors, this is just connection warming
    }
  }, 4 * 60 * 1000); // Every 4 minutes
}

// Smart response truncation for large datasets
export function truncateResponse(data: any[], maxItems: number = 100, req: Request): any {
  if (data.length <= maxItems) return data;
  
  const truncated = data.slice(0, maxItems);
  return {
    data: truncated,
    meta: {
      total: data.length,
      shown: maxItems,
      truncated: true,
      pagination: {
        hasMore: true,
        nextPage: `${req.path}?page=2&limit=${maxItems}`,
      }
    }
  };
}

// Conditional data loading based on user role
export function conditionalDataLoader(userRole: string) {
  const dataLimits: Record<string, number> = {
    'viewer': 25,
    'contributor': 50,
    'approver': 100,
    'admin': 200,
    'super_admin': -1, // No limit
  };
  
  return dataLimits[userRole] || 25;
}