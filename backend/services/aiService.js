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
let hfDisabledNotice = '';
let geminiRasterDisabledUntil = 0;
let geminiRasterNotice = '';

const CACHE_TTL_MS = 10 * 60 * 1000;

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

async function callGemini({ prompt, systemInstruction, contents, inlineImage, maxOutputTokens = 900, timeoutMs = 7500 }) {
  const apiKey = getGeminiKey();
  if (!apiKey || process.env.NODE_ENV === 'test') {
    return null;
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
  let lastError = null;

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
        const errText = await response.text();
        lastError = new Error(`Gemini API (${model}, ${response.status}): ${errText}`);
        const cooldownMs =
          response.status === 404
            ? 60 * 60 * 1000
            : response.status === 429
            ? 3 * 60 * 1000
            : 60 * 1000;
        modelCooldownUntil.set(model, Date.now() + cooldownMs);
        console.warn(`[AI] ${model} returned ${response.status}; cooled down for ${cooldownMs / 1000}s`);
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
    } catch (err) {
      lastError = err;
      modelCooldownUntil.set(model, Date.now() + 60 * 1000);
      console.warn(`[AI] ${model} failed: ${err.message}`);
    }
  }

  if (lastError) {
    console.warn('[AI] All Gemini candidate models failed:', lastError.message);
  }
  return null;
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
  if (live) {
    const result = { text: live.text, provider: 'gemini', model: live.model };
    setCachedResponse(cacheKey, result);
    return result;
  }

  const lengthNote =
    length === 'Short'
      ? 'Concise executive brief'
      : length === 'Long'
      ? 'Comprehensive deep-dive analysis'
      : 'Balanced structured overview';

  const fallback = [
    `## ${prompt.slice(0, 80)}`,
    ``,
    `**Tone:** ${tone} · **Depth:** ${lengthNote}`,
    ``,
    `### Key Takeaways`,
    `- **Core Concept:** ${prompt} is best approached by breaking goals into modular, measurable milestones.`,
    `- **Practical Execution:** Combine clear problem framing, iterative testing, and user-centered design for reliable outcomes.`,
    `- **Next Action:** Validate assumptions early with a working prototype and refine based on real feedback.`,
    ``,
    length === 'Long'
      ? `### Strategic Breakdown\n1. **Foundation & Architecture:** Establish clean conventions, security defaults, and maintainable separation of concerns.\n2. **Implementation & Iteration:** Build core features first, verify edge cases, and monitor performance metrics.\n3. **Deployment & Polish:** Document configuration clearly and automate health checks before launch.\n`
      : '',
    `> *Generated in Demo Mode by AI Text Studio (add \`GEMINI_API_KEY\` in \`backend/.env\` for live Gemini responses).*`
  ]
    .filter(Boolean)
    .join('\n');

  return { text: fallback, provider: 'demo-fallback', model: 'simulated-gemini' };
}

/**
 * Project 9: Campus Helpdesk Chatbot
 */
const CAMPUS_SYSTEM_PROMPT = `You are "Campus Assistant — Built by Utkarsh Tripathi", a helpful, accurate university helpdesk assistant. Answer questions about admissions, academic courses, campus facilities (library, labs, hostels, sports), and academic schedules concisely and warmly.`;

