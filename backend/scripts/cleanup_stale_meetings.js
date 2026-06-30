/**
 * CLEANUP STALE MEETINGS
 * Run this script to reset all currently active meetings to 'ended'.
 * This fixes the issue of 'ghost meetings' blocking new creations.
 */
const mongoose = require('mongoose');
require('dotenv').config();

const clean = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const Meeting = require('../models/Meeting');
    
    console.log('Resetting all active meetings...');
    const result = await Meeting.updateMany(
      { active: true },
      { 
        $set: { 
          active: false, 
          status: 'ended',
          lastActivityAt: new Date() 
        } 
      }
    );
    
    console.log(`✅ Success! Reset ${result.modifiedCount} stale meetings.`);
    process.exit(0);
  } catch (err) {
    console.error('❌ Cleanup failed:', err);
    process.exit(1);
  }
};

clean();
