const User = require('../models/User');

const MAX_ACTIVITIES = 15;

/**
 * Append an activity entry to a user's activity feed.
 * Older entries beyond MAX_ACTIVITIES are automatically trimmed.
 * @param {string} userId
 * @param {string} description - Human-readable description of what happened
 */
exports.logUserActivity = async (userId, description) => {
  try {
    await User.findByIdAndUpdate(userId, {
      $push: {
        activities: {
          $each: [{ description, timestamp: new Date() }],
          $slice: -MAX_ACTIVITIES,  // Keep only the 15 most recent
          $position: 0             // Insert at the front
        }
      }
    });
  } catch (err) {
    console.error('[Activity] Failed to log activity:', err.message);
  }
};
