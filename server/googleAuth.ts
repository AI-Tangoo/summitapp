import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";

// Google OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL || "http://localhost:5000/auth/google/callback";

if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
  console.warn("Google OAuth credentials not provided. Google SSO will not be available.");
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: true,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  
  return session({
    secret: process.env.SESSION_SECRET || "your-secret-key-here",
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: sessionTtl,
    },
  });
}

export async function setupGoogleAuth(app: Express) {
  // Trust proxy for secure cookies in production
  app.set("trust proxy", 1);
  
  // Session middleware
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  // Passport serialization
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });

  // Google OAuth Strategy
  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: GOOGLE_CALLBACK_URL
    }, async (accessToken, refreshToken, profile, done) => {
      try {
        // Extract user info from Google profile
        const googleUser = {
          googleId: profile.id,
          email: profile.emails?.[0]?.value || '',
          firstName: profile.name?.givenName || '',
          lastName: profile.name?.familyName || '',
          profileImageUrl: profile.photos?.[0]?.value || '',
          displayName: profile.displayName || ''
        };

        // Security Validation: Check if email domain is @tangoomedia.com
        if (!googleUser.email.endsWith('@tangoomedia.com')) {
          return done(new Error('Unauthorized: Only @tangoomedia.com email addresses are allowed'), null);
        }

        // Check if user exists by email
        let user = await storage.getUserByEmail(googleUser.email);
        
        if (!user) {
          // Create new user
          user = await storage.createUser({
            email: googleUser.email,
            firstName: googleUser.firstName,
            lastName: googleUser.lastName,
            profileImageUrl: googleUser.profileImageUrl,
            googleId: googleUser.googleId,
            displayName: googleUser.displayName
          });
        } else {
          // Update existing user with Google info
          user = await storage.updateUser(user.id, {
            googleId: googleUser.googleId,
            profileImageUrl: googleUser.profileImageUrl || user.profileImageUrl,
            displayName: googleUser.displayName || user.displayName
          });
        }

        return done(null, user);
      } catch (error) {
        return done(error, null);
      }
    }));

    // Google OAuth routes
    app.get("/auth/google", 
      passport.authenticate("google", { scope: ["profile", "email"] })
    );

    app.get("/auth/google/callback",
      passport.authenticate("google", { failureRedirect: "/login" }),
      (req, res) => {
        // Successful authentication, redirect to dashboard
        res.redirect("/");
      }
    );
  } else {
    // Handle missing credentials
    app.get("/auth/google", (req, res) => {
      res.status(500).json({ 
        error: "Google OAuth not configured",
        message: "Google OAuth credentials are required but not provided" 
      });
    });

    app.get("/auth/google/callback", (req, res) => {
      res.status(500).json({ 
        error: "Google OAuth not configured",
        message: "Google OAuth credentials are required but not provided" 
      });
    });
  }

  // Logout route
  app.get("/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Error logging out" });
      }
      res.redirect("/");
    });
  });

  // Get current user route
  app.get("/api/auth/user", (req, res) => {
    if (req.isAuthenticated()) {
      res.json(req.user);
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });
}

// Authentication middleware
export const requireAuth: RequestHandler = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Authentication required" });
};