const express = require('express');
const router = express.Router();
const User = require('../models/User');
const auth = require('../middleware/authMiddleware');

// Leaderboard - top users by XP
router.get('/leaderboard', async (req, res) => {
  try {
    const users = await User.find({ isActive: true })
      .select('displayName avatarUrl xp level streak')
      .sort({ xp: -1 })
      .limit(50);
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get a single user profile
router.get('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password -email');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update profile (bio, skills, bannerUrl)
router.patch('/me/profile', auth, async (req, res) => {
  try {
    const allowed = ['bio', 'skills', 'bannerUrl', 'avatarUrl', 'displayName'];
    const updates = {};
    allowed.forEach(key => {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    });
    const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true }).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Award XP (internal utility route - used by socket handlers)
router.post('/me/xp', auth, async (req, res) => {
  try {
    const { amount } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.xp = (user.xp || 0) + amount;

    // Level up: every 500 XP
    const newLevel = Math.floor(user.xp / 500) + 1;
    const leveledUp = newLevel > (user.level || 1);
    user.level = newLevel;

    await user.save();
    res.json({ xp: user.xp, level: user.level, leveledUp });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get online users (presence)
router.get('/', auth, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user.id } })
      .select('displayName avatarUrl email level xp')
      .limit(100);
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

const upload = require('../middleware/uploadMiddleware');
const Room = require('../models/Room');
const fs = require('fs');
const path = require('path');

// PATCH /profile - Updates displayName, bio
router.patch('/profile', auth, async (req, res) => {
  try {
    const allowed = ['displayName', 'bio'];
    const updates = {};
    allowed.forEach(key => {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    });
    const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true }).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

const handleAvatarUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    const folder = 'studyhub/avatars';
    let fileUrl = '';
    let uploadedToCloudinary = false;
    const isCloudinaryConfigured = process.env.CLOUDINARY_API_KEY && 
                                  process.env.CLOUDINARY_API_KEY !== 'place-your-key-here';
    if (isCloudinaryConfigured) {
      const { uploadToCloudinary } = require('../utils/cloudinary');
      try {
        const result = await uploadToCloudinary(req.file.buffer, folder, 'image');
        fileUrl = result.secure_url;
        uploadedToCloudinary = true;
      } catch (cloudinaryErr) {
        console.error('Cloudinary upload failed, falling back to local storage:', cloudinaryErr);
      }
    }
    if (!uploadedToCloudinary) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(req.file.originalname);
      const baseName = path.basename(req.file.originalname, ext);
      const cleanFilename = baseName.replace(/[^a-zA-Z0-9]/g, '_') + '-' + uniqueSuffix + ext;
      const uploadDir = path.join(__dirname, '../uploads');
      const uploadPath = path.join(uploadDir, cleanFilename);
      
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      let serverUrl = req.protocol + '://' + req.get('host');
      if (process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https') {
        serverUrl = 'https://' + req.get('host');
      }
      fileUrl = `${serverUrl}/uploads/${cleanFilename}`;
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { avatar: fileUrl, avatarUrl: fileUrl },
      { new: true }
    ).select('-password');

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

router.patch('/avatar', auth, (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    if (req.file) return next();
    upload.single('file')(req, res, (err2) => {
      if (err2) return res.status(400).json({ message: err2.message });
      next();
    });
  });
}, handleAvatarUpload);

const handleBannerUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    const folder = 'studyhub/banners';
    let fileUrl = '';
    let uploadedToCloudinary = false;
    const isCloudinaryConfigured = process.env.CLOUDINARY_API_KEY && 
                                  process.env.CLOUDINARY_API_KEY !== 'place-your-key-here';
    if (isCloudinaryConfigured) {
      const { uploadToCloudinary } = require('../utils/cloudinary');
      try {
        const result = await uploadToCloudinary(req.file.buffer, folder, 'image');
        fileUrl = result.secure_url;
        uploadedToCloudinary = true;
      } catch (cloudinaryErr) {
        console.error('Cloudinary upload failed, falling back to local storage:', cloudinaryErr);
      }
    }
    if (!uploadedToCloudinary) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(req.file.originalname);
      const baseName = path.basename(req.file.originalname, ext);
      const cleanFilename = baseName.replace(/[^a-zA-Z0-9]/g, '_') + '-' + uniqueSuffix + ext;
      const uploadDir = path.join(__dirname, '../uploads');
      const uploadPath = path.join(uploadDir, cleanFilename);
      
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      let serverUrl = req.protocol + '://' + req.get('host');
      if (process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https') {
        serverUrl = 'https://' + req.get('host');
      }
      fileUrl = `${serverUrl}/uploads/${cleanFilename}`;
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { banner: fileUrl, bannerUrl: fileUrl },
      { new: true }
    ).select('-password');

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

router.patch('/banner', auth, (req, res, next) => {
  upload.single('banner')(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    if (req.file) return next();
    upload.single('file')(req, res, (err2) => {
      if (err2) return res.status(400).json({ message: err2.message });
      next();
    });
  });
}, handleBannerUpload);

// GET /profile/stats - Single source of truth for user profile statistics
router.get('/profile/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const studyRoomsJoined = await Room.countDocuments({ members: req.user.id });

    res.json({
      xp: user.xp || 0,
      level: user.level || 1,
      streak: user.streak || 0,
      messagesSent: user.messagesSent || 0,
      filesShared: user.filesShared || 0,
      meetingsAttended: user.meetingsAttended || 0,
      friendsCount: user.friends ? user.friends.length : 0,
      studyRoomsJoined: studyRoomsJoined,
      activities: user.activities || [],
      achievements: user.achievements || [],
      skills: user.skills || [],
      bio: user.bio || '',
      avatarUrl: user.avatarUrl || user.avatar || '',
      bannerUrl: user.bannerUrl || user.banner || '',
      displayName: user.displayName || ''
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
