process.env.NODE_ENV = 'test';
const request = require('supertest');
const app = require('../app');
const { resetMemoryForTests } = require('../utils/dataStore');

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

  describe('Projects 8-14: AI & Capstone Endpoints', () => {
    test('POST /api/ai/text generates formatted markdown', async () => {
      const res = await request(app).post('/api/ai/text').send({
        prompt: 'Explain Express middleware',
        tone: 'Technical',
        length: 'Short'
      });
      expect(res.status).toBe(200);
      expect(res.body.data.text).toContain('Express middleware');
    });

    test('POST /api/chatbot/message answers campus helpdesk questions', async () => {
      const res = await request(app).post('/api/chatbot/message').send({
        message: 'Tell me about campus facilities and library',
        history: []
      });
      expect(res.status).toBe(200);
      expect(res.body.data.reply.toLowerCase()).toContain('library');
    });

    test('POST /api/content/generate generates blog, email, and social content', async () => {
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

    test('POST /api/vision/generate-image & /api/vision/caption work cleanly', async () => {
      const imgRes = await request(app).post('/api/vision/generate-image').send({
        prompt: 'Futuristic solar campus'
      });
      expect(imgRes.status).toBe(200);
      expect(imgRes.body.data.imageUrl).toContain('data:image/');

      const capRes = await request(app).post('/api/vision/caption').send({
        imageBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        mimeType: 'image/png',
        fileName: 'campus-sunset.png'
      });
      expect(capRes.status).toBe(200);
      expect(Array.isArray(capRes.body.data.hashtags)).toBe(true);
    });

    test('Capstone /api/study/generate & /api/study/history require JWT and persist', async () => {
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
      expect(genRes.body.data.quiz.length).toBeGreaterThanOrEqual(2);

      const histRes = await request(app)
        .get('/api/study/history')
        .set('Authorization', `Bearer ${token}`);
      expect(histRes.status).toBe(200);
      expect(histRes.body.data.some((s) => s.title === 'JWT Authentication Flow')).toBe(true);
    });
  });
});
