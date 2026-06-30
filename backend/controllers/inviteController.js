const InviteCode = require('../models/InviteCode');
const crypto = require('crypto');
const { sendEmail } = require('../utils/mailer');

exports.requestInvite = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    // Check if there's already an active invite for this email
    const existingInvite = await InviteCode.findOne({ email, used: false });
    if (existingInvite) {
      return res.status(400).json({ message: 'An active invite code already exists for this email.' });
    }

    // Generate random 6-character alphanumeric code
    const code = crypto.randomBytes(3).toString('hex').toUpperCase();

    const invite = new InviteCode({
      code,
      email: email.toLowerCase()
    });

    await invite.save();

    // Send email
    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px;">
        <h2 style="color: #4f46e5;">Welcome to StudyHub!</h2>
        <p>You've requested an invite code to join our private study network.</p>
        <p>Your invite code is:</p>
        <div style="background: #f3f4f6; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px; border-radius: 8px; margin: 20px 0;">
          ${code}
        </div>
        <p>Please use this code during signup with the email address: <strong>${email}</strong></p>
        <p>This code will expire in 7 days.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="font-size: 12px; color: #6b7280;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `;

    await sendEmail(email, 'Your StudyHub Invite Code', emailHtml);

    res.status(200).json({ message: 'Invite code sent to your email.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
