const express = require('express');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/student', auth, async (req, res) => {
  try {
    console.log('Student analytics request for user:', req.user._id);
    const userId = req.user._id;
    
    // Get all student submissions
    const submissions = await Submission.find({ student: userId })
      .populate('assignment', 'title maxMarks category deadline')
      .sort({ submittedAt: -1 });
    
    const gradedSubmissions = submissions.filter(s => s.marks !== null);
    const totalAssignments = await Assignment.countDocuments();
    
    // Calculate basic stats
    const averageScore = gradedSubmissions.length > 0
      ? Math.round(gradedSubmissions.reduce((sum, sub) => sum + (sub.marks / sub.assignment.maxMarks * 100), 0) / gradedSubmissions.length)
      : 0;
    
    const completionRate = totalAssignments > 0 ? Math.round((submissions.length / totalAssignments) * 100) : 0;
    
    // Calculate class rank
    const allStudents = await User.find({ role: 'student' });
    const studentScores = [];
    
    for (const student of allStudents) {
      const studentSubs = await Submission.find({ student: student._id, marks: { $ne: null } })
        .populate('assignment', 'maxMarks');
      
      if (studentSubs.length > 0) {
        const avgScore = studentSubs.reduce((sum, sub) => sum + (sub.marks / sub.assignment.maxMarks * 100), 0) / studentSubs.length;
        studentScores.push({ studentId: student._id, avgScore });
      }
    }
    
    studentScores.sort((a, b) => b.avgScore - a.avgScore);
    const classRank = studentScores.findIndex(s => s.studentId.toString() === userId.toString()) + 1;
    
    // Grade trend (last 10 submissions)
    const gradeTrend = gradedSubmissions
      .filter(sub => sub.assignment && sub.assignment.maxMarks > 0)
      .slice(0, 10)
      .map(sub => ({
        assignment: sub.assignment.title,
        percentage: Math.round((sub.marks / sub.assignment.maxMarks) * 100),
        date: sub.submittedAt
      })).reverse();
    
    // Category performance
    const categoryStats = {};
    gradedSubmissions.forEach(sub => {
      if (sub.assignment && sub.assignment.maxMarks > 0) {
        const category = sub.assignment.category || 'homework';
        if (!categoryStats[category]) {
          categoryStats[category] = { total: 0, count: 0 };
        }
        categoryStats[category].total += (sub.marks / sub.assignment.maxMarks * 100);
        categoryStats[category].count += 1;
      }
    });
    
    const categoryPerformance = Object.keys(categoryStats).map(category => ({
      category,
      average: Math.round(categoryStats[category].total / categoryStats[category].count)
    }));
    
    // Submission timeline
    const now = new Date();
    const onTimeSubmissions = submissions.filter(s => 
      s.assignment && s.assignment.deadline && 
      new Date(s.submittedAt) <= new Date(s.assignment.deadline)
    ).length;
    const lateSubmissions = submissions.filter(s => 
      s.assignment && s.assignment.deadline && 
      new Date(s.submittedAt) > new Date(s.assignment.deadline)
    ).length;
    const missedSubmissions = Math.max(0, totalAssignments - submissions.length);
    
    const analytics = {
      totalSubmissions: submissions.length,
      averageScore,
      completionRate,
      classRank: classRank || 'N/A',
      gradeTrend: gradeTrend || [],
      categoryPerformance: categoryPerformance || [],
      onTimeSubmissions,
      lateSubmissions,
      missedSubmissions,
      recentSubmissions: submissions.slice(0, 5) || []
    };
    
    console.log('Student analytics response:', analytics);
    res.json(analytics);
  } catch (error) {
    console.error('Student analytics error:', error);
    res.status(500).json({ message: error.message, stack: error.stack });
  }
});

module.exports = router;