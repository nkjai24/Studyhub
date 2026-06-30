const multer = require('multer');
const path = require('path');

// Memory storage to store files as buffers before uploading to Cloudinary
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const isImage = file.mimetype.startsWith('image/');
  const isVideo = file.mimetype.startsWith('video/');
  const isAudio = file.mimetype.startsWith('audio/');
  const isPdf = file.mimetype === 'application/pdf';
  
  const allowedDocTypes = [
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'application/zip',
    'application/x-zip-compressed',
    'application/x-rar-compressed',
    'application/zip-compressed',
    'application/octet-stream'
  ];

  const isDocOrZip = allowedDocTypes.includes(file.mimetype) || 
                     /\.(zip|rar|tar|gz|7z|doc|docx|xls|xlsx|ppt|pptx|txt)$/i.test(file.originalname);

  if (isImage || isVideo || isAudio || isPdf || isDocOrZip) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images, videos, audio, PDFs, documents, and zip files are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024 // 20MB limit
  }
});

module.exports = upload;
