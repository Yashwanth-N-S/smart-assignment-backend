const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const sendDeadlineReminder = async (studentEmail, studentName, assignment, daysLeft) => {
  const subject = `⏰ Assignment Reminder: "${assignment.title}" - ${daysLeft} days left`;
  
  const html = `
    <h2>Assignment Deadline Reminder</h2>
    <p>Hi ${studentName},</p>
    <p>This is a friendly reminder that your assignment <strong>"${assignment.title}"</strong> is due in <strong>${daysLeft} day(s)</strong>.</p>
    <p><strong>Deadline:</strong> ${new Date(assignment.deadline).toLocaleDateString()}</p>
    <p><strong>Description:</strong> ${assignment.description}</p>
    <p>Please make sure to submit your assignment before the deadline.</p>
    <p>Best regards,<br>Smart Assignment System</p>
  `;

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: studentEmail,
      subject,
      html
    });
    console.log(`Reminder sent to ${studentEmail} for assignment: ${assignment.title}`);
  } catch (error) {
    console.error('Email send error:', error);
  }
};

module.exports = { sendDeadlineReminder };