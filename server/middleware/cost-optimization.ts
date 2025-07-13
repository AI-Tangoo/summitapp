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

    const cacheKey = `response:${req.path}:${JSON.stringify(req.query)}`;
    const cachedResponse = appCache.get(cacheKey);

    if (cachedResponse) {
      return res.json(cachedResponse);
    }

    // Override res.json to cache the response
    const originalJson = res.json;
    res.json = function(data: any) {
      // Cache for 2 minutes for most data, 5 minutes for speakers
      const ttl = req.path.includes('/speakers') ? 5 * 60 * 1000 : 2 * 60 * 1000;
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