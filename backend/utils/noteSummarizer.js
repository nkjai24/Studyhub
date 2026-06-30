/**
 * noteSummarizer.js — Pure rule-based text analysis (NO AI, NO external APIs)
 *
 * Features:
 * - Keyword extraction via word frequency (stopword filtered)
 * - Key points via first-sentence-per-paragraph
 * - Section detection via markdown headings
 * - Word count + reading time
 * - Difficulty estimate (Flesch reading ease approximation)
 * - Reading level (grade level indicator)
 */

// Common English stopwords to filter out of keywords
const STOPWORDS = new Set([
  'a','an','the','and','or','but','in','on','at','to','for','of','with','by',
  'from','is','are','was','were','be','been','being','have','has','had','do',
  'does','did','will','would','could','should','may','might','shall','can',
  'not','no','nor','so','yet','both','either','neither','each','few','more',
  'most','other','some','such','than','then','too','very','just','also','as',
  'if','this','that','these','those','it','its','he','she','they','we','i',
  'you','my','your','his','her','our','their','what','which','who','whom',
  'when','where','why','how','all','any','both','each','here','there','once',
  'about','above','after','before','between','into','through','during','while'
]);

/**
 * Clean and tokenize text into words
 */
function tokenize(text) {
  return text
    .replace(/```[\s\S]*?```/g, '') // strip code blocks
    .replace(/[#*_`~>\[\]()!]/g, ' ') // strip markdown symbols
    .replace(/https?:\/\/\S+/g, '') // strip URLs
    .toLowerCase()
    .split(/\W+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w));
}

/**
 * Extract top N keywords by frequency
 */
function extractKeywords(text, n = 10) {
  const words = tokenize(text);
  const freq = {};
  for (const w of words) {
    freq[w] = (freq[w] || 0) + 1;
  }
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([word, count]) => ({ word, count }));
}

/**
 * Extract key points: first meaningful sentence from each paragraph
 */
