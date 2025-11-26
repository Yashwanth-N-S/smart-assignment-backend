const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const User = require('./models/User');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');

const createTestData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/assignment_system');
    console.log('Connected to MongoDB');

    // Check existing data
    const users = await User.find();
    const assignments = await Assignment.find();
    const submissions = await Submission.find();
    
    console.log(`Found ${users.length} users, ${assignments.length} assignments, ${submissions.length} submissions`);
    
    // Find or create a teacher
    let teacher = await User.findOne({ role: 'teacher' });
    if (!teacher) {
      teacher = new User({
        name: 'Test Teacher',
        email: 'teacher@test.com',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password123
        role: 'teacher'
      });
      await teacher.save();
      console.log('Created test teacher');
    }

    // Find or create a student
    let student = await User.findOne({ role: 'student' });
    if (!student) {
      student = new User({
        name: 'Test Student',
        email: 'student@test.com',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password123
        role: 'student'
      });
      await student.save();
      console.log('Created test student');
    }

    // Create test assignments if none exist
    if (assignments.length === 0) {
      const testAssignments = [
        {
          title: 'Math Homework 1',
          description: 'Complete exercises 1-10',
          deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
          maxMarks: 100,
          teacher: teacher._id,
          category: 'homework'
        },
        {
          title: 'Science Project',
          description: 'Research project on renewable energy',
          deadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
          maxMarks: 50,
          teacher: teacher._id,
          category: 'project'
        },
        {
          title: 'History Quiz',
          description: 'Quiz on World War II',
          deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
          maxMarks: 25,
          teacher: teacher._id,
          category: 'quiz'
        }
      ];

      const createdAssignments = await Assignment.insertMany(testAssignments);
      console.log(`Created ${createdAssignments.length} test assignments`);

      // Create test submissions
      const testSubmissions = [
        {
          assignment: createdAssignments[0]._id,
          student: student._id,
          content: 'Completed all math exercises',
          marks: 85,
          feedback: 'Good work! Minor calculation errors.',
          submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
          gradedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) // 1 day ago
        },
        {
          assignment: createdAssignments[1]._id,
          student: student._id,
          content: 'Research on solar energy completed',
          marks: 45,
          feedback: 'Excellent research and presentation!',
          submittedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
          gradedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) // 3 days ago
        },
        {
          assignment: createdAssignments[2]._id,
          student: student._id,
          content: 'Quiz answers submitted',
          marks: null, // Not graded yet
          feedback: null,
          submittedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) // 1 day ago
        }
      ];

      await Submission.insertMany(testSubmissions);
      console.log(`Created ${testSubmissions.length} test submissions`);
    }

    console.log('Test data creation completed!');
    console.log('You can now login with:');
    console.log('Student: student@test.com / password123');
    console.log('Teacher: teacher@test.com / password123');
    
  } catch (error) {
    console.error('Error creating test data:', error);
  } finally {
    await mongoose.disconnect();
  }
};

createTestData();