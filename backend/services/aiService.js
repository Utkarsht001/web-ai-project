const { retrieveUniversityContext } = require('./universityService');

const FALLBACK_GEMINI_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite',
  'gemma-4-26b-a4b-it'
];

const modelCooldownUntil = new Map();
const responseCache = new Map();
let lastHealthyModel = null;
let hfDisabledUntil = 0;
let hfDisabledReason = '';
let geminiRasterDisabledUntil = 0;
let geminiRasterReason = '';

const CACHE_TTL_MS = 10 * 60 * 1000;

class AIServiceError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = 'AIServiceError';
    this.statusCode = statusCode;
  }
}

function getCachedResponse(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedResponse(key, value) {
  if (responseCache.size >= 60) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function clearAIServiceStateForTests() {
  modelCooldownUntil.clear();
  responseCache.clear();
  lastHealthyModel = null;
  hfDisabledUntil = 0;
  hfDisabledReason = '';
  geminiRasterDisabledUntil = 0;
  geminiRasterReason = '';
}

function getGeminiKey() {
  const key = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
  if (!key || key.includes('your_') || key.trim() === '') return null;
  return key.trim();
}

function getHfKey() {
  const key = process.env.HF_API_KEY || '';
  if (!key || key.includes('your_') || key.trim() === '') return null;
  return key.trim();
}

function getCandidateModels() {
  const preferred = (process.env.GEMINI_MODEL || 'gemini-flash-lite-latest').trim();
  const ordered = [lastHealthyModel, preferred, ...FALLBACK_GEMINI_MODELS];
  const unique = [...new Set(ordered.filter(Boolean))];
  const now = Date.now();
  const active = unique.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  return active.length > 0 ? active : unique;
}

/**
 * Calls Google Gemini API with automatic fallback across healthy models.
 * Throws AIServiceError if GEMINI_API_KEY is missing or all models fail.
 */
async function callGemini({
  prompt,
  systemInstruction,
  contents,
  inlineImage,
  maxOutputTokens = 900,
  timeoutMs = 10000
}) {
  const apiKey = getGeminiKey();
  if (!apiKey) {
    throw new AIServiceError(
      'GEMINI_API_KEY is not configured in backend environment variables.',
      503
    );
  }

  const payload = {
    generationConfig: {
      maxOutputTokens,
      temperature: 0.7
    }
  };

  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  if (contents && Array.isArray(contents)) {
    payload.contents = contents;
  } else {
    const parts = [{ text: prompt }];
    if (inlineImage && inlineImage.data && inlineImage.mimeType) {
      parts.push({
        inlineData: {
          mimeType: inlineImage.mimeType,
          data: inlineImage.data
        }
      });
    }
    payload.contents = [{ role: 'user', parts }];
  }

  const models = getCandidateModels();
  const errors = [];

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        let detail = errText.slice(0, 220);
        try {
          const parsedErr = JSON.parse(errText);
          detail = parsedErr?.error?.message || detail;
        } catch (_e) {
          // keep raw slice
        }
        errors.push(`${model} (HTTP ${response.status}): ${detail}`);

        const cooldownMs =
          response.status === 404
            ? 60 * 60 * 1000
            : response.status === 429
            ? 3 * 60 * 1000
            : 60 * 1000;
        modelCooldownUntil.set(model, Date.now() + cooldownMs);
        console.warn(`[AI] ${model} failed HTTP ${response.status}: ${detail}`);
        continue;
      }

      const data = await response.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || '')
          .join('\n')
          .trim() || '';

      if (text) {
        lastHealthyModel = model;
        modelCooldownUntil.delete(model);
        return { text, model };
      }

      errors.push(`${model}: empty candidate response`);
    } catch (err) {
      errors.push(`${model}: ${err.message}`);
      modelCooldownUntil.set(model, Date.now() + 60 * 1000);
      console.warn(`[AI] ${model} request error: ${err.message}`);
    }
  }

  const summary = errors.join(' | ') || 'Unknown AI provider failure';
  console.error(`[AI] All Gemini models failed: ${summary}`);
  throw new AIServiceError(`AI generation failed across Gemini models: ${summary}`, 502);
}

