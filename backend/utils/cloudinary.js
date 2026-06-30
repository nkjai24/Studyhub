const cloudinary = require('cloudinary').v2;
const dotenv = require('dotenv');

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'studyhub-cloud',
  api_key: process.env.CLOUDINARY_API_KEY || 'place-your-key-here',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'place-your-secret-here'
});

/**
 * Uploads a file to Cloudinary
 * @param {Buffer} fileBuffer - The file buffer from multer
 * @param {string} folder - The folder name in Cloudinary
 * @param {string} resourceType - 'auto', 'image', 'video', or 'raw'
 */
const uploadToCloudinary = (fileBuffer, folder = 'studyhub/chat', resourceType = 'auto') => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    uploadStream.end(fileBuffer);
  });
};

module.exports = {
  cloudinary,
  uploadToCloudinary
};
