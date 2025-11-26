const cron = require('node-cron');
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { sendDeadlineReminder } = require('./emailService');

const checkDeadlines = async () => {
  try {
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + (3 * 24 * 60 * 60 * 1000));
    const oneDayFromNow = new Date(now.getTime() + (1 * 24 * 60 * 60 * 1000));

    // Find assignments due in 3 days or 1 day
    const upcomingAssignments = await Assignment.find({
      deadline: {
        $gte: now,
        $lte: threeDaysFromNow
      }
    }).populate('teacher');

    for (const assignment of upcomingAssignments) {
      const daysLeft = Math.ceil((assignment.deadline - now) / (1000 * 60 * 60 * 24));
      
      if (daysLeft === 3 || daysLeft === 1) {
        // Get all students (or students in course if course system is implemented)
        const students = await User.find({ role: 'student' });
        
        for (const student of students) {
          // Check if reminder already sent today
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          
          const existingReminder = await Notification.findOne({
            user: student._id,
            relatedId: assignment._id,
            type: 'deadline_reminder',
            createdAt: { $gte: today }
          });
          
          if (!existingReminder) {
            // Create in-app notification
            await Notification.create({
              user: student._id,
              title: `Assignment Due in ${daysLeft} Day(s)`,
              message: `"${assignment.title}" is due on ${assignment.deadline.toLocaleDateString()}`,
              type: 'deadline_reminder',
              relatedId: assignment._id
            });
          }

          // Send email reminder
          if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
            await sendDeadlineReminder(student.email, student.name, assignment, daysLeft);
          }
        }
      }
    }
  } catch (error) {
    console.error('Deadline check error:', error);
  }
};

const startReminderService = () => {
  // Run every day at 9 AM
  cron.schedule('0 9 * * *', checkDeadlines);
  console.log('📅 Deadline reminder service started - runs daily at 9 AM');
};

module.exports = { startReminderService, checkDeadlines };