process.env.NODE_ENV = 'test';
const request = require('supertest');
const app = require('../app');
const { resetMemoryForTests } = require('../utils/dataStore');
const {
  buildGeminiConversation,
  clearAIServiceStateForTests
} = require('../services/aiService');

describe('Utkarsh Tripathi Full-Stack Web & AI API Suite', () => {
  beforeEach(() => {
    resetMemoryForTests();
  });

  describe('Health, Security & Docs Routes', () => {
    test('GET /api/health returns healthy status and author metadata', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('healthy');
      expect(res.body.author).toBe('Utkarsh Tripathi');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    test('GET /api/security-status returns security audit metadata', async () => {
      const res = await request(app).get('/api/security-status');
      expect(res.status).toBe(200);
      expect(res.body.auditedBy).toContain('Utkarsh Tripathi');
      expect(res.body.controls.helmetHeaders).toBe(true);
      expect(res.body.controls.xssSanitization).toBe(true);
    });

    test('GET /api-docs.json exposes OpenAPI spec with Utkarsh Tripathi metadata', async () => {
      const res = await request(app).get('/api-docs.json');
      expect(res.status).toBe(200);
      expect(res.body.info.title).toContain('Utkarsh Tripathi');
      expect(res.body.info.contact.name).toBe('Utkarsh Tripathi');
    });

    test('Swagger UI /api-docs redirects cleanly and serves CSS/JS assets with proper MIME types', async () => {
      const redirectRes = await request(app).get('/api-docs');
      expect(redirectRes.status).toBe(301);
      expect(redirectRes.headers.location).toBe('/api-docs/');

      const htmlRes = await request(app).get('/api-docs/');
      expect(htmlRes.status).toBe(200);
      expect(htmlRes.headers['content-type']).toContain('text/html');
      expect(htmlRes.text).toContain('swagger-ui-bundle.js');

      const cssRes = await request(app).get('/api-docs/swagger-ui.css');
      expect(cssRes.status).toBe(200);
      expect(cssRes.headers['content-type']).toContain('text/css');

      const bundleRes = await request(app).get('/api-docs/swagger-ui-bundle.js');
      expect(bundleRes.status).toBe(200);
      expect(bundleRes.headers['content-type']).toContain('application/javascript');

      const presetRes = await request(app).get('/api-docs/swagger-ui-standalone-preset.js');
      expect(presetRes.status).toBe(200);
      expect(presetRes.headers['content-type']).toContain('application/javascript');

      const initRes = await request(app).get('/api-docs/swagger-ui-init.js');
      expect(initRes.status).toBe(200);
      expect(initRes.headers['content-type']).toContain('application/javascript');
    });

    test('Express trust proxy handles X-Forwarded-For cleanly without rate-limit errors', async () => {
      expect(app.get('trust proxy')).toBe(1);
      const res = await request(app)
        .get('/api/health')
        .set('X-Forwarded-For', '203.0.113.195');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
    });

    test('Production mode returns 503 instead of silent in-memory fallback when MongoDB is disconnected', async () => {
      const origEnv = process.env.NODE_ENV;
      const origUri = process.env.MONGO_URI;
      try {
        process.env.NODE_ENV = 'production';
        delete process.env.MONGO_URI;
        const booksRes = await request(app).get('/api/books');
        expect(booksRes.status).toBe(503);
        expect(booksRes.body.success).toBe(false);

        const healthRes = await request(app).get('/api/health');
        expect(healthRes.status).toBe(503);
        expect(healthRes.body.database.mode).toBe('unavailable');
      } finally {
        process.env.NODE_ENV = origEnv;
        if (origUri !== undefined) process.env.MONGO_URI = origUri;
      }
    });
  });

  describe('Project 4: CRUD Inventory/Note API (/api/crud/items)', () => {
    test('creates, reads, updates, and deletes an item', async () => {
      const createRes = await request(app).post('/api/crud/items').send({
        title: 'MacBook Pro M4',
        category: 'Hardware',
        quantity: 5,
        status: 'Available',
        description: 'Engineering laptop'
      });
      expect(createRes.status).toBe(201);
      const itemId = createRes.body.data._id;

      const listRes = await request(app).get('/api/crud/items');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.some((i) => i._id === itemId)).toBe(true);

      const updateRes = await request(app).put(`/api/crud/items/${itemId}`).send({
        title: 'MacBook Pro M4 Max',
        category: 'Hardware',
        quantity: 4,
        status: 'Available'
      });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.title).toBe('MacBook Pro M4 Max');

      const delRes = await request(app).delete(`/api/crud/items/${itemId}`);
      expect(delRes.status).toBe(200);
    });

    test('sanitizes XSS and NoSQL injection payloads', async () => {
      const res = await request(app).post('/api/crud/items').send({
        title: 'Safe Item <script>alert(1)</script>',
        $where: 'malicious()',
        category: 'Note'
      });
      expect(res.status).toBe(201);
      expect(res.body.data.title).not.toContain('<script>');
      expect(res.body.data.$where).toBeUndefined();
    });
  });

  describe('Project 5: Authentication & RBAC (/api/auth)', () => {
    test('registers, logs in, accesses protected /me, and enforces admin RBAC', async () => {
      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'testuser@example.com',
        password: 'Password123!'
      });
      expect(regRes.status).toBe(201);
      expect(regRes.body.token).toBeTruthy();

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${regRes.body.token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.dashboardBanner).toBe('Auth System by Utkarsh Tripathi');

      const forbiddenAdmin = await request(app)
        .get('/api/auth/admin/users')
        .set('Authorization', `Bearer ${regRes.body.token}`);
      expect(forbiddenAdmin.status).toBe(403);

      const adminLogin = await request(app).post('/api/auth/login').send({
        email: 'admin@utkarshtripathi.dev',
        password: 'Admin@123'
      });
      expect(adminLogin.status).toBe(200);

      const adminUsers = await request(app)
        .get('/api/auth/admin/users')
        .set('Authorization', `Bearer ${adminLogin.body.token}`);
      expect(adminUsers.status).toBe(200);
      expect(adminUsers.body.data.length).toBeGreaterThanOrEqual(2);
    });

    test('rejects unauthenticated access to protected route', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });

  describe('Project 6: Book Catalog REST API (/api/books)', () => {
    test('supports GET, POST, PUT, PATCH, DELETE and validation errors', async () => {
      const badRes = await request(app).post('/api/books').send({ title: '' });
      expect(badRes.status).toBe(400);

      const postRes = await request(app).post('/api/books').send({
        title: 'Node.js Design Patterns',
        author: 'Mario Casciaro',
        price: 42.5,
        stock: 12
      });
      expect(postRes.status).toBe(201);
      const id = postRes.body.data._id;

      const patchRes = await request(app).patch(`/api/books/${id}`).send({ price: 39.0 });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.price).toBe(39);

      const putRes = await request(app).put(`/api/books/${id}`).send({
        title: 'Node.js Design Patterns 4th Ed',
        author: 'Mario Casciaro',
        price: 49.0,
        stock: 20
      });
      expect(putRes.status).toBe(200);
      expect(putRes.body.data.title).toContain('4th Ed');

      const delRes = await request(app).delete(`/api/books/${id}`);
      expect(delRes.status).toBe(200);
    });
  });

  describe('Project 7: Student Management API (/api/students)', () => {
    test('creates, searches, updates, and deletes student records', async () => {
      const createRes = await request(app).post('/api/students').send({
        name: 'Neha Kulkarni',
        rollNo: 'CS2026-099',
        course: 'B.Tech Computer Science',
        attendance: 92,
        grades: 'A+'
      });
      expect(createRes.status).toBe(201);
      const id = createRes.body.data._id;

      const searchRes = await request(app).get('/api/students?search=Neha');
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.length).toBe(1);

      const updateRes = await request(app).put(`/api/students/${id}`).send({
        name: 'Neha Kulkarni',
        rollNo: 'CS2026-099',
        course: 'B.Tech Computer Science',
        attendance: 95,
        grades: 'O'
      });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.grades).toBe('O');

      const delRes = await request(app).delete(`/api/students/${id}`);
      expect(delRes.status).toBe(200);
    });
  });

  describe('Projects 8-14: AI & Capstone Endpoints (Real Fetch Paths & Error Handling)', () => {
    const originalFetch = global.fetch;
    const originalGeminiKey = process.env.GEMINI_API_KEY;
    const originalHfKey = process.env.HF_API_KEY;

    beforeEach(() => {
      clearAIServiceStateForTests();
      process.env.GEMINI_API_KEY = 'test-gemini-key';
      process.env.HF_API_KEY = 'test-hf-key';
    });

    afterEach(() => {
      global.fetch = originalFetch;
      process.env.GEMINI_API_KEY = originalGeminiKey;
      process.env.HF_API_KEY = originalHfKey;
    });

    test('buildGeminiConversation strips leading assistant greeting and avoids duplicate user turns', () => {
      const conv = buildGeminiConversation(
        [
          { role: 'assistant', content: 'Hello! Welcome.' },
          { role: 'user', content: 'About JECRC' },
          { role: 'assistant', content: 'JECRC University is in Jaipur.' },
          { role: 'user', content: 'What courses?' }
        ],
        'What courses?'
      );
      expect(conv[0].role).toBe('user');
      expect(conv.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    });

    test('POST /api/ai/text returns 503 when GEMINI_API_KEY is missing and 200 when Gemini responds', async () => {
      delete process.env.GEMINI_API_KEY;
      delete process.env.API_KEY;
      const missingRes = await request(app).post('/api/ai/text').send({
        prompt: 'Explain Express middleware',
        tone: 'Technical',
        length: 'Short'
      });
      expect(missingRes.status).toBe(503);

      process.env.GEMINI_API_KEY = 'test-gemini-key';
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '## Express Middleware\n- Runs in pipeline.' }] } }]
        })
      });

      const res = await request(app).post('/api/ai/text').send({
        prompt: 'Explain Express middleware',
        tone: 'Technical',
        length: 'Short'
      });
      expect(res.status).toBe(200);
      expect(res.body.data.provider).toBe('gemini');
      expect(res.body.data.text).toContain('Express Middleware');
    });

    test('POST /api/chatbot/message grounds JECRC University queries in retrieved context and source links', async () => {
      let capturedBody = null;
      global.fetch = jest.fn().mockImplementation(async (_url, opts) => {
        capturedBody = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: 'JECRC University is located in Vidhani, Jaipur and offers B.Tech, BCA, MBA, and Law programs.'
                    }
                  ]
                }
              }
            ]
          })
        };
      });

      const res = await request(app).post('/api/chatbot/message').send({
        message: 'Tell me about JECRC University.',
        history: [{ role: 'assistant', content: 'Welcome greeting' }]
      });
      expect(res.status).toBe(200);
      expect(res.body.data.provider).toBe('gemini');
      expect(res.body.data.subject).toBe('JECRC University');
      expect(res.body.data.sources.length).toBeGreaterThan(0);
      expect(capturedBody.systemInstruction.parts[0].text).toContain('JECRC University');
      expect(capturedBody.contents[0].role).toBe('user');
    });

    test('POST /api/content/generate generates blog, email, and social content via Gemini', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: '**Subject:** AI Launch Webinar Invitation\n\nJoin our session!' }]
              }
            }
          ]
        })
      });

      const res = await request(app).post('/api/content/generate').send({
        type: 'email',
        topic: 'AI Launch Webinar',
        audience: 'Engineering Leads',
        tone: 'Professional',
        keywords: 'AI, productivity'
      });
      expect(res.status).toBe(200);
      expect(res.body.data.content).toContain('Subject:');
    });

    test('POST /api/vision/generate-image rejects empty prompts, returns real image bytes, and never fakes on provider failure', async () => {
      const emptyRes = await request(app).post('/api/vision/generate-image').send({ prompt: '   ' });
      expect(emptyRes.status).toBe(400);

      // Simulate HF 402 + Gemini 429 + Pollinations returning genuine JPEG bytes
      const fakeJpeg = Buffer.alloc(2048, 0xff);
      global.fetch = jest.fn().mockImplementation(async (url) => {
        if (String(url).includes('huggingface.co')) {
          return { ok: false, status: 402, text: async () => 'Pre-paid credits required' };
        }
        if (String(url).includes('generativelanguage.googleapis.com')) {
          return { ok: false, status: 429, text: async () => 'Quota exceeded' };
        }
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'image/jpeg' },
          arrayBuffer: async () => fakeJpeg
        };
      });

      const imgRes = await request(app).post('/api/vision/generate-image').send({
        prompt: 'A red sports car driving on a highway at sunset'
      });
      expect(imgRes.status).toBe(200);
      expect(imgRes.body.data.provider).toBe('pollinations');
      expect(imgRes.body.data.imageUrl.startsWith('data:image/jpeg;base64,')).toBe(true);

      // When ALL real image providers fail, must return 502 error (no fake/procedural SVG!)
      clearAIServiceStateForTests();
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 503,
        text: async () => 'Service unavailable'
      });
      const failRes = await request(app).post('/api/vision/generate-image').send({
        prompt: 'A mountain landscape'
      });
      expect(failRes.status).toBe(502);
      expect(failRes.body.success).toBe(false);
    });

    test('POST /api/vision/caption analyzes uploaded image via Gemini Vision', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: 'A scenic sunset over campus. #Campus #Sunset #VisionAI' }]
              }
            }
          ]
        })
      });

      const capRes = await request(app).post('/api/vision/caption').send({
        imageBase64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        mimeType: 'image/png',
        fileName: 'campus-sunset.png'
      });
      expect(capRes.status).toBe(200);
      expect(capRes.body.data.provider).toBe('gemini-vision');
      expect(capRes.body.data.hashtags).toContain('#VisionAI');
    });

    test('Capstone /api/study/generate & /api/study/history require JWT and persist', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: '• JWT has header, payload, and signature.',
                      quiz: [
                        {
                          question: 'How many parts does a JWT have?',
                          options: ['One', 'Two', 'Three', 'Four'],
                          answerIndex: 2,
                          explanation: 'Header, payload, and signature.'
                        }
                      ]
                    })
                  }
                ]
              }
            }
          ]
        })
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'user@utkarshtripathi.dev',
        password: 'User@123'
      });
      const token = loginRes.body.token;

      const genRes = await request(app)
        .post('/api/study/generate')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'JWT Authentication Flow',
          subject: 'Security',
          sourceText:
            'JSON Web Tokens consist of a header, payload, and signature. The server signs the token using a secret key and verifies it on protected endpoints.'
        });
      expect(genRes.status).toBe(201);
      expect(genRes.body.data.summary).toBeTruthy();
      expect(genRes.body.data.quiz.length).toBeGreaterThanOrEqual(1);

      const histRes = await request(app)
        .get('/api/study/history')
        .set('Authorization', `Bearer ${token}`);
      expect(histRes.status).toBe(200);
      expect(histRes.body.data.some((s) => s.title === 'JWT Authentication Flow')).toBe(true);
    });
  });
});
