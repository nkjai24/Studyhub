require('dotenv').config({ path: './backend/.env' });
const mongoose = require('mongoose');
const User = require('./models/User');
const Note = require('./models/Note');
const FriendRequest = require('./models/FriendRequest');
const Message = require('./models/Message');
const Notification = require('./models/Notification');
const PomodoroSession = require('./models/PomodoroSession');
const Submission = require('./models/Submission');
const WhiteboardSticky = require('./models/WhiteboardSticky');
const Room = require('./models/Room');
const Conversation = require('./models/Conversation');
const Meeting = require('./models/Meeting');

async function deleteUserByEmail(emailToDelete) {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB");

    const emailNormalized = emailToDelete.trim().toLowerCase();
    const user = await User.findOne({ email: emailNormalized });

    if (!user) {
      console.log(`User not found with email: ${emailToDelete}`);
      process.exit(1);
    }

    const userId = user._id;
    console.log(`Found user: ${user.displayName} (${user.email}) ID: ${userId}`);
    console.log("Starting cleanup of user data...");

    // 1. Delete simple documents created by/belonging to the user
    const notesDeleted = await Note.deleteMany({ user: userId });
    console.log(`- Deleted ${notesDeleted.deletedCount} notes`);

    const friendRequestsDeleted = await FriendRequest.deleteMany({
      $or: [{ sender: userId }, { receiver: userId }]
    });
    console.log(`- Deleted ${friendRequestsDeleted.deletedCount} friend requests`);

    const messagesDeleted = await Message.deleteMany({ sender: userId });
    console.log(`- Deleted ${messagesDeleted.deletedCount} messages`);

    const notificationsDeleted = await Notification.deleteMany({
      $or: [{ recipient: userId }, { sender: userId }]
    });
    console.log(`- Deleted ${notificationsDeleted.deletedCount} notifications`);

    const pomodoroSessionsDeleted = await PomodoroSession.deleteMany({ user: userId });
    console.log(`- Deleted ${pomodoroSessionsDeleted.deletedCount} Pomodoro sessions`);

    const submissionsDeleted = await Submission.deleteMany({ user: userId });
    console.log(`- Deleted ${submissionsDeleted.deletedCount} exam submissions`);

    const whiteboardStickiesDeleted = await WhiteboardSticky.deleteMany({ creator: userId });
    console.log(`- Deleted ${whiteboardStickiesDeleted.deletedCount} whiteboard sticky notes`);

    // 2. Remove user from lists of friends in other users
    const friendsPulled = await User.updateMany(
      { friends: userId },
      { $pull: { friends: userId } }
    );
    console.log(`- Removed user from friends lists of ${friendsPulled.modifiedCount} users`);

    // 3. Handle Rooms
    // Delete rooms created by the user
    const roomsDeleted = await Room.deleteMany({ created_by: userId });
    console.log(`- Deleted ${roomsDeleted.deletedCount} rooms created by this user`);

    // Remove user from other rooms' members
    const roomMembersPulled = await Room.updateMany(
      { members: userId },
      { $pull: { members: userId } }
    );
    console.log(`- Removed user from members of ${roomMembersPulled.modifiedCount} rooms`);

    // 4. Handle Conversations
    const conversationsDeleted = await Conversation.deleteMany({
      participants: userId
    });
    console.log(`- Deleted ${conversationsDeleted.deletedCount} conversations containing this user`);

    // 5. Handle Meetings
    const meetingsDeleted = await Meeting.deleteMany({ host: userId });
    console.log(`- Deleted ${meetingsDeleted.deletedCount} meetings hosted by this user`);

    const meetingParticipantsPulled = await Meeting.updateMany(
      { participants: userId },
      { $pull: { participants: userId } }
    );
    console.log(`- Removed user from participants of ${meetingParticipantsPulled.modifiedCount} meetings`);

    // 6. Delete the actual User document
    await User.deleteOne({ _id: userId });
    console.log(`✅ User ${user.email} successfully deleted from database.`);

    process.exit(0);
  } catch (err) {
    console.error("Error deleting user:", err);
    process.exit(1);
  }
}

// Get email from command line argument, or use nkjai24@gmail.com by default
const targetEmail = process.argv[2] || "nkjai24@gmail.com";
deleteUserByEmail(targetEmail);
