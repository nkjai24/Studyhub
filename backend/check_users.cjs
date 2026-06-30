require('dotenv').config({ path: './backend/.env' });
const mongoose = require('mongoose');
const User = require('./models/User');

async function checkUsers() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB");
    
    const users = await User.find({}, 'displayName email _id');
    console.log("TOTAL USERS IN DB:", users.length);
    users.forEach(u => {
      console.log(`- ${u.displayName} (${u.email}) ID: ${u._id}`);
    });
    
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkUsers();