async function campusChat({ message, history = [] }) {
  const canCache = history.length <= 1 && process.env.NODE_ENV !== 'test';
  const cacheKey = `chat:${message.trim().toLowerCase()}`;
  if (canCache) {
    const cached = getCachedResponse(cacheKey);
    if (cached) return { ...cached, cached: true };
  }

  const formattedHistory = history
    .slice(-8)
    .map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(msg.content || '') }]
    }));

  formattedHistory.push({ role: 'user', parts: [{ text: message }] });

  const live = await callGemini({
    systemInstruction: CAMPUS_SYSTEM_PROMPT,
    contents: formattedHistory,
    maxOutputTokens: 450
  });

  if (live) {
    const resObj = { reply: live.text, provider: 'gemini', model: live.model };
    if (canCache) setCachedResponse(cacheKey, resObj);
    return resObj;
  }

  const q = message.toLowerCase();
  let reply =
    'Welcome to the University Helpdesk! I can help with **Admissions**, **Courses**, **Campus Facilities**, and **Schedules**. What would you like to know?';

  if (q.includes('admission') || q.includes('apply') || q.includes('eligibility')) {
    reply =
      '**Admissions Overview:** Applications for Fall & Spring intakes open online via the Admissions Portal. Required items include academic transcripts, a valid ID, and entrance scorecards (or merit interview for B.Tech/BCA/MBA programs). Merit scholarships cover up to 50% tuition for top-10% applicants.';
  } else if (q.includes('course') || q.includes('program') || q.includes('syllabus') || q.includes('branch')) {
    reply =
      '**Featured Courses & Programs:**\n- B.Tech in Computer Science & AI Engineering (4 Years)\n- BCA in Cloud & Full-Stack Development (3 Years)\n- M.Tech in Data Science & Machine Learning (2 Years)\n- Minor certifications in Web Security, DevOps, and Generative AI.';
  } else if (q.includes('facilit') || q.includes('library') || q.includes('hostel') || q.includes('lab') || q.includes('wifi')) {
    reply =
      '**Campus Facilities:**\n- **Central Smart Library:** Open 7:00 AM – 11:00 PM with 24/7 digital IEEE/ACM access.\n- **AI & Cloud Innovation Labs:** GPU-equipped workstations and high-speed campus Wi-Fi 6.\n- **Hostels & Dining:** Separate AC/non-AC residences, 24/7 security, medical clinic, and sports complex.';
  } else if (q.includes('schedule') || q.includes('timing') || q.includes('exam') || q.includes('calendar')) {
    reply =
      '**Academic Schedule:** Classes run Monday–Friday from 9:00 AM to 4:30 PM. Mid-semester assessments occur in Week 8, practical lab evaluations in Week 14, and end-semester exams in Week 16.';
  }

  return { reply, provider: 'demo-fallback', model: 'campus-helpdesk-assistant' };
}

/**
 * Project 10: ContentCraft AI (Blogs, Emails, Social Captions)
 */
async function generateMarketingContent({ type = 'blog', topic, audience = 'Tech Professionals', tone = 'Engaging', keywords = '' }) {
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
    systemInstruction: 'You are ContentCraft AI by Utkarsh Tripathi, an expert digital content strategist.',
    maxOutputTokens: 750
  });

  if (live) {
    const resObj = { content: live.text, provider: 'gemini', model: live.model };
    setCachedResponse(cacheKey, resObj);
    return resObj;
  }

  const kwList = keywords
    ? keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    : ['innovation', 'growth', 'strategy'];

  let content = '';
  if (type === 'email') {
    content = `**Subject:** Unlocking Better Results with ${topic}\n\nHi ${audience},\n\nI hope your week is going great. I wanted to share a quick update regarding **${topic}** and how it directly supports your goals around ${kwList.join(', ')}.\n\n### Why It Matters Now\n- Streamlines daily workflows with measurable efficiency gains\n- Keeps your team aligned with ${tone.toLowerCase()} communication\n- Delivers immediate value without steep onboarding\n\nWould you be open to a brief 15-minute walkthrough this week?\n\nBest regards,\n**Utkarsh Tripathi**\nContentCraft AI`;
  } else if (type === 'social') {
    content = `### 1. LinkedIn Post\nExploring **${topic}** for ${audience} 🚀 Focusing on ${kwList.join(', ')} is changing how modern teams ship faster and smarter. What's your top takeaway? #${kwList[0]?.replace(/\s+/g, '') || 'Tech'} #Innovation\n\n### 2. X / Twitter Thread Opener\nMost ${audience} overlook this about ${topic}: consistency + ${kwList[0] || 'clarity'} beats complexity every time. Here's why 🧵👇\n\n### 3. Instagram Caption\nLevel up your approach to ${topic} ✨ Built for ${audience} who care about real impact. ${kwList.map((k) => `#${k.replace(/\s+/g, '')}`).join(' ')}`;
  } else {
    content = `# ${topic}: A Practical Playbook for ${audience}\n\nIn today's fast-moving landscape, mastering **${topic}** gives ${audience} a decisive edge. Driven by ${kwList.join(', ')}, the most effective teams focus on clarity and execution.\n\n## 1. Start with Clear Objectives\nDefine who you serve and the exact outcome you want to achieve before choosing tools.\n\n## 2. Build Repeatable Systems\nTurn one-off wins into documented workflows that scale across projects.\n\n## 3. Measure & Iterate\nTrack engagement, gather feedback, and refine your ${tone.toLowerCase()} voice over time.\n\n*Published with ContentCraft AI by Utkarsh Tripathi.*`;
  }

  return { content, provider: 'demo-fallback', model: 'contentcraft-engine' };
}

