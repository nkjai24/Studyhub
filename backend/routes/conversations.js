const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const authMiddleware = require('../middleware/authMiddleware');
const mongoose = require('mongoose');

router.use(authMiddleware);

// Validation Middleware
const validateConversationId = (req, res, next) => {
  const { conversationId } = req.params;
  if (conversationId && !mongoose.Types.ObjectId.isValid(conversationId)) {
    return res.status(400).json({ success: false, message: 'Invalid conversation ID' });
  }
  next();
};

const validateRecipientId = (req, res, next) => {
  const { recipientId } = req.body;
  if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
    return res.status(400).json({ success: false, message: 'Valid recipientId is required' });
  }
  next();
};

router.post('/', validateRecipientId, messageController.getOrCreateConversation);
router.get('/:conversationId', validateConversationId, messageController.getConversation);

module.exports = router;