/**
 * Project 8 & 12: AI Text Generation
 */
async function generateText({ prompt, tone = 'Professional', length = 'Medium' }) {
  const cacheKey = `text:${tone}:${length}:${prompt}`;
  const cached = process.env.NODE_ENV !== 'test' ? getCachedResponse(cacheKey) : null;
  if (cached) return { ...cached, cached: true };

  const maxTokens = length === 'Short' ? 350 : length === 'Long' ? 1100 : 650;
  const systemInstruction = `You are AI Text Studio by Utkarsh Tripathi. Respond in clean Markdown formatting with headings and bullet points where helpful. Tone: ${tone}. Target length: ${length}.`;
  const live = await callGemini({ prompt, systemInstruction, maxOutputTokens: maxTokens });
  const result = { text: live.text, provider: 'gemini', model: live.model };
  if (process.env.NODE_ENV !== 'test') {
    setCachedResponse(cacheKey, result);
  }
  return result;
}

/**
 * Normalizes conversation history into alternating user/model turns for Gemini,
 * removing leading assistant greeting messages and avoiding duplicate trailing user messages.
 */
function buildGeminiConversation(history = [], currentMessage) {
  const raw = Array.isArray(history) ? history.slice(-12) : [];
  const normalized = [];

  for (const msg of raw) {
    const text = String(msg?.content || '').trim();
    if (!text) continue;
    const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';

    // Gemini requires conversation history to start with a 'user' turn
    if (normalized.length === 0 && role === 'model') continue;

    // Avoid consecutive messages with the same role
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n${text}`;
    } else {
      normalized.push({ role, parts: [{ text }] });
    }
  }

  const trimmedCurrent = String(currentMessage || '').trim();
  const last = normalized[normalized.length - 1];
  if (!last || last.role !== 'user' || last.parts[0].text !== trimmedCurrent) {
    if (last && last.role === 'user') {
      normalized[normalized.length - 1] = { role: 'user', parts: [{ text: trimmedCurrent }] };
    } else {
      normalized.push({ role: 'user', parts: [{ text: trimmedCurrent }] });
    }
  }

  return normalized;
}

/**
 * Project 9: Real AI-Powered University Helpdesk Chatbot with Grounded Retrieval
 */
const CAMPUS_SYSTEM_PROMPT = `You are "Campus Assistant — Built by Utkarsh Tripathi", an accurate, helpful university helpdesk AI assistant.
Rules:
1. Answer the user's specific question directly using natural language and conversation history for follow-ups.
2. Whenever verified university context is provided below, ground your answer in those facts and include relevant clickable Markdown source links (e.g., [Official Website](https://...)).
3. Cover admissions, courses/departments, campus facilities, hostels, schedules, eligibility, placements, fees, location, and contact details accurately.
4. NEVER invent unverified fee numbers, exact cutoff ranks, admission dates, or placement package statistics. If exact verified figures are not in the retrieved context, clearly state that verified figures are not available here and link to the official university admissions/website page.
5. Support any university the user asks about, not just one institution.`;

async function campusChat({ message, history = [] }) {
  const conversation = buildGeminiConversation(history, message);
  const retrieval = await retrieveUniversityContext(message, history);

  const canCache =
    conversation.length <= 1 &&
    process.env.NODE_ENV !== 'test' &&
    !retrieval.contextText;
  const cacheKey = `chat:${message.trim().toLowerCase()}`;
  if (canCache) {
    const cached = getCachedResponse(cacheKey);
    if (cached) return { ...cached, cached: true };
  }

  const systemWithContext = retrieval.contextText
    ? `${CAMPUS_SYSTEM_PROMPT}\n\nRetrieved University Knowledge:\n${retrieval.contextText}`
    : CAMPUS_SYSTEM_PROMPT;

  const live = await callGemini({
    systemInstruction: systemWithContext,
    contents: conversation,
    maxOutputTokens: 700,
    timeoutMs: 12000
  });

  let reply = live.text;
  if (retrieval.sources.length > 0 && !reply.includes('http')) {
    const linksBlock = retrieval.sources
      .slice(0, 3)
      .map((s) => `- [${s.label}](${s.url})`)
      .join('\n');
    reply = `${reply}\n\n**Verified Sources:**\n${linksBlock}`;
  }

  const result = {
    reply,
    provider: 'gemini',
    model: live.model,
    subject: retrieval.subject || null,
    sources: retrieval.sources
  };
  if (canCache) setCachedResponse(cacheKey, result);
  return result;
}

/**
 * Project 10: ContentCraft AI (Blogs, Emails, Social Captions)
 */
async function generateMarketingContent({
  type = 'blog',
  topic,
  audience = 'Tech Professionals',
  tone = 'Engaging',
  keywords = ''
}) {
  const cacheKey = `content:${type}:${topic}:${audience}:${tone}:${keywords}`;
  const cached = process.env.NODE_ENV !== 'test' ? getCachedResponse(cacheKey) : null;
  if (cached) return { ...cached, cached: true };

  const prompts = {
    blog: `Write a structured SEO-friendly blog post about "${topic}" for "${audience}". Tone: ${tone}. Naturally include keywords: ${keywords || 'innovation, productivity'}. Include a catchy title, intro, 3 subheadings, and conclusion.`,
    email: `Write a polished professional email about "${topic}" addressed to "${audience}". Tone: ${tone}. Include Subject Line, Greeting, Body, Clear Call-to-Action, and Sign-off. Keywords: ${keywords}.`,
    social: `Write 3 engaging social media captions (LinkedIn, X/Twitter, Instagram) about "${topic}" targeting "${audience}". Tone: ${tone}. Include relevant emojis and hashtags using keywords: ${keywords}.`
  };

  const prompt = prompts[type] || prompts.blog;
  const live = await callGemini({
    prompt,
    systemInstruction:
      'You are ContentCraft AI by Utkarsh Tripathi, an expert digital content strategist.',
    maxOutputTokens: 750
  });

  const resObj = { content: live.text, provider: 'gemini', model: live.model };
  if (process.env.NODE_ENV !== 'test') {
    setCachedResponse(cacheKey, resObj);
  }
  return resObj;
}

async function generateViaHuggingFace(prompt, hfKey) {
  const now = Date.now();
  const routerErrors = [];

  if (hfDisabledUntil <= now) {
    try {
      const url =
        'https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-3-medium-diffusers';
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfKey}`,
          'Content-Type': 'application/json'
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ inputs: prompt })
      });

      if (response.ok) {
        const contentType = response.headers.get('content-type') || 'image/png';
        if (contentType.startsWith('image/')) {
          const buffer = Buffer.from(await response.arrayBuffer());
          return {
            imageUrl: `data:${contentType};base64,${buffer.toString('base64')}`,
            provider: 'huggingface',
            model: 'stabilityai/stable-diffusion-3-medium-diffusers',
            prompt
          };
        }
      } else {
        const errBody = await response.text().catch(() => '');
        const msg =
          response.status === 402
            ? 'Hugging Face Inference Providers credits exhausted (HTTP 402).'
            : `Hugging Face Router HTTP ${response.status}: ${errBody.slice(0, 120)}`;
        hfDisabledReason = msg;
        hfDisabledUntil = Date.now() + (response.status === 402 ? 5 * 60 * 1000 : 60 * 1000);
        routerErrors.push(msg);
      }
    } catch (err) {
      routerErrors.push(`HF Router error: ${err.message}`);
    }
  } else if (hfDisabledReason) {
    routerErrors.push(hfDisabledReason);
  }

  // Hugging Face Space Gradio API (black-forest-labs/FLUX.1-schnell)
  const spaceHeaders = {
    'Content-Type': 'application/json',
    ...(hfKey ? { Authorization: `Bearer ${hfKey}` } : {})
  };
  const submitRes = await fetch(
    'https://black-forest-labs-flux-1-schnell.hf.space/gradio_api/call/infer',
    {
      method: 'POST',
      headers: spaceHeaders,
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ data: [prompt, 0, true, 768, 512, 4] })
    }
  );
  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    throw new Error(
      `${routerErrors.join(' | ')} | HF FLUX Space submit HTTP ${submitRes.status}: ${errText.slice(0, 120)}`
    );
  }
  const { event_id: eventId } = await submitRes.json();
  if (!eventId) {
    throw new Error('HF FLUX Space did not return an event_id');
  }

  const sseRes = await fetch(
    `https://black-forest-labs-flux-1-schnell.hf.space/gradio_api/call/infer/${eventId}`,
    {
      headers: hfKey ? { Authorization: `Bearer ${hfKey}` } : {},
      signal: AbortSignal.timeout(25000)
    }
  );
  if (!sseRes.ok) {
    throw new Error(`HF FLUX Space stream HTTP ${sseRes.status}`);
  }
  const sseText = await sseRes.text();
  const dataMatch = sseText.match(/event:\s*complete[\s\S]*?data:\s*(\[[\s\S]*?\])\s*(?:\n|$)/);
  if (!dataMatch) {
    throw new Error(`HF FLUX Space returned no complete image event: ${sseText.slice(0, 160)}`);
  }
  const parsed = JSON.parse(dataMatch[1]);
  const fileUrl = parsed?.[0]?.url;
  if (!fileUrl) {
    throw new Error('HF FLUX Space response missing image URL');
  }

  const imgRes = await fetch(fileUrl, {
    headers: hfKey ? { Authorization: `Bearer ${hfKey}` } : {},
    signal: AbortSignal.timeout(15000)
  });
  if (!imgRes.ok) {
    throw new Error(`Failed to fetch generated FLUX image (HTTP ${imgRes.status})`);
  }
  const imgMime = imgRes.headers.get('content-type') || 'image/webp';
  const imgBuf = Buffer.from(await imgRes.arrayBuffer());
  if (imgBuf.byteLength < 1024) {
    throw new Error('HF FLUX Space returned an unexpectedly small image payload');
  }

  return {
    imageUrl: `data:${imgMime};base64,${imgBuf.toString('base64')}`,
    provider: 'huggingface-flux',
    model: 'black-forest-labs/FLUX.1-schnell',
    prompt
  };
}

