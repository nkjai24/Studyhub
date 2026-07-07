const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const { uploadToCloudinary } = require('../utils/cloudinary');

// Protect all upload endpoints
router.use(authMiddleware);

router.post('/', (req, res, next) => {
  // Use multer upload middleware
  upload.single('file')(req, res, async (err) => {
    if (err) {
      // Multer errors (e.g., file too large) have a code property
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ success: false, message: err.message });
    }
    
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded' });
      }

      const folder = req.body.folder || 'studyhub/chat';
      
      // Determine Cloudinary resource type based on MIME type
      let resourceType = 'auto';
      if (req.file.mimetype.startsWith('image/')) {
        resourceType = 'image';
      } else if (req.file.mimetype.startsWith('video/')) {
        resourceType = 'video';
      } else if (req.file.mimetype.startsWith('audio/')) {
        // Cloudinary treats audio files as video resources
        resourceType = 'video';
      } else {
        resourceType = 'raw';
      }

      let fileUrl = '';
      let uploadedToCloudinary = false;

      // Check if Cloudinary is configured (not using default placeholders)
      const isCloudinaryConfigured = process.env.CLOUDINARY_API_KEY && 
                                    process.env.CLOUDINARY_API_KEY !== 'place-your-key-here';

      if (isCloudinaryConfigured) {
        try {
          const result = await uploadToCloudinary(req.file.buffer, folder, resourceType);
          fileUrl = result.secure_url;
          uploadedToCloudinary = true;
        } catch (cloudinaryErr) {
          console.error('Cloudinary upload failed, falling back to local storage:', cloudinaryErr);
        }
      }

      if (!uploadedToCloudinary) {
        // Fallback to local storage
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(req.file.originalname);
        const baseName = path.basename(req.file.originalname, ext);
        const cleanFilename = baseName.replace(/[^a-zA-Z0-9]/g, '_') + '-' + uniqueSuffix + ext;
        const uploadDir = path.join(__dirname, '../uploads');
        const uploadPath = path.join(uploadDir, cleanFilename);
        
        // Ensure uploads directory exists
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        fs.writeFileSync(uploadPath, req.file.buffer);
        
        // Construct the server base URL
        let serverUrl = req.protocol + '://' + req.get('host');
        if (process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https') {
          serverUrl = 'https://' + req.get('host');
        }
        fileUrl = `${serverUrl}/uploads/${cleanFilename}`;
      }

      res.status(200).json({
        success: true,
        url: fileUrl,
        type: resourceType, // resource type used for Cloudinary/upload
        mimeType: req.file.mimetype,
        filename: req.file.originalname,
        size: req.file.size
      });

      // === Award XP + Update Counters (async, after response) ===
      if (req.user?.id) {
        const userId = req.user.id;
        const { awardXP } = require('../utils/gamification');
        const { logUserActivity } = require('../utils/activity');
        const User = require('../models/User');

        try {
          const xpResult = await awardXP(userId, 10, 'File Upload');

          const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $inc: { filesShared: 1 } },
            { new: true }
          ).select('xp level filesShared rankPoints');

          if (updatedUser) {
            console.log(`[XP DEBUG] AFTER upload — userId: ${userId}, NEW XP: ${updatedUser.xp}, filesShared: ${updatedUser.filesShared}`);
          }

          logUserActivity(userId, `Uploaded file: ${req.file.originalname}`).catch(() => {});
        } catch (xpErr) {
          console.error('[Upload XP Error]', xpErr.message);
        }
      }


    } catch (error) {
      console.error('[Upload API Error]', error);
      res.status(500).json({ success: false, message: 'Upload process failed: ' + error.message });
    }
  });
});

module.exports = router;
