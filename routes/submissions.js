const express = require('express');
const multer = require('multer');
const path = require('path');
const Submission = require('../models/Submission');
const Assignment = require('../models/Assignment');
const { auth, teacherAuth } = require('../middleware/auth');
const { checkPlagiarism } = require('../utils/plagiarism');
const { notifyTeacherOfSubmission } = require('../utils/teacherNotifications');

const router = express.Router();

// Multer configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadsDir = path.join(__dirname, '..', 'uploads');
    if (!require('fs').existsSync(uploadsDir)) {
      require('fs').mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images, PDFs, and documents are allowed'));
    }
  }
});

// Submit assignment (student)
router.post('/', auth, upload.array('files', 5), async (req, res) => {
  try {
    const { assignmentId, content } = req.body;
    
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    
    // Allow late submissions - will be marked as late in analytics

    const existingSubmission = await Submission.findOne({
      assignment: assignmentId,
      student: req.user._id
    });

    const files = req.files?.map(file => ({
      filename: file.originalname,
      path: file.path
    })) || [];

    if (existingSubmission) {
      existingSubmission.content = content;
      existingSubmission.files = files;
      existingSubmission.submittedAt = new Date();
      await existingSubmission.save();
      return res.json(existingSubmission);
    }

    const submission = new Submission({
      assignment: assignmentId,
      student: req.user._id,
      content,
      files
    });
    await submission.save();
    
    // Check for plagiarism if content exists
    if (content && content.trim().length > 0) {
      try {
        const allSubmissions = await Submission.find({ assignment: assignmentId })
          .populate('student', 'name');
        const plagiarismResults = await checkPlagiarism(submission, allSubmissions);
        
        submission.plagiarismResults = plagiarismResults || [];
        submission.plagiarismScore = plagiarismResults && plagiarismResults.length > 0 ? plagiarismResults[0].similarity : 0;
        await submission.save();
      } catch (plagiarismError) {
        console.error('Plagiarism check error:', plagiarismError);
        // Continue without plagiarism check if it fails
      }
    }
    
    // Notify teacher of new submission
    
    try {
      const populatedSubmission = await Submission.findById(submission._id)
        .populate('student', 'name')
        .populate('assignment', 'title teacher');
      
      console.log('Creating notification for teacher:', populatedSubmission.assignment.teacher);
      
      if (populatedSubmission && populatedSubmission.assignment && populatedSubmission.assignment.teacher) {
        await notifyTeacherOfSubmission(populatedSubmission);
        console.log('Teacher notification created successfully');
      }
    } catch (notificationError) {
      console.error('Teacher notification error:', notificationError);
    }
    
    res.status(201).json(submission);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get submissions for assignment (teacher)
router.get('/assignment/:id', auth, teacherAuth, async (req, res) => {
  try {
    const submissions = await Submission.find({ assignment: req.params.id })
      .populate('student', 'name email')
      .populate('assignment', 'title');
    res.json(submissions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get student's submissions
router.get('/my', auth, async (req, res) => {
  try {
    const submissions = await Submission.find({ student: req.user._id })
      .populate('assignment', 'title deadline maxMarks');
    res.json(submissions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Alternative route for compatibility
router.get('/my-submissions', auth, async (req, res) => {
  try {
    const submissions = await Submission.find({ student: req.user._id })
      .populate('assignment', 'title deadline maxMarks');
    res.json(submissions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Grade submission (teacher)
router.put('/:id/grade', auth, teacherAuth, async (req, res) => {
  try {
    const { marks, feedback } = req.body;
    const submission = await Submission.findByIdAndUpdate(
      req.params.id,
      { marks, feedback, gradedAt: new Date() },
      { new: true }
    ).populate('student', 'name email').populate('assignment', 'title maxMarks');
    
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    
    // Notify student of grade
    const Notification = require('../models/Notification');
    await Notification.create({
      user: submission.student._id,
      title: 'Assignment Graded',
      message: `Your submission for "${submission.assignment.title}" has been graded: ${marks}/${submission.assignment.maxMarks}`,
      type: 'grade',
      relatedId: submission._id
    });
    
    res.json(submission);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;