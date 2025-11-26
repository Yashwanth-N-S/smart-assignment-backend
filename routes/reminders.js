const express = require('express');
const { checkDeadlines } = require('../utils/reminderService');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Manual trigger for testing (teacher only)
router.post('/trigger', auth, async (req, res) => {
  try {
    if (req.user.role !== 'teacher') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    await checkDeadlines();
    res.json({ message: 'Deadline reminders sent successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error sending reminders', error: error.message });
  }
});

module.exports = router;