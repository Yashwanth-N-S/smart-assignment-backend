const express = require('express');
const Assignment = require('../models/Assignment');
const { auth, teacherAuth } = require('../middleware/auth');

const router = express.Router();

// Create assignment (teacher only)
router.post('/', auth, teacherAuth, async (req, res) => {
  try {
    const assignmentData = {
      ...req.body,
      teacher: req.user._id
    };
    
    // Remove course field if it's empty
    if (!assignmentData.course || assignmentData.course === '') {
      delete assignmentData.course;
    }
    
    const assignment = new Assignment(assignmentData);
    await assignment.save();
    
    // Check if deadline is within 1 day and send immediate notifications
    const now = new Date();
    const deadline = new Date(assignment.deadline);
    const hoursUntilDeadline = (deadline - now) / (1000 * 60 * 60);
    
    if (hoursUntilDeadline <= 24 && hoursUntilDeadline > 0) {
      const User = require('../models/User');
      const Notification = require('../models/Notification');
      
      const students = await User.find({ role: 'student' });
      
      for (const student of students) {
        await Notification.create({
          user: student._id,
          title: 'New Assignment - Due Soon!',
          message: `"${assignment.title}" is due on ${deadline.toLocaleDateString()}`,
          type: 'deadline_reminder',
          relatedId: assignment._id
        });
      }
    }
    
    res.status(201).json(assignment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get assignments (filtered by enrollment for students)
router.get('/', auth, async (req, res) => {
  try {
    let assignments;
    
    if (req.user.role === 'teacher') {
      // Teachers see their own assignments
      assignments = await Assignment.find({ teacher: req.user._id })
        .populate('teacher', 'name')
        .populate('course', 'name code')
        .sort({ createdAt: -1 });
    } else {
      // Students see assignments from enrolled courses only
      const Course = require('../models/Course');
      const enrolledCourses = await Course.find({ students: req.user._id });
      const courseIds = enrolledCourses.map(c => c._id);
      
      assignments = await Assignment.find({ 
        $or: [
          { course: { $in: courseIds } },
          { course: null }, // Open assignments
          { course: { $exists: false } } // Assignments without course field
        ]
      })
        .populate('teacher', 'name')
        .populate('course', 'name code')
        .sort({ createdAt: -1 });
    }
    
    res.json(assignments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get assignment by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id).populate('teacher', 'name');
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    res.json(assignment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update assignment (teacher only)
router.put('/:id', auth, teacherAuth, async (req, res) => {
  try {
    const updateData = { ...req.body };
    
    // Remove course field if it's empty
    if (!updateData.course || updateData.course === '') {
      delete updateData.course;
    }
    
    const assignment = await Assignment.findOneAndUpdate(
      { _id: req.params.id, teacher: req.user._id },
      updateData,
      { new: true }
    );
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    res.json(assignment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete assignment (teacher only)
router.delete('/:id', auth, teacherAuth, async (req, res) => {
  try {
    // First check if assignment exists and belongs to teacher
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }
    
    if (assignment.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this assignment' });
    }
    
    // Delete all submissions for this assignment
    const Submission = require('../models/Submission');
    await Submission.deleteMany({ assignment: req.params.id });
    
    // Delete the assignment
    await Assignment.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Assignment and related submissions deleted successfully' });
  } catch (error) {
    console.error('Delete assignment error:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;