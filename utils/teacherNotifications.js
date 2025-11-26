const Notification = require('../models/Notification');

const notifyTeacherOfSubmission = async (submission) => {
  try {
    console.log('Creating notification for teacher ID:', submission.assignment.teacher);
    const notification = await Notification.create({
      user: submission.assignment.teacher,
      title: 'New Assignment Submission',
      message: `${submission.student.name} submitted "${submission.assignment.title}"`,
      type: 'assignment',
      relatedId: submission._id
    });
    console.log('Notification created:', notification._id);
  } catch (error) {
    console.error('Error creating teacher notification:', error);
  }
};

module.exports = { notifyTeacherOfSubmission };