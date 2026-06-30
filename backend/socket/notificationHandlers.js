const Notification = require('../models/Notification');
const { onlineUsers } = require('./state');

module.exports = (io, socket) => {
  const sendNotification = async (data) => {
    try {
      const { recipientId, senderId, type, title, message, link, extraData } = data;

      const notification = new Notification({
        recipient: recipientId,
        sender: senderId,
        type,
        title,
        message,
        link,
        data: extraData
      });

      await notification.save();

      // Emit to user's personal room — covers multiple tabs
      io.to(`user-${recipientId}`).emit('notification-received', {
        _id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        read: false,
        createdAt: notification.createdAt,
        data: notification.data
      });
    } catch (err) {
      console.error('[Notification Error]', err);
    }
  };

  const markRead = async (data) => {
    const { notificationId } = data;
    await Notification.findByIdAndUpdate(notificationId, { read: true });
  };

  socket.on('send-notification', sendNotification);
  socket.on('mark-notification-read', markRead);
};
