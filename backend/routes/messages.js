const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const mongoose = require('mongoose');

router.use(authMiddleware);

// Upload endpoint
router.post('/upload', upload.single('file'), messageController.uploadFile);

// Validation Middleware
const validateId = (paramName) => (req, res, next) => {
  const id = req.params[paramName];
  if (id && !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: `Invalid ${paramName}` });
  }
  next();
};

router.get('/room/:roomId', validateId('roomId'), messageController.getRoomMessages);
router.get('/conversation/:conversationId/messages', validateId('conversationId'), messageController.getConversationMessages);
router.get('/conversation/:conversationId', validateId('conversationId'), messageController.getConversation);
router.get('/dm/:userId', validateId('userId'), messageController.getDirectMessages);
router.post('/conversation', messageController.getOrCreateConversation);
router.post('/', messageController.saveMessage);
router.patch('/seen', messageController.markAsSeen);
router.patch('/delivered', messageController.markAsDelivered);
router.post('/:messageId/reaction', validateId('messageId'), messageController.toggleReaction);

module.exports = router;
