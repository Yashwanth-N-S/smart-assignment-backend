const express = require('express');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;

    let stats = {};

    if (userRole === 'teacher') {
      // Teacher analytics
      const totalAssignments = await Assignment.countDocuments({ teacher: userId });
      const assignments = await Assignment.find({ teacher: userId });
      const assignmentIds = assignments.map(a => a._id);
      
      const totalSubmissions = await Submission.countDocuments({ assignment: { $in: assignmentIds } });
      const gradedSubmissions = await Submission.find({ 
        assignment: { $in: assignmentIds }, 
        marks: { $ne: null } 
      }).populate('assignment', 'maxMarks');

      const averageScore = gradedSubmissions.length > 0 
        ? gradedSubmissions.reduce((sum, sub) => {
            const maxMarks = sub.assignment?.maxMarks || 1;
            return sum + (sub.marks / maxMarks * 100);
          }, 0) / gradedSubmissions.length
        : 0;

      const categoryStats = await Assignment.aggregate([
        { $match: { teacher: userId } },
        { $group: { _id: '$category', count: { $sum: 1 } } }
      ]);

      stats = {
        totalAssignments,
        totalSubmissions,
        averageScore: Math.round(averageScore),
        completionRate: totalAssignments > 0 ? Math.round((totalSubmissions / totalAssignments) * 100) : 0,
        categoryStats,
        recentSubmissions: await Submission.countDocuments({ 
          assignment: { $in: assignmentIds },
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        }),
        pendingGrades: await Submission.countDocuments({ 
          assignment: { $in: assignmentIds },
          marks: null
        })
      };
    } else {
      // Student analytics
      const submissions = await Submission.find({ student: userId }).populate('assignment');
      const gradedSubmissions = submissions.filter(s => s.marks !== null);
      
      const averageScore = gradedSubmissions.length > 0
        ? gradedSubmissions.reduce((sum, sub) => sum + (sub.marks / sub.assignment.maxMarks), 0) / gradedSubmissions.length * 100
        : 0;

      const totalAssignments = await Assignment.countDocuments();
      
      stats = {
        totalAssignments,
        totalSubmissions: submissions.length,
        averageScore: Math.round(averageScore),
        completionRate: totalAssignments > 0 ? Math.round((submissions.length / totalAssignments) * 100) : 0,
        onTimeSubmissions: submissions.filter(s => new Date(s.submittedAt) <= new Date(s.assignment.deadline)).length,
        lateSubmissions: submissions.filter(s => new Date(s.submittedAt) > new Date(s.assignment.deadline)).length,
        missedSubmissions: totalAssignments - submissions.length
      };
    }

    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;