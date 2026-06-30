const User = require('../models/User');

const XP_PER_LEVEL = 500;

/**
 * Award XP to a user and handle leveling up atomically
 * @param {string} userId 
 * @param {number} amount 
 * @param {string} reason
 * @returns {Promise<{xp: number, level: number, leveledUp: boolean}>}
 */
exports.awardXP = async (userId, amount, reason = 'Action') => {
  try {
    const user = await User.findById(userId);
    if (!user) return null;

    const oldXP = user.xp || 0;
    const oldLevel = user.level || 1;
    
    // Add XP and rankPoints
    user.xp = oldXP + amount;
    user.rankPoints = (user.rankPoints || 0) + amount;
    
    // Calculate new level
    const newLevel = Math.floor(user.xp / 500) + 1;
    const leveledUp = newLevel > oldLevel;
    user.level = newLevel;

    const updatedUser = await user.save();

    // Emit real-time XP gain socket event to user's room (supports multiple tabs)
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(`user-${userId}`).emit('xp:gained', {
          amount,
          reason,
          xp: updatedUser.xp,
          level: updatedUser.level,
          rankPoints: updatedUser.rankPoints
        });

        if (leveledUp) {
          io.to(`user-${userId}`).emit('xp:level-up', {
            level: updatedUser.level
          });
        }
      }
    } catch (socketErr) {
      // Sockets might not be initialized during server startup/migration
      console.warn('[Socket] Could not emit XP update:', socketErr.message);
    }

    return { xp: updatedUser.xp, level: updatedUser.level, leveledUp };
  } catch (err) {
    console.error('[XP Error] Failed to award XP:', err);
    return null;
  }
};

/**
 * Checks and updates the daily login streak of a user, awarding XP if it is a new day
 * @param {string} userId 
 * @returns {Promise<{streak: number, dailyAwarded: boolean}>}
 */
exports.checkDailyLogin = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) return null;

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
    
    if (!user.lastLogin) {
      // First login ever
      user.streak = 1;
      user.lastLogin = now;
      await user.save();
      
      // Award 25 XP
      await exports.awardXP(userId, 25, 'Daily Login');
      
      // Emit streak update
      try {
        const { getIo } = require('../socket');
        const io = getIo();
        if (io) {
          io.to(`user-${userId}`).emit('streak:updated', { streak: 1 });
        }
      } catch (err) {
        console.error('[Socket] Daily login streak socket error:', err.message);
      }
      return { streak: 1, dailyAwarded: true };
    }

    const lastLoginStr = new Date(user.lastLogin).toISOString().split('T')[0];
    if (todayStr === lastLoginStr) {
      // Already logged in today
      return { streak: user.streak || 1, dailyAwarded: false };
    }

    // Calculate difference in days
    const todayDate = new Date(todayStr);
    const lastLoginDate = new Date(lastLoginStr);
    const diffMs = todayDate.getTime() - lastLoginDate.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    let newStreak = 1;
    if (diffDays === 1) {
      // Consecutive day
      newStreak = (user.streak || 0) + 1;
    } else {
      // Broke the streak
      newStreak = 1;
    }

    user.streak = newStreak;
    user.lastLogin = now;
    await user.save();

    // Award 25 XP
    await exports.awardXP(userId, 25, 'Daily Login');

    // Emit streak update
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(`user-${userId}`).emit('streak:updated', { streak: newStreak });
      }
    } catch (err) {
      console.error('[Socket] Daily login streak socket error:', err.message);
    }

    return { streak: newStreak, dailyAwarded: true };
  } catch (err) {
    console.error('[Daily Login Error] Failed checking daily login:', err);
    return null;
  }
};

exports.awardAchievement = async (userId, achievement) => {
  try {
    const user = await User.findById(userId);
    if (!user) return null;

    // Check if already has it
    const hasIt = user.achievements.some(a => a.title === achievement.title);
    if (hasIt) return null;

    user.achievements.push({
      ...achievement,
      unlockedAt: new Date()
    });

    await user.save();

    // Emit achievement unlocked socket event
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(`user-${userId}`).emit('achievement:unlocked', achievement);
      }
    } catch (socketErr) {
      console.warn('[Socket] Could not emit achievement unlock:', socketErr.message);
    }

    return user.achievements;
  } catch (err) {
    console.error('[Achievement Error] Failed to award achievement:', err);
    return null;
  }
};
