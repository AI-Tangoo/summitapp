// Autoscale-specific optimizations for Replit deployments

import { appCache } from '../cache';

// Instance memory management for autoscale
class MemoryManager {
  private readonly MAX_CACHE_SIZE = 100; // MB
  private readonly CLEANUP_THRESHOLD = 0.8; // 80% memory usage

  monitor() {
    setInterval(() => {
      const memUsage = process.memoryUsage();
      const heapUsedMB = memUsage.heapUsed / 1024 / 1024;
      
      if (heapUsedMB > this.MAX_CACHE_SIZE * this.CLEANUP_THRESHOLD) {
        console.log(`Memory usage high (${heapUsedMB.toFixed(2)}MB), cleaning cache...`);
        this.aggressiveCleanup();
      }
    }, 30 * 1000); // Check every 30 seconds
  }

  private aggressiveCleanup() {
    // Clear less critical cache entries
    appCache.cleanup();
    
    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }
  }
}

export const memoryManager = new MemoryManager();

// Connection pooling optimization for autoscale
export function optimizeForAutoscale() {
  // Reduce connection timeouts for faster scaling
  process.env.PGCONNECT_TIMEOUT = '5000'; // 5 seconds
  process.env.PGCOMMAND_TIMEOUT = '10000'; // 10 seconds
  
  // Enable keep-alive to reuse connections
  process.env.PGKEEPALIVE = 'true';
  process.env.PGKEEPALIVEINITIALDELAYMS = '10000';
}

// Request prioritization for cost-sensitive operations
export enum RequestPriority {
  CRITICAL = 1,    // Auth, essential user operations
  HIGH = 2,        // Main app functionality
  MEDIUM = 3,      // Secondary features
  LOW = 4,         // Background operations, analytics
  BACKGROUND = 5   // Cleanup, maintenance
}

class RequestQueue {
  private queues = new Map<RequestPriority, Array<{ fn: Function; resolve: Function; reject: Function }>>();
  private processing = false;

  constructor() {
    // Initialize priority queues
    Object.values(RequestPriority).forEach(priority => {
      if (typeof priority === 'number') {
        this.queues.set(priority, []);
      }
    });
  }

  async enqueue<T>(fn: () => Promise<T>, priority: RequestPriority = RequestPriority.MEDIUM): Promise<T> {
    return new Promise((resolve, reject) => {
      const queue = this.queues.get(priority)!;
      queue.push({ fn, resolve, reject });
      
      if (!this.processing) {
        this.processQueues();
      }
    });
  }

  private async processQueues() {
    this.processing = true;
    
    // Process in priority order
    for (const priority of [RequestPriority.CRITICAL, RequestPriority.HIGH, RequestPriority.MEDIUM, RequestPriority.LOW, RequestPriority.BACKGROUND]) {
      const queue = this.queues.get(priority)!;
      
      while (queue.length > 0) {
        const { fn, resolve, reject } = queue.shift()!;
        
        try {
          const result = await fn();
          resolve(result);
        } catch (error) {
          reject(error);
        }
        
        // Add small delay between operations to prevent overwhelming
        if (priority >= RequestPriority.MEDIUM) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }
    }
    
    this.processing = false;
  }
}

export const requestQueue = new RequestQueue();

// Smart resource allocation based on instance load
export function adaptiveResourceAllocation() {
  const loadAverages = process.loadavg();
  const currentLoad = loadAverages[0]; // 1-minute average
  
  if (currentLoad > 1.5) {
    // High load - reduce cache TTL and limit concurrent operations
    return {
      cacheTTL: 2 * 60 * 1000,  // 2 minutes
      maxConcurrent: 3,
      compressionLevel: 1,      // Lower compression for faster processing
    };
  } else if (currentLoad > 0.8) {
    // Medium load - standard settings
    return {
      cacheTTL: 5 * 60 * 1000,  // 5 minutes
      maxConcurrent: 5,
      compressionLevel: 6,      // Standard compression
    };
  } else {
    // Low load - optimize for caching
    return {
      cacheTTL: 10 * 60 * 1000, // 10 minutes
      maxConcurrent: 8,
      compressionLevel: 9,      // Maximum compression
    };
  }
}

// Autoscale instance warming to prevent cold starts
export function maintainWarmInstance() {
  const warmupInterval = 4 * 60 * 1000; // 4 minutes
  
  setInterval(async () => {
    try {
      // Keep instance warm with minimal operations
      const timestamp = Date.now();
      appCache.set('warmup-ping', timestamp, 5 * 60 * 1000);
      
      // Minimal database operation to keep connections alive
      const { db } = await import('../db');
      await db.execute('SELECT 1 as warmup');
      
      console.log(`Instance warmed at ${new Date().toISOString()}`);
    } catch (error) {
      console.warn('Instance warming failed:', error);
    }
  }, warmupInterval);
}

// Dynamic scaling configuration
export function getDynamicLimits() {
  const memUsage = process.memoryUsage();
  const heapUsedMB = memUsage.heapUsed / 1024 / 1024;
  
  // Adjust limits based on current memory usage
  if (heapUsedMB > 80) {
    return {
      maxUsers: 10,
      maxSpeakers: 25,
      maxAgendaItems: 50,
      maxComments: 20,
    };
  } else if (heapUsedMB > 40) {
    return {
      maxUsers: 25,
      maxSpeakers: 50,
      maxAgendaItems: 100,
      maxComments: 50,
    };
  } else {
    return {
      maxUsers: 50,
      maxSpeakers: 100,
      maxAgendaItems: 200,
      maxComments: 100,
    };
  }
}

// Initialize autoscale optimizations - production only
export function initializeAutoscaleOptimizations() {
  if (process.env.NODE_ENV === 'production') {
    optimizeForAutoscale();
    memoryManager.monitor();
    maintainWarmInstance();
    console.log('Production autoscale optimizations initialized');
  } else {
    console.log('Development mode - autoscale optimizations disabled');
  }
}