const express = require('express');
const router = express.Router();
const meetingController = require('../controllers/meetingController');
const authMiddleware = require('../middleware/authMiddleware');

router.use((req, res, next) => {
  console.log(`[MEETING ROUTE HIT] ${req.method} ${req.originalUrl}`);
  next();
});

const logPostAuth = (req, res, next) => {
  console.log(`[MEETING AUTHENTICATED] User: ${req.user ? `${req.user.displayName} (${req.user.id})` : 'unknown'}`);
  next();
};

// Create meeting
router.post('/create', authMiddleware, logPostAuth, meetingController.createMeeting);

// Verify meeting password
router.post('/verify', authMiddleware, logPostAuth, meetingController.verifyPassword);

// Get meeting by code (public details)
router.delete('/:code/end', authMiddleware, logPostAuth, meetingController.endMeeting);
router.get('/:code', authMiddleware, logPostAuth, meetingController.getMeetingByCode);

// Get meeting analytics
router.get('/:code/analytics', authMiddleware, logPostAuth, meetingController.getMeetingAnalytics);

// Join meeting (handle participants/waiting room)
router.post('/:code/join', authMiddleware, logPostAuth, meetingController.joinMeeting);

module.exports = router;
