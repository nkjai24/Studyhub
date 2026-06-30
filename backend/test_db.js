require('dotenv').config();
const mongoose = require('mongoose');

console.log("Testing connection to:", process.env.MONGODB_URI);

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("SUCCESS: MongoDB connected!");
    process.exit(0);
  })
  .catch(err => {
    console.error("FAILURE: MongoDB error:", err);
    process.exit(1);
  });
