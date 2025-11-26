const express = require('express');
const Course = require('../models/Course');
const { auth, teacherAuth } = require('../middleware/auth');

const router = express.Router();

// Get teacher's courses
router.get('/my-courses', auth, teacherAuth, async (req, res) => {
  try {
    const courses = await Course.find({ teacher: req.user._id })
      .populate('students', 'name email');
    res.json(courses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get student's enrolled courses
router.get('/enrolled', auth, async (req, res) => {
  try {
    const courses = await Course.find({ students: req.user._id })
      .populate('teacher', 'name');
    res.json(courses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create course (teacher)
router.post('/', auth, teacherAuth, async (req, res) => {
  try {
    const course = new Course({
      ...req.body,
      teacher: req.user._id
    });
    await course.save();
    res.status(201).json(course);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search course by code
router.get('/search/:code', auth, async (req, res) => {
  try {
    const course = await Course.findOne({ code: req.params.code });
    if (!course) return res.status(404).json({ message: 'Course not found' });
    res.json(course);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Enroll student in course
router.post('/:id/enroll', auth, async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found' });
    
    if (!course.students.includes(req.user._id)) {
      course.students.push(req.user._id);
      await course.save();
    }
    
    res.json({ message: 'Enrolled successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;