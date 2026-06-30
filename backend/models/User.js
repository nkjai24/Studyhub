const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    displayName: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    target_group: {
      type: String,
      enum: ['school', 'college', 'admin'],
      default: 'college'
    },
    // Avatar & Banner URLs (kept as avatarUrl/bannerUrl for backward compat)
    avatarUrl: {
      type: String,
      default: null
    },
    bannerUrl: {
      type: String,
      default: null
    },
    bio: {
      type: String,
      default: ""
    },
    skills: {
      type: [String],
      default: []
    },
    achievements: {
      type: [{
        title: String,
        description: String,
        icon: String,
        unlockedAt: { type: Date, default: Date.now }
      }],
      default: []
    },
    xp: {
      type: Number,
      default: 0
    },
    level: {
      type: Number,
      default: 1
    },
    streak: {
      type: Number,
      default: 0
    },
    rankPoints: {
      type: Number,
      default: 0
    },
    lastLogin: {
      type: Date,
      default: null
    },
    friends: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: []
    },
    blockedUsers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: []
    },
    // === STATISTICS COUNTERS ===
    messagesSent: {
      type: Number,
      default: 0
    },
    filesShared: {
      type: Number,
      default: 0
    },
    meetingsAttended: {
      type: Number,
      default: 0
    },
    friendsCount: {
      type: Number,
      default: 0
    },
    // === ACTIVITY FEED (capped at 15 entries) ===
    activities: {
      type: [{
        description: { type: String },
        timestamp: { type: Date, default: Date.now }
      }],
      default: []
    }
  },
  {
    timestamps: true,
  }
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.index({ displayName: 'text', bio: 'text' });

module.exports = mongoose.model("User", userSchema);
