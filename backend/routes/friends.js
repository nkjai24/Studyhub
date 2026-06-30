const express = require('express');
const router = express.Router();
const FriendRequest = require('../models/FriendRequest');
const User = require('../models/User');
const auth = require('../middleware/authMiddleware');
const Notification = require('../models/Notification');

// ─── Send Friend Request ──────────────────────────────────────────────────────
router.post('/request/:recipientId', auth, async (req, res) => {
  try {
    const { recipientId } = req.params;
    const senderId = req.user.id;

    if (senderId === recipientId) return res.status(400).json({ message: 'Cannot friend yourself' });

    const [sender, recipient] = await Promise.all([
      User.findById(senderId),
      User.findById(recipientId)
    ]);
    if (!recipient) return res.status(404).json({ message: 'User not found' });
    if (sender.friends.map(String).includes(recipientId)) {
      return res.status(400).json({ message: 'Already friends' });
    }
    if (sender.blockedUsers.map(String).includes(recipientId)) {
      return res.status(400).json({ message: 'Cannot send request to blocked user' });
    }

    // Check for existing pending request
    const existing = await FriendRequest.findOne({ sender: senderId, recipient: recipientId, status: 'pending' });
    if (existing) return res.status(400).json({ message: 'Request already sent' });

    const request = new FriendRequest({ sender: senderId, recipient: recipientId });
    await request.save();

    // Create notification
    const notification = new Notification({
      recipient: recipientId,
      sender: senderId,
      type: 'friend_request',
      title: 'New Friend Request',
      message: `${sender.displayName} sent you a friend request.`,
      data: { requestId: request._id }
    });
    await notification.save();

    // Real-time emit to recipient
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(`user-${recipientId}`).emit('notification-received', {
          _id: notification._id,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          read: false,
          createdAt: notification.createdAt,
          data: notification.data
        });
      }
    } catch (e) { /* socket not ready */ }

    res.status(201).json({ request, message: 'Friend request sent' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── Accept/Reject Friend Request ────────────────────────────────────────────
router.post('/respond/:requestId', auth, async (req, res) => {
  try {
    const { requestId } = req.params;
    const { status } = req.body; // 'accepted' or 'rejected'

    const request = await FriendRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: 'Request not found' });
    if (String(request.recipient) !== String(req.user.id)) return res.status(403).json({ message: 'Unauthorized' });

    request.status = status;
    await request.save();

    if (status === 'accepted') {
      await User.findByIdAndUpdate(request.sender, { $addToSet: { friends: request.recipient } });
      await User.findByIdAndUpdate(request.recipient, { $addToSet: { friends: request.sender } });

      // Notify original sender
      const acceptor = await User.findById(req.user.id).select('displayName');
      const notification = new Notification({
        recipient: request.sender,
        sender: req.user.id,
        type: 'friend_accept',
        title: 'Friend Request Accepted',
        message: `${acceptor.displayName} accepted your friend request!`
      });
      await notification.save();

      try {
        const { getIo } = require('../socket');
        const io = getIo();
        if (io) {
          io.to(`user-${request.sender}`).emit('notification-received', {
            _id: notification._id,
            type: notification.type,
            title: notification.title,
            message: notification.message,
            read: false,
            createdAt: notification.createdAt
          });
          // Update both friends' friend lists in real-time
          io.to(`user-${request.sender}`).emit('friends:updated');
          io.to(`user-${request.recipient}`).emit('friends:updated');
        }
      } catch (e) { /* socket not ready */ }
    }

    res.json({ message: `Request ${status}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── List Pending Requests (received) ────────────────────────────────────────
router.get('/pending', auth, async (req, res) => {
  try {
    const requests = await FriendRequest.find({ recipient: req.user.id, status: 'pending' })
      .populate('sender', 'displayName avatarUrl xp level')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── List Sent Requests ────────────────────────────────────────────────────
router.get('/sent', auth, async (req, res) => {
  try {
    const requests = await FriendRequest.find({ sender: req.user.id, status: 'pending' })
      .populate('recipient', 'displayName avatarUrl xp level')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── Get My Friends ────────────────────────────────────────────────────────
router.get('/my-friends', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('friends', 'displayName avatarUrl xp level streak');
    res.json(user.friends);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── Remove Friend ─────────────────────────────────────────────────────────
router.delete('/remove/:friendId', auth, async (req, res) => {
  try {
    const { friendId } = req.params;
    const userId = req.user.id;

    await Promise.all([
      User.findByIdAndUpdate(userId, { $pull: { friends: friendId } }),
      User.findByIdAndUpdate(friendId, { $pull: { friends: userId } })
    ]);

    // Also clean up the FriendRequest record
    await FriendRequest.deleteMany({
      $or: [
        { sender: userId, recipient: friendId },
        { sender: friendId, recipient: userId }
      ]
    });

    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(`user-${friendId}`).emit('friends:updated');
        io.to(`user-${userId}`).emit('friends:updated');
      }
    } catch (e) { /* socket not ready */ }

    res.json({ message: 'Friend removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── Block User ─────────────────────────────────────────────────────────────
router.post('/block/:targetId', auth, async (req, res) => {
  try {
    const { targetId } = req.params;
    const userId = req.user.id;

    await Promise.all([
      User.findByIdAndUpdate(userId, {
        $addToSet: { blockedUsers: targetId },
        $pull: { friends: targetId }
      }),
      User.findByIdAndUpdate(targetId, { $pull: { friends: userId } }),
      FriendRequest.deleteMany({
        $or: [
          { sender: userId, recipient: targetId },
          { sender: targetId, recipient: userId }
        ]
      })
    ]);

    res.json({ message: 'User blocked' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── Unblock User ──────────────────────────────────────────────────────────
router.post('/unblock/:targetId', auth, async (req, res) => {
  try {
    const { targetId } = req.params;
    const userId = req.user.id;

    await User.findByIdAndUpdate(userId, { $pull: { blockedUsers: targetId } });
    res.json({ message: 'User unblocked' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── List Blocked Users ────────────────────────────────────────────────────
router.get('/blocked', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('blockedUsers', 'displayName avatarUrl');
    res.json(user.blockedUsers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── Search Users to Add ───────────────────────────────────────────────────
router.get('/search', auth, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || String(q).length < 2) return res.json([]);

    const currentUser = await User.findById(req.user.id).select('friends blockedUsers');
    const blockedIds = currentUser.blockedUsers.map(String);

    const users = await User.find({
      $or: [
        { displayName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ],
      _id: { $ne: req.user.id, $nin: blockedIds }
    }).select('displayName avatarUrl xp level').limit(20);

    // Mark which ones are already friends
    const friendIds = currentUser.friends.map(String);
    const pendingRequests = await FriendRequest.find({
      $or: [
        { sender: req.user.id, status: 'pending' },
        { recipient: req.user.id, status: 'pending' }
      ]
    });
    const pendingIds = pendingRequests.map(r =>
      String(r.sender) === String(req.user.id) ? String(r.recipient) : String(r.sender)
    );

    const result = users.map(u => ({
      _id: u._id,
      displayName: u.displayName,
      avatarUrl: u.avatarUrl,
      xp: u.xp,
      level: u.level,
      isFriend: friendIds.includes(String(u._id)),
      isPending: pendingIds.includes(String(u._id))
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