/**
 * Project 11: VisionAI Studio (Text-to-Image & Image Captioning)
 */
async function generateImageFromPrompt(prompt) {
  const cacheKey = `img:${prompt.trim().toLowerCase()}`;
  const cached = process.env.NODE_ENV !== 'test' ? getCachedResponse(cacheKey) : null;
  if (cached) return { ...cached, cached: true };

  const notices = [];
  const hfKey = getHfKey();
  const now = Date.now();

  if (hfKey && process.env.NODE_ENV !== 'test') {
    if (hfDisabledUntil > now) {
      if (hfDisabledNotice) notices.push(hfDisabledNotice);
    } else {
      try {
        const response = await fetch(
          'https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-3-medium-diffusers',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${hfKey}`,
              'Content-Type': 'application/json'
            },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({ inputs: prompt })
          }
        );
        if (response.ok) {
          const buffer = Buffer.from(await response.arrayBuffer());
          const mime = response.headers.get('content-type') || 'image/png';
          const resObj = {
            imageUrl: `data:${mime};base64,${buffer.toString('base64')}`,
            provider: 'huggingface',
            model: 'stable-diffusion-3-medium-diffusers',
            prompt
          };
          setCachedResponse(cacheKey, resObj);
          return resObj;
        }
        const errBody = await response.text().catch(() => '');
        if (response.status === 402) {
          hfDisabledNotice = 'Hugging Face token has no remaining Inference Providers credits (HTTP 402).';
          hfDisabledUntil = Date.now() + 5 * 60 * 1000;
        } else {
          hfDisabledNotice = `Hugging Face returned HTTP ${response.status}: ${errBody.slice(0, 100)}`;
          hfDisabledUntil = Date.now() + 60 * 1000;
        }
        notices.push(hfDisabledNotice);
      } catch (err) {
        notices.push(`Hugging Face timeout/error: ${err.message}`);
      }
    }
  }

  // Secondary raster attempt: Gemini Image models (skipped during cooldown after 429)
  const geminiKey = getGeminiKey();
  if (geminiKey && process.env.NODE_ENV !== 'test') {
    if (geminiRasterDisabledUntil > now) {
      if (geminiRasterNotice) notices.push(geminiRasterNotice);
    } else {
      for (const imgModel of ['gemini-3.1-flash-image', 'gemini-2.5-flash-image']) {
        try {
          const r = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${imgModel}:generateContent?key=${encodeURIComponent(
              geminiKey
            )}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(6000),
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: `Generate an image of: ${prompt}` }] }],
                generationConfig: { responseModalities: ['IMAGE', 'TEXT'] }
              })
            }
          );
          if (r.ok) {
            const d = await r.json();
            const imgPart = d?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
            if (imgPart) {
              const resObj = {
                imageUrl: `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`,
                provider: 'gemini-image',
                model: imgModel,
                prompt
              };
              setCachedResponse(cacheKey, resObj);
              return resObj;
            }
          } else {
            if (r.status === 429) {
              geminiRasterNotice = `Gemini raster model (${imgModel}) quota exceeded (HTTP 429).`;
              geminiRasterDisabledUntil = Date.now() + 5 * 60 * 1000;
              notices.push(geminiRasterNotice);
            }
            break;
          }
        } catch (_err) {
          break;
        }
      }
    }

    // Fast Live Gemini SVG Illustrator fallback
    const svgPrompt = `Create a clean, vibrant SVG illustration (800x500, viewBox="0 0 800 500") depicting: "${prompt}". Keep it compact using 6 to 10 simple SVG shapes and 1-2 gradients so it completes in under 500 tokens. Return ONLY raw <svg ...>...</svg> markup with no markdown fences and no script tags.`;
    const svgLive = await callGemini({ prompt: svgPrompt, maxOutputTokens: 800, timeoutMs: 10000 });
    if (svgLive && svgLive.text.includes('<svg')) {
      const match = svgLive.text.match(/<svg[\s\S]*<\/svg>/i);
      if (match) {
        const cleanSvg = match[0]
          .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
          .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '');
        const b64 = Buffer.from(cleanSvg, 'utf8').toString('base64');
        const resObj = {
          imageUrl: `data:image/svg+xml;base64,${b64}`,
          provider: 'gemini-svg-illustrator',
          model: svgLive.model,
          notice: notices.join(' ') || 'Generated live vector illustration via Gemini.',
          prompt
        };
        setCachedResponse(cacheKey, resObj);
        return resObj;
      }
    }
  }

  // Deterministic procedural SVG artwork data-URI so preview + download work offline
  const safeTitle = String(prompt || 'AI Artwork')
    .replace(/[<>&"']/g, '')
    .slice(0, 48);
  let hash = 0;
  for (let i = 0; i < safeTitle.length; i += 1) {
    hash = safeTitle.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue1 = Math.abs(hash) % 360;
  const hue2 = (hue1 + 55) % 360;
  const hue3 = (hue1 + 140) % 360;

  const statusLine = hfKey
    ? 'VisionAI Studio by Utkarsh Tripathi · Fallback Preview (API credits/quota unavailable)'
    : 'VisionAI Studio by Utkarsh Tripathi · Procedural Preview (set HF_API_KEY in backend/.env)';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="hsl(${hue1}, 70%, 18%)" />
      <stop offset="55%" stop-color="hsl(${hue2}, 65%, 30%)" />
      <stop offset="100%" stop-color="hsl(${hue3}, 75%, 22%)" />
    </linearGradient>
    <radialGradient id="orb" cx="50%" cy="45%" r="45%">
      <stop offset="0%" stop-color="hsl(${hue2}, 90%, 72%)" stop-opacity="0.95" />
      <stop offset="100%" stop-color="hsl(${hue1}, 80%, 35%)" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="800" height="500" fill="url(#bg)" />
  <circle cx="400" cy="220" r="190" fill="url(#orb)" />
  <circle cx="240" cy="150" r="70" fill="hsla(${hue3}, 85%, 65%, 0.25)" />
  <circle cx="580" cy="310" r="110" fill="hsla(${hue1}, 85%, 70%, 0.2)" />
  <path d="M0 390 Q 200 320 400 385 T 800 360 L 800 500 L 0 500 Z" fill="rgba(10,15,30,0.55)" />
  <rect x="40" y="395" width="720" height="72" rx="14" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.22)" />
  <text x="64" y="427" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#ffffff">${safeTitle}</text>
  <text x="64" y="451" font-family="Segoe UI, Arial, sans-serif" font-size="13" fill="rgba(255,255,255,0.78)">${statusLine}</text>
</svg>`;

  const base64Svg = Buffer.from(svg, 'utf8').toString('base64');
  return {
    imageUrl: `data:image/svg+xml;base64,${base64Svg}`,
    provider: 'demo-svg-studio',
    notice: notices.join(' '),
    prompt
  };
}

async function captionImage({ base64Data, mimeType, fileName = 'uploaded-image' }) {
  const live = await callGemini({
    prompt:
      'Describe this image vividly in 2-3 sentences and provide 6 relevant social media hashtags at the end.',
    inlineImage: { data: base64Data, mimeType }
  });

  if (live) {
    const hashtagMatches = live.text.match(/#[A-Za-z0-9_]+/g) || ['#VisionAI', '#Photography', '#AI'];
    return {
      caption: live.text,
      hashtags: hashtagMatches,
      provider: 'gemini-vision',
      model: live.model
    };
  }

  const cleanName = String(fileName).replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
  return {
    caption: `A crisp, visually balanced composition featuring ${cleanName || 'a modern subject'} with clean lighting, strong focal depth, and expressive visual contrast.`,
    hashtags: ['#VisionAIStudio', '#UtkarshTripathi', '#CreativeTech', '#VisualStorytelling', '#AICaption', '#DigitalDesign'],
    provider: 'demo-fallback'
  };
}

/**
 * Project 14: Capstone Study Companion (Summarize Notes + Generate Quiz)
 */
async function summarizeAndQuiz({ title, sourceText, subject = 'General' }) {
  const prompt = `Analyze these study notes titled "${title}" (Subject: ${subject}):\n\n${sourceText}\n\nReturn strict JSON ONLY with keys:\n- "summary": concise bullet-point markdown summary\n- "quiz": array of 3 objects, each having "question" (string), "options" (4 strings), "answerIndex" (0-3 integer), "explanation" (string).`;

  const live = await callGemini({
    prompt,
    systemInstruction: 'Return valid JSON only without markdown fences.'
  });

  if (live) {
    try {
      const cleaned = live.text.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.summary && Array.isArray(parsed.quiz) && parsed.quiz.length > 0) {
        return { ...parsed, provider: 'gemini', model: live.model };
      }
    } catch (_e) {
      // Fallback below if JSON parsing fails
    }
  }

  const sentences = sourceText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  const bulletLines = (sentences.length ? sentences.slice(0, 4) : [sourceText.slice(0, 140)]).map(
    (s) => `• ${s}`
  );

  const summary = `**${title} (${subject}) — Key Study Summary**\n${bulletLines.join('\n')}`;

  const quiz = [
    {
      question: `What is the primary focus of the "${title}" study notes?`,
      options: [
        sentences[0]?.slice(0, 75) || `Core principles of ${subject}`,
        'Unrelated hardware assembly steps',
        'Historical tax accounting rules',
        'None of the above'
      ],
      answerIndex: 0,
      explanation: `The notes open by establishing: ${sentences[0] || title}.`
    },
    {
      question: `Which subject domain do these notes belong to?`,
      options: ['Culinary Arts', subject || 'Computer Science', 'Marine Biology', 'Ancient Architecture'],
      answerIndex: 1,
      explanation: `This study pack is categorized under ${subject}.`
    },
    {
      question: 'What is the best study workflow after reviewing an AI summary?',
      options: [
        'Skip practice entirely',
        'Test recall immediately with active quiz questions',
        'Delete the source notes',
        'Memorize without checking explanations'
      ],
      answerIndex: 1,
      explanation: 'Active recall using targeted quizzes significantly improves long-term retention.'
    }
  ];

  return { summary, quiz, provider: 'demo-fallback' };
}

module.exports = {
  generateText,
  campusChat,
  generateMarketingContent,
  generateImageFromPrompt,
  captionImage,
  summarizeAndQuiz,
  getGeminiKey,
  getHfKey
};
