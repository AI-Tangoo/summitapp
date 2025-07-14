import type { Request, Response, NextFunction } from 'express';
import { appCache } from '../cache';
import { pool } from '../db';

// Advanced cost monitoring and reporting
interface CostMetrics {
  queryCount: number;
  slowQueries: number;
  cacheHits: number;
  connectionTime: number;
  bandwidthSaved: number;
  lastReset: Date;
}

let costMetrics: CostMetrics = {
  queryCount: 0,
  slowQueries: 0,
  cacheHits: 0,
  connectionTime: 0,
  bandwidthSaved: 0,
  lastReset: new Date()
};

// Track costs by endpoint
const endpointCosts = new Map<string, {
  requests: number;
  totalTime: number;
  avgTime: number;
  cacheHitRate: number;
}>();

export function costTrackingMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    const endpoint = `${req.method} ${req.path}`;
    
    // Track original response size
    let originalSize = 0;
    const originalSend = res.send;
    const originalJson = res.json;
    
    res.send = function(data: any) {
      originalSize = Buffer.byteLength(data, 'utf8');
      return originalSend.call(this, data);
    };
    
    res.json = function(data: any) {
      originalSize = Buffer.byteLength(JSON.stringify(data), 'utf8');
      return originalJson.call(this, data);
    };
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      costMetrics.queryCount++;
      costMetrics.connectionTime += duration;
      
      if (duration > 500) {
        costMetrics.slowQueries++;
      }
      
      // Track compression savings
      const contentEncoding = res.getHeader('content-encoding');
      if (contentEncoding === 'gzip' || contentEncoding === 'br') {
        costMetrics.bandwidthSaved += originalSize * 0.6; // Estimate 60% compression
      }
      
      // Update endpoint metrics
      const endpointMetric = endpointCosts.get(endpoint) || {
        requests: 0,
        totalTime: 0,
        avgTime: 0,
        cacheHitRate: 0
      };
      
      endpointMetric.requests++;
      endpointMetric.totalTime += duration;
      endpointMetric.avgTime = endpointMetric.totalTime / endpointMetric.requests;
      
      endpointCosts.set(endpoint, endpointMetric);
    });
    
    next();
  };
}

export function getCostReport(): {
  overview: CostMetrics;
  topExpensiveEndpoints: Array<{endpoint: string; avgTime: number; requests: number}>;
  optimizations: {
    cacheEfficiency: number;
    slowQueryRate: number;
    bandwidthSavings: string;
    connectionEfficiency: number;
  };
} {
  const topExpensive = Array.from(endpointCosts.entries())
    .map(([endpoint, metrics]) => ({
      endpoint,
      avgTime: metrics.avgTime,
      requests: metrics.requests
    }))
    .sort((a, b) => b.avgTime - a.avgTime)
    .slice(0, 10);
  
  const cacheEfficiency = costMetrics.queryCount > 0 
    ? (costMetrics.cacheHits / costMetrics.queryCount * 100) 
    : 0;
    
  const slowQueryRate = costMetrics.queryCount > 0 
    ? (costMetrics.slowQueries / costMetrics.queryCount * 100) 
    : 0;
    
  const connectionStats = {
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount
  };
  
  const connectionEfficiency = connectionStats.total > 0 
    ? ((connectionStats.total - connectionStats.waiting) / connectionStats.total * 100)
    : 100;
  
  return {
    overview: costMetrics,
    topExpensiveEndpoints: topExpensive,
    optimizations: {
      cacheEfficiency: Math.round(cacheEfficiency * 100) / 100,
      slowQueryRate: Math.round(slowQueryRate * 100) / 100,
      bandwidthSavings: `${Math.round(costMetrics.bandwidthSaved / 1024)}KB`,
      connectionEfficiency: Math.round(connectionEfficiency * 100) / 100
    }
  };
}

export function resetCostMetrics() {
  costMetrics = {
    queryCount: 0,
    slowQueries: 0,
    cacheHits: 0,
    connectionTime: 0,
    bandwidthSaved: 0,
    lastReset: new Date()
  };
  endpointCosts.clear();
}

// Middleware to track cache hits
export function cachingMetricsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalJson = res.json;
    
    res.json = function(data: any) {
      // Check if this response came from cache
      const cacheKey = `smart-query:${req.path}:${JSON.stringify(req.query)}:${req.user?.claims?.sub || 'anonymous'}`;
      if (appCache.get(cacheKey)) {
        costMetrics.cacheHits++;
      }
      
      return originalJson.call(this, data);
    };
    
    next();
  };
}

// Hourly cost optimization report
export function startCostMonitoring() {
  setInterval(() => {
    const report = getCostReport();
    console.log('📊 COST OPTIMIZATION REPORT:');
    console.log(`   Queries: ${report.overview.queryCount}, Cache Hit Rate: ${report.optimizations.cacheEfficiency}%`);
    console.log(`   Slow Queries: ${report.optimizations.slowQueryRate}%, Bandwidth Saved: ${report.optimizations.bandwidthSavings}`);
    console.log(`   Connection Efficiency: ${report.optimizations.connectionEfficiency}%`);
    
    if (report.topExpensiveEndpoints.length > 0) {
      console.log('   Top Expensive Endpoints:');
      report.topExpensiveEndpoints.slice(0, 3).forEach(ep => {
        console.log(`     ${ep.endpoint}: ${ep.avgTime}ms avg (${ep.requests} requests)`);
      });
    }
  }, 60 * 60 * 1000); // Every hour
}