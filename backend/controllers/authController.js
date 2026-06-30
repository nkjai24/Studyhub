const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Validation helper
const validatePassword = (password) => {
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const isLongEnough = password.length >= 8;
  return hasNumber && hasSpecial && isLongEnough;
};

exports.signup = async (req, res) => {
  console.log("SIGNUP REQUEST BODY:", req.body);
  try {
    const { displayName, email, password } = req.body;

    // 1. Validation
    if (!displayName || !email || !password) {
      return res.status(400).json({ message: 'All fields (displayName, email, password) are required.' });
    }

    if (!validatePassword(password)) {
      console.log(`Signup failed: Weak password for ${email}`);
      return res.status(400).json({
        message: 'Invalid password format. Password must be at least 8 characters long and contain at least one number and one special character.'
      });
    }

    // 2. User Existence Check
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      console.log(`Signup failed: Email already exists - ${email}`);
      return res.status(400).json({ message: 'Email already exists. Please try logging in.' });
    }

    console.log("Creating user...");
    const user = new User({
      email: email.toLowerCase(),
      password,
      displayName: displayName
    });

    await user.save();
    console.log("User created successfully");

    // 4. Generate Token (Log user in immediately)
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    // 5. Set Cookie
    res.cookie('studyhub_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    console.log(`Signup successful: ${email}`);
    res.status(201).json({
      token,
      user: {
        id: user._id,
        _id: user._id,
        email: user.email,
        displayName: user.displayName,
        xp: user.xp || 0,
        level: user.level || 1,
        streak: user.streak || 0,
        rankPoints: user.rankPoints || 0
      }
    });
  } catch (err) {
    console.error("SIGNUP ERROR:", err);
    console.error(err.stack);
    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  console.log("LOGIN REQUEST:", email);

  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    console.log("USER FOUND:", !!user);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    console.log("PASSWORD EXISTS:", !!user.password);

    const isMatch = await user.comparePassword(password);
    console.log("PASSWORD MATCH:", isMatch);

    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid password' });
    }

    console.log("GENERATING TOKEN");
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    // Set Cookie
    res.cookie('studyhub_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    console.log(`Login successful: ${email}`);
    
    // Check daily login daily check
    const { checkDailyLogin } = require('../utils/gamification');
    const dailyStatus = await checkDailyLogin(user._id);

    const refreshedUser = await User.findById(user._id);

    res.status(200).json({
      token,
      dailyLoginAwarded: dailyStatus?.dailyAwarded || false,
      streak: dailyStatus?.streak || refreshedUser.streak || 0,
      user: {
        id: refreshedUser._id,
        _id: refreshedUser._id,
        email: refreshedUser.email,
        displayName: refreshedUser.displayName,
        target_group: refreshedUser.target_group,
        achievements: refreshedUser.achievements,
        xp: refreshedUser.xp,
        level: refreshedUser.level,
        streak: refreshedUser.streak,
        rankPoints: refreshedUser.rankPoints || 0,
        avatarUrl: refreshedUser.avatarUrl,
        bannerUrl: refreshedUser.bannerUrl,
        bio: refreshedUser.bio,
        skills: refreshedUser.skills
      }
    });
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    res.status(500).json({
      message: err.message
    });
  }
};

exports.getMe = async (req, res) => {
  try {
    const { checkDailyLogin } = require('../utils/gamification');
    const dailyStatus = await checkDailyLogin(req.user._id);

    const u = await User.findById(req.user._id);

    // Return full user profile excluding sensitive fields like password
    const { _id, email, displayName, target_group, avatarUrl, bannerUrl, bio, xp, level, streak, achievements, skills, rankPoints } = u;
    res.status(200).json({
      dailyLoginAwarded: dailyStatus?.dailyAwarded || false,
      streak: dailyStatus?.streak || streak || 0,
      user: {
        id: _id,
        _id,
        email,
        displayName,
        target_group: target_group || null,
        avatarUrl: avatarUrl || null,
        bannerUrl: bannerUrl || null,
        bio: bio || '',
        xp: xp || 0,
        level: level || 1,
        streak: streak || 0,
        rankPoints: rankPoints || 0,
        achievements: achievements || [],
        skills: skills || []
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getUsers = async (req, res) => {
  try {
    // Return all users except the requesting user
    const users = await User.find(
      { _id: { $ne: req.user._id } },
      'displayName email avatarUrl'
    );
    res.status(200).json({ success: true, users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.logout = (req, res) => {
  res.clearCookie('studyhub_token');
  res.status(200).json({ success: true, message: 'Logged out successfully' });
};