function extractKeyPoints(text) {
  const paragraphs = text
    .replace(/```[\s\S]*?```/g, '') // strip code blocks
    .split(/\n{2,}/)
    .map(p => p.replace(/^[#\s*>-]+/, '').trim())
    .filter(p => p.length > 30);

  const points = [];
  for (const para of paragraphs) {
    // Take first sentence (ends with . ! ?)
    const match = para.match(/[^.!?]*[.!?]/);
    const sentence = match ? match[0].trim() : para.substring(0, 120).trim();
    if (sentence.length > 20) {
      points.push(sentence);
    }
    if (points.length >= 8) break;
  }
  return points;
}

/**
 * Detect markdown section headings
 */
function detectSections(text) {
  const lines = text.split('\n');
  const sections = [];
  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)/);
    const h2 = line.match(/^##\s+(.+)/);
    const h3 = line.match(/^###\s+(.+)/);
    const bold = line.match(/^\*\*(.+)\*\*/);
    if (h1) sections.push({ level: 1, title: h1[1].trim() });
    else if (h2) sections.push({ level: 2, title: h2[1].trim() });
    else if (h3) sections.push({ level: 3, title: h3[1].trim() });
    else if (bold) sections.push({ level: 3, title: bold[1].trim() });
  }
  return sections;
}

/**
 * Word count (excluding code blocks and markdown)
 */
function wordCount(text) {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[#*_`~>\[\]()!]/g, ' ');
  return cleaned.split(/\s+/).filter(w => w.length > 0).length;
}

/**
 * Estimated reading time at 200 wpm (average silent reading speed)
 */
function readingTime(wc) {
  const minutes = Math.ceil(wc / 200);
  if (minutes < 1) return '< 1 min';
  if (minutes === 1) return '1 min';
  return `${minutes} mins`;
}

/**
 * Flesch Reading Ease approximation
 * Based on average sentence length and average syllable count.
 * Score 0-100. Higher = easier.
 */
function fleschScore(text) {
  const cleaned = text.replace(/```[\s\S]*?```/g, '').replace(/[#*_`~>\[\]()!]/g, ' ');
  const sentences = cleaned.split(/[.!?]+/).filter(s => s.trim().length > 5);
  const words = cleaned.split(/\s+/).filter(w => w.length > 0);
  
  if (sentences.length === 0 || words.length === 0) return 60;

  const avgSentenceLength = words.length / sentences.length;

  // Approximate syllables: count vowel groups per word
  const syllableCount = words.reduce((total, word) => {
    const matches = word.toLowerCase().replace(/[^a-z]/g, '').match(/[aeiouy]+/g);
    return total + Math.max(1, matches ? matches.length : 1);
  }, 0);
  const avgSyllables = syllableCount / words.length;

  const score = 206.835 - (1.015 * avgSentenceLength) - (84.6 * avgSyllables);
  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Convert Flesch score to difficulty label
 */
function difficultyLabel(score) {
  if (score >= 80) return { label: 'Very Easy', color: 'green' };
  if (score >= 65) return { label: 'Easy', color: 'lime' };
  if (score >= 50) return { label: 'Moderate', color: 'yellow' };
  if (score >= 30) return { label: 'Difficult', color: 'orange' };
  return { label: 'Very Difficult', color: 'red' };
}

/**
 * Convert Flesch score to US grade reading level (Flesch-Kincaid approximation)
 */
function readingLevel(text) {
  const cleaned = text.replace(/```[\s\S]*?```/g, '').replace(/[#*_`~>\[\]()!]/g, ' ');
  const sentences = cleaned.split(/[.!?]+/).filter(s => s.trim().length > 5);
  const words = cleaned.split(/\s+/).filter(w => w.length > 0);

  if (sentences.length === 0 || words.length === 0) return 'Grade 8';

  const avgSentenceLength = words.length / sentences.length;
  const syllableCount = words.reduce((total, word) => {
    const matches = word.toLowerCase().replace(/[^a-z]/g, '').match(/[aeiouy]+/g);
    return total + Math.max(1, matches ? matches.length : 1);
  }, 0);
  const avgSyllables = syllableCount / words.length;

  const grade = Math.round(0.39 * avgSentenceLength + 11.8 * avgSyllables - 15.59);
  const clamped = Math.max(1, Math.min(16, grade));

  if (clamped <= 5) return `Grade ${clamped} (Elementary)`;
  if (clamped <= 8) return `Grade ${clamped} (Middle School)`;
  if (clamped <= 12) return `Grade ${clamped} (High School)`;
  return `Grade ${clamped}+ (College Level)`;
}

/**
 * Generate a short automatic summary sentence
 */
function shortSummary(text, keywords) {
  const wc = wordCount(text);
  const topWords = keywords.slice(0, 5).map(k => k.word).join(', ');
  const sectionCount = detectSections(text).length;
  return `This note covers ${wc} words across ${sectionCount > 0 ? `${sectionCount} sections` : 'multiple topics'}, focusing on: ${topWords || 'general content'}.`;
}

/**
 * Main summarizer function — called by the route
 */
function summarize(text) {
  if (!text || text.trim().length === 0) {
    return null;
  }

  const wc = wordCount(text);
  const keywords = extractKeywords(text, 12);
  const flesch = fleschScore(text);
  const difficulty = difficultyLabel(flesch);

  return {
    wordCount: wc,
    readingTime: readingTime(wc),
    readingLevel: readingLevel(text),
    difficulty: difficulty.label,
    difficultyColor: difficulty.color,
    fleschScore: flesch,
    keywords,
    keyPoints: extractKeyPoints(text),
    sections: detectSections(text),
    shortSummary: shortSummary(text, keywords)
  };
}

module.exports = { summarize, extractKeywords, extractKeyPoints, detectSections, wordCount, readingTime };
