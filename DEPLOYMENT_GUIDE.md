# Deployment Configuration Guide

## Critical Environment Variables for Production

### Required for Authentication
```bash
REPLIT_DOMAINS=your-production-domain.replit.app
SESSION_SECRET=your-secure-session-secret-here
ISSUER_URL=https://replit.com/oidc
REPL_ID=your-repl-id
```

### Required for Database
```bash
DATABASE_URL=your-neon-database-url
NODE_ENV=production
```

## Common Deployment Issues & Solutions

### 1. **Cache Invalidation Issues**
**Problem**: Changes to agenda items or speakers don't appear immediately in production
**Solution**: The production cache middleware has been updated to skip caching for dynamic data

**Fixed in this deployment:**
- `/api/agenda` endpoints skip response caching
- `/api/speakers` endpoints skip response caching  
- Server-side cache clearing added to all CRUD operations

### 2. **Authentication Issues**
**Problem**: Users get logged out or can't access certain features
**Solution**: Verify environment variables are correctly set in production

**Check these variables:**
- `REPLIT_DOMAINS` should match your production URL
- `SESSION_SECRET` should be set and secure
- User must be invited through the admin panel first

### 3. **Database Connection Issues**
**Problem**: Timeouts or connection errors in production
**Solution**: Production uses optimized connection pooling

**Current settings:**
- Max connections: 5
- Min connections: 1  
- Idle timeout: 30 seconds
- Connection warming enabled for autoscale

### 4. **Development vs Production Differences**

| Feature | Development | Production |
|---------|------------|------------|
| Caching | Disabled (no-cache headers) | Enabled for static data only |
| DB Connections | Simple queries | Optimized connection pooling |
| Auth Sessions | 2 days TTL | 2 days TTL (cost optimized) |
| Optimizations | Disabled | Full middleware stack |

## Testing the Deployment

1. **Test Authentication**:
   - Can you log in with your Replit account?
   - Do you see the correct user role and permissions?

2. **Test Data Updates**:
   - Create a new agenda item - does it appear immediately?
   - Edit a speaker profile - do changes show right away?
   - Delete an item - does it disappear immediately?

3. **Test Cache Behavior**:
   - Session colors should cache for 30 seconds
   - Agenda and speaker data should never cache
   - User data should not cache

## Troubleshooting Commands

```bash
# Check environment variables
echo $REPLIT_DOMAINS
echo $NODE_ENV
echo $DATABASE_URL

# Check if database is accessible
npm run db:push

# Check application health
curl https://your-domain.replit.app/health
```

## Critical Changes Made for Production Stability

### July 13, 2025 - Cache Synchronization Fix
- **Response Cache Middleware**: Updated to exclude agenda and speaker endpoints
- **Server-Side Cache Clearing**: Added to all CRUD operations  
- **TTL Reduction**: Reduced cache duration from 5 minutes to 30 seconds for safety
- **Real-Time Updates**: Ensured immediate consistency for all user-modified data

### Known Limitations
- Session TTL is reduced to 2 days for cost optimization
- Connection pooling limits concurrent users but improves stability
- Some static data caches for 30 seconds maximum

## Emergency Cache Clear
If data seems stuck, restart the application to clear all caches.