async function generateViaGeminiImage(prompt, geminiKey) {
  const now = Date.now();
  if (geminiRasterDisabledUntil > now) {
    throw new Error(geminiRasterReason || 'Gemini image model temporarily unavailable');
  }

  for (const imgModel of ['gemini-3.1-flash-image', 'gemini-2.5-flash-image']) {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${imgModel}:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `Generate a high-quality image of: ${prompt}` }] }],
          generationConfig: { responseModalities: ['IMAGE', 'TEXT'] }
        })
      }
    );

    if (r.ok) {
      const d = await r.json();
      const imgPart = d?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (imgPart) {
        return {
          imageUrl: `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`,
          provider: 'gemini-image',
          model: imgModel,
          prompt
        };
      }
      throw new Error(`Gemini (${imgModel}) returned no image data.`);
    }

    const errText = await r.text().catch(() => '');
    const reason =
      r.status === 429
        ? `Gemini image model (${imgModel}) quota exceeded (HTTP 429).`
        : `Gemini image model (${imgModel}) failed HTTP ${r.status}: ${errText.slice(0, 140)}`;
    if (r.status === 429) {
      geminiRasterReason = reason;
      geminiRasterDisabledUntil = Date.now() + 5 * 60 * 1000;
    }
    throw new Error(reason);
  }
  throw new Error('No Gemini image model available');
}

