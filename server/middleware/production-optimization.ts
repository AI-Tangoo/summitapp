// Production-specific optimizations for maximum cost savings

import { Request, Response, NextFunction } from 'express';

// Static asset optimization
export function staticAssetOptimization() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Set aggressive caching headers for static assets
    if (req.url.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot)$/)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // 1 year
      res.setHeader('ETag', 'strong'); // Enable strong ETags
    } else if (req.url.match(/\.(html)$/)) {
      res.setHeader('Cache-Control', 'public, max-age=300'); // 5 minutes for HTML
    }
    next();
  };
}

// Response size optimization
export function responseSizeOptimization() {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalJson = res.json;
    
    res.json = function(data: any) {
      // Remove null/undefined fields to reduce payload size
      const optimized = JSON.parse(JSON.stringify(data, (key, value) => {
        return value === null || value === undefined ? undefined : value;
      }));
      
      // Add compression hints
      if (req.headers['accept-encoding']?.includes('br')) {
        res.setHeader('Content-Encoding', 'br');
      } else if (req.headers['accept-encoding']?.includes('gzip')) {
        res.setHeader('Content-Encoding', 'gzip');
      }
      
      return originalJson.call(this, optimized);
    };
    
    next();
  };
}

// Request rate limiting for cost control
const requestCounts = new Map<string, { count: number; resetTime: number }>();

export function smartRateLimit() {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIP = req.ip || 'unknown';
    const now = Date.now();
    const windowMs = 60 * 1000; // 1 minute window
    const maxRequests = 100; // Max 100 requests per minute per IP
    
    const clientData = requestCounts.get(clientIP) || { count: 0, resetTime: now + windowMs };
    
    // Reset counter if window has passed
    if (now > clientData.resetTime) {
      clientData.count = 0;
      clientData.resetTime = now + windowMs;
    }
    
    clientData.count++;
    requestCounts.set(clientIP, clientData);
    
    // Block if rate limit exceeded
    if (clientData.count > maxRequests) {
      return res.status(429).json({ 
        error: 'Rate limit exceeded',
        retryAfter: Math.ceil((clientData.resetTime - now) / 1000)
      });
    }
    
    next();
  };
}

// Health check endpoint for autoscale monitoring
export function healthCheckEndpoint() {
  return (req: Request, res: Response) => {
    const memUsage = process.memoryUsage();
    const uptime = process.uptime();
    
    const health = {
      status: 'healthy',
      uptime: Math.floor(uptime),
      memory: {
        used: Math.round(memUsage.heapUsed / 1024 / 1024),
        total: Math.round(memUsage.heapTotal / 1024 / 1024)
      },
      timestamp: new Date().toISOString()
    };
    
    res.json(health);
  };
}

// Minimal CPU-intensive operations
export function cpuOptimization() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Skip complex operations for certain routes
    if (req.path.includes('/api/health') || req.path.includes('/favicon.ico')) {
      return next();
    }
    
    // Add process priority for critical requests
    if (req.path.includes('/api/auth/') || req.path.includes('/api/users/')) {
      process.nextTick(next);
    } else {
      setImmediate(next);
    }
  };
}

// Database query optimization for production
export function productionQueryOptimization() {
  const queryCache = new Map<string, { result: any; timestamp: number; ttl: number }>();
  
  return async (queryKey: string, queryFn: () => Promise<any>, ttlMs: number = 5 * 60 * 1000) => {
    const cached = queryCache.get(queryKey);
    const now = Date.now();
    
    // Return cached result if still valid
    if (cached && (now - cached.timestamp) < cached.ttl) {
      return cached.result;
    }
    
    // Execute query
    const result = await queryFn();
    
    // Cache result
    queryCache.set(queryKey, {
      result,
      timestamp: now,
      ttl: ttlMs
    });
    
    // Cleanup old cache entries periodically
    if (queryCache.size > 1000) {
      const cutoff = now - (30 * 60 * 1000); // 30 minutes
      for (const [key, value] of queryCache.entries()) {
        if (value.timestamp < cutoff) {
          queryCache.delete(key);
        }
      }
    }
    
    return result;
  };
}

// Environment-specific optimizations
export function environmentOptimizations() {
  if (process.env.NODE_ENV === 'production') {
    // Production optimizations
    process.env.NODE_OPTIONS = '--max-old-space-size=256'; // Limit memory
    process.env.UV_THREADPOOL_SIZE = '4'; // Limit thread pool
    
    // Disable development features
    console.log = () => {}; // Disable console.log in production
    console.warn = () => {}; // Keep only errors
  }
}

// Initialize production optimizations
export function initializeProductionOptimizations() {
  environmentOptimizations();
  
  // Setup process monitoring
  process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    // Graceful shutdown instead of crash
    process.exit(1);
  });
  
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection:', reason);
    // Log but don't exit for promise rejections
  });
}