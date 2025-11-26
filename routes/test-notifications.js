const express = require('express');
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Manual trigger for deadline notifications (GET version for easy testing)
router.get('/trigger-deadline-reminders', async (req, res) => {
  try {
    // Simple auth check
    const token = req.headers.authorization?.split(' ')[1] || req.query.token;
    if (!token) {
      return res.status(401).json({ message: 'No token provided. Add ?token=YOUR_JWT_TOKEN to URL' });
    }
    
    // Skip full auth for testing
  try {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + (24 * 60 * 60 * 1000));
    
    const assignments = await Assignment.find({
      deadline: {
        $gte: now,
        $lte: tomorrow
      }
    });
    
    const students = await User.find({ role: 'student' });
    let notificationsCreated = 0;
    
    for (const assignment of assignments) {
      for (const student of students) {
        const existing = await Notification.findOne({
          user: student._id,
          relatedId: assignment._id,
          type: 'deadline_reminder'
        });
        
        if (!existing) {
          await Notification.create({
            user: student._id,
            title: 'Assignment Due Tomorrow!',
            message: `"${assignment.title}" is due on ${assignment.deadline.toLocaleDateString()}`,
            type: 'deadline_reminder',
            relatedId: assignment._id
          });
          notificationsCreated++;
        }
      }
    }
    
    res.json({ 
      message: `Created ${notificationsCreated} deadline notifications`,
      assignments: assignments.length,
      students: students.length
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST version
router.post('/trigger-deadline-reminders', auth, async (req, res) => {
  try {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + (24 * 60 * 60 * 1000));
    
    // Find assignments due tomorrow
    const assignments = await Assignment.find({
      deadline: {
        $gte: now,
        $lte: tomorrow
      }
    });
    
    console.log('Found assignments due tomorrow:', assignments.length);
    
    const students = await User.find({ role: 'student' });
    console.log('Found students:', students.length);
    
    let notificationsCreated = 0;
    
    for (const assignment of assignments) {
      for (const student of students) {
        // Check if notification already exists
        const existing = await Notification.findOne({
          user: student._id,
          relatedId: assignment._id,
          type: 'deadline_reminder'
        });
        
        if (!existing) {
          await Notification.create({
            user: student._id,
            title: 'Assignment Due Tomorrow!',
            message: `"${assignment.title}" is due on ${assignment.deadline.toLocaleDateString()}`,
            type: 'deadline_reminder',
            relatedId: assignment._id
          });
          notificationsCreated++;
        }
      }
    }
    
    res.json({ 
      message: `Created ${notificationsCreated} deadline notifications`,
      assignments: assignments.length,
      students: students.length
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Check notifications for current user
router.get('/my-notifications', auth, async (req, res) => {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10);
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;