async function generateViaPollinations(prompt) {
  const seed = Math.floor(Math.random() * 1000000);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    prompt
  )}?width=768&height=512&nologo=true&seed=${seed}`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'VisionAIStudio/1.0' },
    signal: AbortSignal.timeout(25000)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Pollinations returned HTTP ${response.status}: ${errText.slice(0, 140)}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    throw new Error(`Pollinations returned non-image content-type: ${contentType}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength < 1024) {
    throw new Error('Pollinations returned an unexpectedly empty image payload.');
  }

  return {
    imageUrl: `data:${contentType};base64,${buffer.toString('base64')}`,
    provider: 'pollinations',
    model: 'flux-diffusion',
    prompt
  };
}

/**
 * Project 11: VisionAI Studio — Real Text-to-Image Generation (NO procedural fallbacks)
 */
async function generateImageFromPrompt(prompt, { skipCache = false } = {}) {
  const trimmed = String(prompt || '').trim();
  if (!trimmed) {
    throw new AIServiceError('Image prompt cannot be empty.', 400);
  }

  const cacheKey = `img:${trimmed.toLowerCase()}`;
  if (!skipCache && process.env.NODE_ENV !== 'test') {
    const cached = getCachedResponse(cacheKey);
    if (cached) return { ...cached, cached: true };
  }

  const configuredProvider = (process.env.IMAGE_PROVIDER || 'auto').trim().toLowerCase();
  const hfKey = getHfKey();
  const geminiKey = getGeminiKey();
  const errors = [];

  const attemptOrder =
    configuredProvider === 'auto'
      ? ['huggingface', 'gemini', 'pollinations']
      : [configuredProvider];

  for (const provider of attemptOrder) {
    try {
      if (provider === 'huggingface') {
        if (!hfKey) {
          errors.push('huggingface: HF_API_KEY not configured');
          continue;
        }
        const resObj = await generateViaHuggingFace(trimmed, hfKey);
        if (process.env.NODE_ENV !== 'test') setCachedResponse(cacheKey, resObj);
        return resObj;
      }

      if (provider === 'gemini') {
        if (!geminiKey) {
          errors.push('gemini: GEMINI_API_KEY not configured');
          continue;
        }
        const resObj = await generateViaGeminiImage(trimmed, geminiKey);
        if (process.env.NODE_ENV !== 'test') setCachedResponse(cacheKey, resObj);
        return resObj;
      }

      if (provider === 'pollinations') {
        const resObj = await generateViaPollinations(trimmed);
        if (process.env.NODE_ENV !== 'test') setCachedResponse(cacheKey, resObj);
        return resObj;
      }

      errors.push(`Unsupported IMAGE_PROVIDER "${provider}"`);
    } catch (err) {
      console.warn(`[VisionAI] Provider ${provider} failed: ${err.message}`);
      errors.push(`${provider}: ${err.message}`);
    }
  }

  const detail = errors.join(' | ');
  console.error(`[VisionAI] Real image generation failed: ${detail}`);
  throw new AIServiceError(`Image generation failed: ${detail}`, 502);
}

