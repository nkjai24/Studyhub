require('dotenv').config({ path: './backend/.env' });
const mongoose = require('mongoose');
const User = require('./models/User');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB for seeding...");

    const usersToCreate = [
      { displayName: 'Test User', email: 'test@example.com', password: 'Password123!', target_group: 'college' },
      { displayName: 'Manual Test', email: 'manual@example.com', password: 'Password123!', target_group: 'school' }
    ];

    for (const u of usersToCreate) {
      const existing = await User.findOne({ email: u.email });
      if (!existing) {
        const newUser = new User(u);
        await newUser.save();
        console.log(`Created user: ${u.displayName} (${u.email})`);
      } else {
        console.log(`User already exists: ${u.displayName} (${u.email})`);
      }
    }

    console.log("Seeding completed successfully.");
    process.exit(0);
  } catch (err) {
    console.error("Seeding error:", err);
    process.exit(1);
  }
}

seed();
