const Message = require('../models/Message');
const User = require('../models/User');

module.exports = (io, socket) => {
  const sendMessage = async (data) => {
    try {
      const { roomId, conversationId, senderId, senderName, content, type, replyTo, mentions, attachments } = data;
      
      const message = new Message({
        roomId,
        conversationId,
        senderId,
        senderName,
        content,
        type,
        replyTo,
        mentions,
        attachments
      });

      await message.save();
      
      const populated = await Message.findById(message._id)
        .populate('senderId', 'displayName avatarUrl')
        .populate({
          path: 'replyTo',
          populate: { path: 'senderId', select: 'displayName' }
        });

      const target = roomId || conversationId;
      if (target) {
        io.to(String(target)).emit('receive-message', populated);
      }

      // === Award XP + Update Counters ===
      const { awardXP } = require('../utils/gamification');
      const { logUserActivity } = require('../utils/activity');

      const isDM = !!conversationId;
      const reason = isDM ? 'DM Sent' : 'Message Sent';
      const xpResult = await awardXP(senderId, 5, reason);

      // Increment messagesSent counter
      const updatedUser = await User.findByIdAndUpdate(
        senderId,
        { $inc: { messagesSent: 1 } },
        { new: true }
      ).select('xp level messagesSent rankPoints');

      if (updatedUser) {
        console.log(`[XP DEBUG] AFTER sendMessage — userId: ${senderId}, NEW XP: ${updatedUser.xp}, messagesSent: ${updatedUser.messagesSent}`);
      }

      // Log activity
      logUserActivity(senderId, isDM ? `Sent a direct message` : `Sent a channel message`).catch(() => {});

      // Emit complete XP update to sender
      if (xpResult) {
        socket.emit('xp:gained', {
          amount: 5,
          reason,
          xp: updatedUser?.xp ?? xpResult.xp,
          level: xpResult.level,
          messagesSent: updatedUser?.messagesSent ?? 0,
          rankPoints: updatedUser?.rankPoints ?? 0
        });
        if (xpResult.leveledUp) {
          socket.emit('xp:level-up', { level: xpResult.level });
        }
      }
    } catch (err) {
      console.error('[Socket] sendMessage error:', err);
    }
  };


  const handleReaction = async (data) => {
    const { messageId, emoji, userId, username, roomId, conversationId } = data;
    try {
      const message = await Message.findById(messageId);
      if (message) {
        const existing = message.reactions.findIndex(
          r => String(r.userId) === String(userId) && r.emoji === emoji
        );

        if (existing > -1) {
          message.reactions.splice(existing, 1);
        } else {
          message.reactions.push({ emoji, userId, username, reactedAt: new Date() });
        }

        await message.save();
        const target = roomId || conversationId;
        io.to(String(target)).emit('message-reaction-updated', { 
          messageId, 
          reactions: message.reactions 
        });
      }
    } catch (err) {
      console.error('[Socket] handleReaction error:', err);
    }
  };

  const pinMessage = async (data) => {
    const { messageId, roomId, conversationId, pinned } = data;
    try {
      await Message.findByIdAndUpdate(messageId, { pinned });
      const target = roomId || conversationId;
      io.to(String(target)).emit('message-pinned-updated', { messageId, pinned });
    } catch (err) {
      console.error('[Socket] pinMessage error:', err);
    }
  };

  socket.on('send-message', sendMessage);
  socket.on('message-reaction', handleReaction);
  socket.on('message-pin', pinMessage);
};
