// Simple plagiarism detection using text similarity
const calculateSimilarity = (text1, text2) => {
  if (!text1 || !text2) return 0;
  
  // Normalize texts
  const normalize = (text) => text.toLowerCase().replace(/[^\w\s]/g, '').trim();
  const t1 = normalize(text1);
  const t2 = normalize(text2);
  
  if (t1 === t2) return 100;
  
  // Split into words
  const words1 = t1.split(/\s+/);
  const words2 = t2.split(/\s+/);
  
  // Calculate Jaccard similarity
  const set1 = new Set(words1);
  const set2 = new Set(words2);
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  
  const jaccardSimilarity = intersection.size / union.size;
  
  // Calculate sequence similarity
  const sequenceSimilarity = calculateSequenceSimilarity(words1, words2);
  
  // Weighted average
  const similarity = (jaccardSimilarity * 0.6 + sequenceSimilarity * 0.4) * 100;
  
  return Math.round(similarity);
};

const calculateSequenceSimilarity = (arr1, arr2) => {
  const longer = arr1.length > arr2.length ? arr1 : arr2;
  const shorter = arr1.length > arr2.length ? arr2 : arr1;
  
  if (longer.length === 0) return 0;
  
  let matches = 0;
  const used = new Set();
  
  for (let i = 0; i < shorter.length; i++) {
    for (let j = 0; j < longer.length; j++) {
      if (!used.has(j) && shorter[i] === longer[j]) {
        matches++;
        used.add(j);
        break;
      }
    }
  }
  
  return matches / longer.length;
};

const checkPlagiarism = async (currentSubmission, allSubmissions) => {
  const results = [];
  
  for (const submission of allSubmissions) {
    if (submission._id.toString() === currentSubmission._id.toString()) continue;
    
    const similarity = calculateSimilarity(currentSubmission.content, submission.content);
    
    if (similarity > 30) { // Threshold for flagging
      results.push({
        submissionId: submission._id,
        studentName: submission.student.name,
        similarity: similarity,
        flagged: similarity > 70
      });
    }
  }
  
  return results.sort((a, b) => b.similarity - a.similarity);
};

module.exports = { calculateSimilarity, checkPlagiarism };