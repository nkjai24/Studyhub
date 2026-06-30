const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const mongoose = require('mongoose');
const { uploadToCloudinary } = require('../utils/cloudinary');


exports.getRoomMessages = async (req, res) => {
  try {
    const { roomId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      return res.status(200).json({ success: true, messages: [] });
    }
    const messages = await Message.find({ roomId: roomId })
      .populate('senderId', 'displayName avatarUrl')
      .populate('replyTo')
      .sort({ createdAt: 1 });

    const processedMessages = messages.map(msg => {
      const obj = msg.toObject();
      if (!obj.senderId) obj.senderName = "Unknown User";
      return obj;
    });

    res.status(200).json({ success: true, messages: processedMessages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const messages = await Message.find({ conversationId })
      .populate('senderId', 'displayName avatarUrl')
      .populate('replyTo')
      .sort({ createdAt: 1 });

    const processedMessages = messages.map(msg => {
      const obj = msg.toObject();
      if (!obj.senderId) obj.senderName = "Unknown User";
      return obj;
    });

    res.status(200).json({ success: true, messages: processedMessages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getDirectMessages = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = String(req.user._id);

    let conversation = await Conversation.findOne({
      participants: { $all: [currentUserId, userId] }
    });

    if (!conversation) return res.status(200).json({ success: true, messages: [] });

    const messages = await Message.find({ conversationId: conversation._id })
      .populate('senderId', 'displayName avatarUrl')
      .populate('replyTo')
      .sort({ createdAt: 1 });
    
    const processedMessages = messages.map(msg => {
      const obj = msg.toObject();
      if (!obj.senderId) obj.senderName = "Unknown User";
      return obj;
    });

    res.status(200).json({ success: true, messages: processedMessages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.saveMessage = async (req, res) => {
  try {
    const { roomId, conversationId, content, type, replyTo, attachments } = req.body;
    
    // For file messages, content might be empty if there are attachments
    if ((!content || !content.trim()) && (!attachments || attachments.length === 0)) {
      return res.status(400).json({ success: false, message: 'Message content or attachments are required' });
    }

    const message = new Message({
      roomId: roomId || null,
      conversationId: conversationId || null,
      senderId: req.user._id,
      senderName: req.user.displayName,
      content: content ? content.trim() : '',
      type: type || 'text',
      replyTo: replyTo || null,
      attachments: attachments || []
    });

    await message.save();

    // Award XP for participation (5 XP per message)
    const { awardXP } = require('../utils/gamification');
    const reason = message.conversationId ? 'DM Sent' : 'Message Sent';
    awardXP(req.user._id, 5, reason).catch(err => console.error('[XP Error]', err));
    const populatedMessage = await Message.findById(message._id)
      .populate('senderId', 'displayName avatarUrl')
      .populate('replyTo');

    res.status(201).json({ success: true, message: populatedMessage });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getOrCreateConversation = async (req, res) => {
  try {
    const { recipientId } = req.body;
    const senderId = req.user._id;
    if (!recipientId) return res.status(400).json({ success: false, message: 'recipientId is required' });
    if (String(senderId) === String(recipientId)) return res.status(400).json({ success: false, message: 'You cannot DM yourself' });

    const sId = new mongoose.Types.ObjectId(senderId);
    const rId = new mongoose.Types.ObjectId(recipientId);

    let conversation = await Conversation.findOne({ participants: { $all: [sId, rId] } });

    if (!conversation) {
      conversation = new Conversation({ participants: [sId, rId] });
      await conversation.save();
    }

    res.status(200).json({ success: true, conversation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const conversation = await Conversation.findById(conversationId).populate('participants', 'displayName email avatarUrl');
    if (!conversation) return res.status(404).json({ success: false, message: 'Conversation not found' });
    res.status(200).json({ success: true, conversation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.markAsSeen = async (req, res) => {
  try {
    const { messageIds } = req.body;
    const userId = req.user._id;
    await Message.updateMany(
      { _id: { $in: messageIds }, senderId: { $ne: userId } },
      { $addToSet: { seenBy: userId }, status: 'seen' }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.markAsDelivered = async (req, res) => {
  try {
    const { messageIds } = req.body;
    await Message.updateMany({ _id: { $in: messageIds }, status: 'sent' }, { status: 'delivered' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.toggleReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user._id;
    const username = req.user.displayName;

    const message = await Message.findById(messageId);
    if (!message) return res.status(404).json({ success: false, message: 'Message not found' });

    const existingIndex = message.reactions.findIndex(r => String(r.userId) === String(userId) && r.emoji === emoji);
    if (existingIndex > -1) {
      message.reactions.splice(existingIndex, 1);
    } else {
      message.reactions.push({ emoji, userId, username, reactedAt: new Date() });
    }

    await message.save();
    res.status(200).json({ success: true, reactions: message.reactions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const folder = req.body.folder || 'studyhub/chat';
    const result = await uploadToCloudinary(req.file.buffer, folder);

    res.status(200).json({
      success: true,
      file: {
        name: req.file.originalname,
        url: result.secure_url,
        type: req.file.mimetype,
        size: req.file.size
      }
    });
  } catch (err) {
    console.error('[Upload Error]', err);
    res.status(500).json({ success: false, message: 'Upload failed: ' + err.message });
  }
};

