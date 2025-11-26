const express = require('express');
const Template = require('../models/Template');
const { auth, teacherAuth } = require('../middleware/auth');

const router = express.Router();

// Get all templates for teacher
router.get('/', auth, teacherAuth, async (req, res) => {
  try {
    const templates = await Template.find({ teacher: req.user._id });
    res.json(templates);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create template
router.post('/', auth, teacherAuth, async (req, res) => {
  try {
    const template = new Template({
      ...req.body,
      teacher: req.user._id
    });
    await template.save();
    res.status(201).json(template);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete template
router.delete('/:id', auth, teacherAuth, async (req, res) => {
  try {
    await Template.findByIdAndDelete(req.params.id);
    res.json({ message: 'Template deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;