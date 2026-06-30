const rateLimit = require('express-rate-limit');
const logger = require('../services/logger');

const createLimiter = (windowMs, max, message) => {
  return rateLimit({
    windowMs,
    max,
    handler: (req, res) => {
      logger.warn(`Rate limit exceeded for IP: ${req.ip} on route: ${req.originalUrl}`);
      res.status(429).json({ message });
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
};

// General API Limiter (100 requests per 15 mins)
const apiLimiter = createLimiter(
  15 * 60 * 1000, 
  100, 
  "Too many requests from this IP, please try again after 15 minutes"
);

// Auth Limiter (5 attempts per 15 mins)
const authLimiter = createLimiter(
  15 * 60 * 1000, 
  5, 
  "Too many login attempts, please try again after 15 minutes"
);

// Message Limiter (30 messages per minute)
const messageLimiter = createLimiter(
  1 * 60 * 1000, 
  30, 
  "You are sending messages too fast"
);

/**
 * AI Rate Limiter — 30 requests per user per hour.
 * User-keyed (not IP-keyed) via AIUsage MongoDB model.
 * Works correctly behind proxies and load balancers.
 */
const aiLimiter = async (req, res, next) => {
  // Must run after auth middleware — requires req.user
  if (!req.user) return next();

  try {
    const AIUsage = require('../models/AIUsage');
    const userId = req.user._id;
    const LIMIT = 30;
    const WINDOW_MS = 60 * 60 * 1000; // 1 hour

    // Round down to the current hour window
    const now = new Date();
    const windowStart = new Date(Math.floor(now.getTime() / WINDOW_MS) * WINDOW_MS);

    // Upsert: increment count atomically
    const usage = await AIUsage.findOneAndUpdate(
      { userId, windowStart },
      { $inc: { count: 1 }, $setOnInsert: { windowStart } },
      { upsert: true, new: true }
    );

    if (usage.count > LIMIT) {
      logger.warn(`AI rate limit exceeded for user: ${userId}`);
      return res.status(429).json({
        success: false,
        message: `AI request limit reached. You can make ${LIMIT} AI requests per hour. Try again in a few minutes.`
      });
    }

    // Attach remaining quota to response headers
    res.setHeader('X-AI-Requests-Used', usage.count);
    res.setHeader('X-AI-Requests-Limit', LIMIT);
    res.setHeader('X-AI-Requests-Remaining', Math.max(0, LIMIT - usage.count));
    next();
  } catch (err) {
    // Don't block requests if rate limit check itself fails
    logger.error(`AI rate limiter error: ${err.message}`);
    next();
  }
};

module.exports = {
  apiLimiter,
  authLimiter,
  messageLimiter,
  aiLimiter
};
