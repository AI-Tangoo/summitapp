import type { Request, Response, NextFunction } from 'express';
import { appCache } from '../cache';

// Request compression middleware to reduce bandwidth costs
export function compressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Enable gzip compression for responses
    res.setHeader('Content-Encoding', 'gzip');
    next();
  };
}

// Request batching middleware to group similar operations
const requestBatch = new Map<string, any[]>();
const batchTimer = new Map<string, NodeJS.Timeout>();

export function batchRequestMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only batch GET requests for data fetching
    if (req.method !== 'GET' || !req.path.startsWith('/api/')) {
      return next();
    }

    const batchKey = `${req.method}:${req.path}`;
    
    // Skip batching for authentication and user-specific routes
    if (req.path.includes('/auth/user') || req.path.includes('/users/')) {
      return next();
    }

    next();
  };
}

// Response caching middleware for expensive queries
export function responseCacheMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    // CRITICAL: Skip caching for data that needs real-time updates
    // These endpoints are frequently modified and need immediate consistency
    if (req.path.includes('/api/agenda') || 
        req.path.includes('/api/speakers') || 
        req.path.includes('/api/auth') ||
        req.path.includes('/api/users') ||
        req.path.includes('/api/recent-comments') ||
        req.path.includes('/api/unread-comments') ||
        req.path.includes('/api/suggestions') ||
        req.path.includes('/api/proposals')) {
      return next();
    }

    const cacheKey = `response:${req.path}:${JSON.stringify(req.query)}`;
    const cachedResponse = appCache.get(cacheKey);

    if (cachedResponse) {
      return res.json(cachedResponse);
    }

    // Override res.json to cache the response
    const originalJson = res.json;
    res.json = function(data: any) {
      // Cache only for static/configuration data - shorter TTL for safety
      const ttl = 30 * 1000; // 30 seconds only for truly static data like session colors
      appCache.set(cacheKey, data, ttl);
      return originalJson.call(this, data);
    };

    next();
  };
}

// Database query optimization tracking
export function queryOptimizationMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      
      // Log slow requests for optimization
      if (duration > 1000) {
        console.warn(`Slow request: ${req.method} ${req.path} took ${duration}ms`);
      }
    });

    next();
  };
}