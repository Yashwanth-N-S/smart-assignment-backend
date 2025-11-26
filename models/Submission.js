const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String },
  files: [{ filename: String, path: String }],
  marks: { type: Number, default: null },
  feedback: { type: String, default: '' },
  submittedAt: { type: Date, default: Date.now },
  gradedAt: { type: Date },
  plagiarismScore: { type: Number, default: 0 },
  plagiarismResults: [{
    submissionId: mongoose.Schema.Types.ObjectId,
    studentName: String,
    similarity: Number,
    flagged: Boolean
  }]
}, { timestamps: true });

module.exports = mongoose.model('Submission', submissionSchema);