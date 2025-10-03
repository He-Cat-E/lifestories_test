const OpenAI = require('openai');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function chatCompletion(messages, options = {}) {
  const { model = 'gpt-4o-mini', temperature = 0.7, max_tokens } = options;
  const response = await openai.chat.completions.create({
    model,
    messages,
    temperature,
    max_tokens,
  });
  return response.choices?.[0]?.message?.content || '';
}

function cleanTranscriptForNarrative(transcript) {
  // Remove obvious non-story chatter like greetings, mic checks, repetitions, and filler
  let text = String(transcript || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const removalPatterns = [
    /\b(hello|hi|hey|good\s+(morning|afternoon|evening))\b[,!\.]?/gi,
    /\b(can\s+you\s+hear\s+me(\s+now)?|are\s+you\s+there)\b[?!,.]*/gi,
    /\b(test(ing)?|mic(rophone)?\s+check|one\s+two(\s+three)?)\b[,.!]?/gi,
    /\b(um+|uh+|erm+|hmm+)\b/gi,
    /\b(ok(ay)?|alright|you\s+know|like)\b/gi,
  ];
  for (const pat of removalPatterns) {
    text = text.replace(pat, ' ');
  }
  // Collapse repeated words and common stutters
  text = text.replace(/\b(\w+)(\s+\1){1,}\b/gi, '$1');
  // Remove leading/trailing punctuation and extra spaces
  text = text.replace(/\s+/g, ' ').replace(/^[-–—,:;\s]+|[-–—,:;\s]+$/g, '').trim();
  return text;
}

async function classifyEndOfStory(windowText) {
  const prompt = [
    { role: 'system', content: 'You are a classifier that decides if a user has finished telling a self-contained life story.' },
    { role: 'user', content: `Recent transcript window:\n${windowText}\nReturn JSON: {"end_of_story": true|false, "confidence": 0..1, "reason": "string"}` },
  ];
  const raw = await chatCompletion(prompt, { temperature: 0 });
  try {
    const json = JSON.parse(raw.trim());
    return json;
  } catch {
    return { end_of_story: false, confidence: 0.0, reason: 'parse_error' };
  }
}

async function classifyContinueOrNew(utterance) {
  const prompt = [
    { role: 'system', content: 'You are a classifier that decides if the user intends to CONTINUE the previous saved story or START a NEW story, based only on the latest utterance.' },
    { role: 'user', content: `Utterance:\n${utterance}\nReturn JSON exactly as: {"intent": "continue"|"new"|"unknown", "confidence": 0..1}` },
  ];
  const raw = await chatCompletion(prompt, { temperature: 0 });
  try {
    const json = JSON.parse(raw.trim());
    if (json && (json.intent === 'continue' || json.intent === 'new' || json.intent === 'unknown')) return json;
  } catch {}
  return { intent: 'unknown', confidence: 0.0 };
}

async function generateTitleAndSynopsis(storyText) {
  const cleaned = cleanTranscriptForNarrative(storyText);
  const messages = [
    { role: 'system', content: 'You create evocative, concise titles (≤7 words) and a 1–2 sentence synopsis, avoiding clichés. Ignore greetings, mic checks, and non-story chatter. CRITICAL: This is the storyteller\'s own personal story. ALWAYS write the synopsis in first person using "I", "my", "me", "myself". NEVER use third person like "The Narrator", "The storyteller", "The person", "They", "He/She". Convert any third-person references to first-person. Write as if the person is describing their own experience directly.' },
    { role: 'user', content: `Text:\n${cleaned}\nReturn JSON with keys: title, synopsis.` },
  ];
  const raw = await chatCompletion(messages, { temperature: 0.7 });
  try {
    return JSON.parse(raw.trim());
  } catch {
    return { title: 'Untitled Story', synopsis: '' };
  }
}

async function craftNarrativeFromTranscript(transcript) {
  const cleaned = cleanTranscriptForNarrative(transcript);
  const wordCount = String(cleaned || '').trim().split(/\s+/).filter(Boolean).length;
  // Adaptive length: longer narrative for longer transcripts, still concise
  const wordLimit = (
    wordCount <= 180 ? 220 :
    wordCount <= 500 ? 450 :
    wordCount <= 1200 ? 800 :
    1200
  );
  // Rough token ceiling (tokens ≈ words * 1.5), with guardrails
  const maxTokens = Math.min(4000, Math.max(320, Math.round(wordLimit * 1.5)));

  const system = [
    'You are a careful editor.',
    'Rewrite the first-person transcript into a warm, clear life story narrative that preserves the speaker\'s meaning, details, and voice.',
    `Target length: ≤ ${wordLimit} words. Use 1–3 short paragraphs depending on length.`,
    'Use ONLY information explicitly present in the transcript. Do not invent, infer, speculate, or add outside knowledge. If a detail is not stated, omit it. Remove filler words. Keep names/places/dates exactly as given. Maintain first-person tone and chronology.',
    'Exclude greetings, mic checks, repetition, and conversation management like "can you hear me", "hello", or system prompts. Focus only on story content and meaningful details.',
    'CRITICAL: This is the storyteller\'s own personal story. ALWAYS maintain first-person perspective using "I", "my", "me", "myself". NEVER use third person like "The Narrator", "The storyteller", "The person", "They", "He/She". Convert any third-person references to first-person. Write as if the person is telling their own story directly.',
  ].join(' ');

  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: `Transcript (verbatim, cleaned of non-story chatter):\n${cleaned}\nReturn ONLY the cleaned narrative text.` },
  ];
  const raw = await chatCompletion(messages, { temperature: 0.35, max_tokens: maxTokens });
  return (raw || '').trim();
}

module.exports = { chatCompletion, classifyEndOfStory, classifyContinueOrNew, generateTitleAndSynopsis, craftNarrativeFromTranscript };