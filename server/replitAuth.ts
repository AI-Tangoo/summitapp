import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";

if (!process.env.REPLIT_DOMAINS) {
  throw new Error("Environment variable REPLIT_DOMAINS not provided");
}

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

export function getSession() {
  // Reduced session TTL to decrease database storage costs
  const sessionTtl = 2 * 24 * 60 * 60 * 1000; // 2 days instead of 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
    // Cost optimization: Clean up expired sessions more frequently
    pruneSessionInterval: 60 * 15, // 15 minutes instead of default 1 hour
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      // DEPLOYMENT FIX: Only require secure cookies in production with HTTPS
      secure: process.env.NODE_ENV === 'production',
      // Allow cross-site cookies for Replit domains
      sameSite: process.env.NODE_ENV === 'production' ? 'lax' : 'none',
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(
  claims: any,
  inviteToken?: string,
): Promise<boolean> {
  try {
    const email = claims["email"];
    if (!email) {
      console.log(`No email found in claims for user ${claims["sub"]}`);
      return false;
    }

    // Check if user already exists by email (primary lookup)
    const existingUser = await storage.getUserByEmail(email);
    
    console.log(`Looking up user by email ${email}:`, existingUser ? 'Found' : 'Not found');
    
    // If user exists, they are authorized (preserve their existing role and access)
    if (existingUser) {
      console.log(`Existing user ${email} has role: ${existingUser.role}, status: ${existingUser.status}`);
      
      // CRITICAL FIX: Auto-activate users who were created directly but are still pending
      if (existingUser.status === 'pending') {
        console.log(`🔄 Auto-activating pending user ${email} on first sign-in`);
        await storage.updateUserStatus(existingUser.id, 'active');
      }
      
      // Update their profile info and sync their Replit ID
      await storage.updateExistingUserWithReplitId(
        existingUser.id,
        claims["sub"],
        claims["first_name"],
        claims["last_name"],
        claims["profile_image_url"]
      );
      return true; // Existing user authorized
    }
    
    // If user doesn't exist and no invite token, reject authentication
    if (!inviteToken) {
      console.log(`New user ${email} attempted login without invite token`);
      return false; // New user not authorized without invite
    }

    // New user with invite token - validate and create
    const invite = await storage.validateInviteLink(inviteToken);
    if (!invite) {
      console.log(`Invalid invite token for user ${email}`);
      return false; // Invalid invite token
    }

    console.log(`Creating new user ${email} with role: ${invite.role}`);

    // Create new user with invite role
    await storage.upsertUser({
      id: claims["sub"],
      email: email,
      firstName: claims["first_name"],
      lastName: claims["last_name"],
      profileImageUrl: claims["profile_image_url"],
      role: invite.role,
      invitedBy: invite.createdBy,
    });
    
    // Mark invite as used
    await storage.markInviteAsUsed(inviteToken, claims["sub"]);
    
    return true; // New user authorized
  } catch (error) {
    console.error(`Error in upsertUser:`, error);
    return false;
  }
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback,
    req?: any
  ) => {
    const user = {};
    updateUserSession(user, tokens);
    
    try {
      // Check for invite token in session storage (passed via query param)
      const inviteToken = req?.query?.invite_token || req?.session?.invite_token;
      const claims = tokens.claims();
      
      console.log(`Authentication attempt for user: ${claims?.email} (Replit ID: ${claims?.sub})`);
      
      const isAuthorized = await upsertUser(claims, inviteToken);
      
      // Clear invite token from session
      if (req?.session?.invite_token) {
        delete req.session.invite_token;
      }
      
      if (!isAuthorized) {
        console.log(`Access denied for user: ${claims?.sub} (${claims?.email})`);
        // User not authorized - reject authentication
        verified(new Error("Access denied. You must be invited by an administrator to access this system."), false);
        return;
      }
      
      console.log(`Access granted for user: ${claims?.sub} (${claims?.email})`);
      verified(null, user);
    } catch (error) {
      console.error('Authentication error:', error);
      verified(error, false);
    }
  };

  for (const domain of process.env
    .REPLIT_DOMAINS!.split(",")) {
    const strategy = new Strategy(
      {
        name: `replitauth:${domain}`,
        config,
        scope: "openid email profile offline_access",
        callbackURL: `https://${domain}/api/callback`,
      },
      verify,
    );
    passport.use(strategy);
  }

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", (req, res, next) => {
    // Store invite token in session if provided
    if (req.query.invite_token) {
      req.session.invite_token = req.query.invite_token;
    }
    
    // Store return URL for redirect after authentication
    if (req.query.returnTo) {
      req.session.returnTo = req.query.returnTo;
      console.log('Storing returnTo in session:', req.query.returnTo);
    }
    
    console.log('Login attempt for hostname:', req.hostname);
    console.log('Available strategies:', passport._strategies ? Object.keys(passport._strategies) : 'none');
    
    // DEPLOYMENT FIX: More flexible strategy matching
    let strategyName = `replitauth:${req.hostname}`;
    if (!passport._strategy(strategyName)) {
      // Fallback: try the first available replit strategy
      const availableStrategies = Object.keys(passport._strategies || {});
      const replitStrategy = availableStrategies.find(s => s.startsWith('replitauth:'));
      if (replitStrategy) {
        console.log(`Fallback: using strategy ${replitStrategy} instead of ${strategyName}`);
        strategyName = replitStrategy;
      } else {
        console.error('No Replit authentication strategy found!');
        return res.status(500).json({ error: 'Authentication not configured' });
      }
    }
    
    // Create state parameter that includes returnTo information
    const state = req.query.returnTo ? JSON.stringify({ returnTo: req.query.returnTo }) : undefined;
    
    passport.authenticate(strategyName, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
      state: state,
    })(req, res, next);
  });

  app.get("/api/callback", (req, res, next) => {
    console.log('Callback hit for hostname:', req.hostname);
    console.log('Available strategies:', passport._strategies ? Object.keys(passport._strategies) : 'none');
    
    // Extract returnTo from state parameter
    let returnTo = null;
    if (req.query.state) {
      try {
        const state = JSON.parse(req.query.state as string);
        returnTo = state.returnTo;
        console.log('Extracted returnTo from state:', returnTo);
      } catch (e) {
        console.log('Could not parse state parameter:', req.query.state);
      }
    }
    
    // Also check session as fallback
    if (!returnTo && req.session.returnTo) {
      returnTo = req.session.returnTo;
      console.log('Using returnTo from session as fallback:', returnTo);
    }
    
    // DEPLOYMENT FIX: Try to find matching strategy more flexibly
    let strategyName = `replitauth:${req.hostname}`;
    if (!passport._strategy(strategyName)) {
      // Fallback: try the first available replit strategy
      const availableStrategies = Object.keys(passport._strategies || {});
      const replitStrategy = availableStrategies.find(s => s.startsWith('replitauth:'));
      if (replitStrategy) {
        console.log(`Fallback: using strategy ${replitStrategy} instead of ${strategyName}`);
        strategyName = replitStrategy;
      }
    }
    
    passport.authenticate(strategyName, (err: any, user: any, info: any) => {
      console.log('Authentication callback result:', { err: !!err, user: !!user, info });
      
      if (err) {
        console.log('Authentication error:', err);
        console.log('Error details:', err.message || err);
        return res.redirect("/access-denied?reason=auth_error");
      }
      
      if (!user) {
        console.log('No user returned from authentication');
        return res.redirect("/access-denied?reason=no_user");
      }
      
      // Authentication successful
      req.logIn(user, (loginErr) => {
        if (loginErr) {
          console.log('Login error:', loginErr);
          return res.redirect("/access-denied?reason=login_error");
        }
        
        // Clear any returnTo from session
        if (req.session.returnTo) {
          delete req.session.returnTo;
        }
        
        if (returnTo) {
          console.log('Login successful, redirecting to:', returnTo);
          return res.redirect(returnTo);
        }
        
        console.log('Login successful, redirecting to home');
        return res.redirect("/");
      });
    })(req, res, next);
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated() || !user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    return next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
};

// Role-based authorization middleware
export function requireRole(roles: string[]) {
  return async (req: any, res: any, next: any) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.claims.sub;
    const user = await storage.getUser(userId);
    
    if (!user || !roles.includes(user.role) || user.status !== 'active') {
      return res.status(403).json({ message: "Forbidden: Insufficient permissions or account not active" });
    }

    req.currentUser = user;
    next();
  };
}

// Permission helper functions
export function canManageUsers(role: string): boolean {
  return ['super_admin', 'admin'].includes(role);
}

export function canApproveProposals(role: string): boolean {
  return ['super_admin', 'admin', 'approver'].includes(role);
}

export function canMakeProposals(role: string): boolean {
  return ['super_admin', 'admin', 'approver', 'contributor'].includes(role);
}

export function canMakeSuggestions(role: string): boolean {
  return role === 'contributor';
}

export function canViewContent(role: string): boolean {
  return ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes(role);
}