async function captionImage({ base64Data, mimeType }) {
  const live = await callGemini({
    prompt:
      'Describe this image vividly in 2-3 sentences and provide 6 relevant social media hashtags at the end.',
    inlineImage: { data: base64Data, mimeType },
    maxOutputTokens: 400
  });

  const hashtagMatches = live.text.match(/#[A-Za-z0-9_]+/g) || ['#VisionAI', '#Photography', '#AI'];
  return {
    caption: live.text,
    hashtags: hashtagMatches,
    provider: 'gemini-vision',
    model: live.model
  };
}

/**
 * Project 14: Capstone Study Companion (Summarize Notes + Generate Quiz)
 */
async function summarizeAndQuiz({ title, sourceText, subject = 'General' }) {
  const prompt = `Analyze these study notes titled "${title}" (Subject: ${subject}):\n\n${sourceText}\n\nReturn strict JSON ONLY with keys:\n- "summary": concise bullet-point markdown summary\n- "quiz": array of 3 objects, each having "question" (string), "options" (4 strings), "answerIndex" (0-3 integer), "explanation" (string).`;

  const live = await callGemini({
    prompt,
    systemInstruction: 'Return valid JSON only without markdown fences.',
    maxOutputTokens: 1100
  });

  try {
    const cleaned = live.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!parsed.summary || !Array.isArray(parsed.quiz) || parsed.quiz.length === 0) {
      throw new Error('Missing summary or quiz fields in Gemini response');
    }
    return { ...parsed, provider: 'gemini', model: live.model };
  } catch (err) {
    console.error(`[StudyAI] Failed to parse Gemini quiz JSON: ${err.message}`);
    throw new AIServiceError(
      `AI study pack generation returned invalid format: ${err.message}`,
      502
    );
  }
}

module.exports = {
  AIServiceError,
  generateText,
  campusChat,
  generateMarketingContent,
  generateImageFromPrompt,
  captionImage,
  summarizeAndQuiz,
  getGeminiKey,
  getHfKey,
  buildGeminiConversation,
  clearAIServiceStateForTests
};
