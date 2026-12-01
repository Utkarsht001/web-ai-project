const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getDBStatus, isProductionEnv } = require('../config/db');
const Item = require('../models/Item');
const User = require('../models/User');
const Book = require('../models/Book');
const Student = require('../models/Student');
const StudyItem = require('../models/StudyItem');

function createId() {
  return crypto.randomBytes(12).toString('hex');
}

const memory = {
  items: [],
  users: [],
  books: [],
  students: [],
  studyItems: [],
  initialized: false
};

function seedMemory() {
  if (memory.initialized) return;
  const now = new Date().toISOString();

  memory.items = [
    {
      _id: createId(),
      title: 'Dell UltraSharp 27" Monitor',
      category: 'Hardware',
      quantity: 8,
      status: 'Available',
      description: '4K USB-C workstation display for engineering lab',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: createId(),
      title: 'MongoDB Atlas Cluster Notes',
      category: 'Note',
      quantity: 1,
      status: 'Active',
      description: 'Configure IP allowlist, connection pooling, and .env MONGO_URI.',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: createId(),
      title: 'Raspberry Pi 5 Kits',
      category: 'Inventory',
      quantity: 3,
      status: 'Low Stock',
      description: '8GB RAM boards with heatsinks for IoT capstone.',
      createdAt: now,
      updatedAt: now
    }
  ];

  memory.books = [
    {
      _id: createId(),
      title: 'Designing Data-Intensive Applications',
      author: 'Martin Kleppmann',
      isbn: '978-1449373320',
      category: 'Distributed Systems',
      price: 45.99,
      stock: 14,
      publishedYear: 2017,
      description: 'The big ideas behind reliable, scalable, and maintainable systems.',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: createId(),
      title: 'Clean Architecture',
      author: 'Robert C. Martin',
      isbn: '978-0134494166',
      category: 'Software Engineering',
      price: 38.5,
      stock: 9,
      publishedYear: 2017,
      description: 'A craftsman guide to software structure and design.',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: createId(),
      title: 'Building AI Agents with Gemini',
      author: 'Utkarsh Tripathi',
      isbn: '978-1098150001',
      category: 'Artificial Intelligence',
      price: 34.0,
      stock: 25,
      publishedYear: 2026,
      description: 'Practical patterns for full-stack generative AI web applications.',
      createdAt: now,
      updatedAt: now
    }
  ];

  memory.students = [
    {
      _id: createId(),
      name: 'Aarav Sharma',
      rollNo: 'CS2026-001',
      course: 'B.Tech Computer Science',
      attendance: 94,
      grades: 'A+',
      email: 'aarav.sharma@campus.edu',
      semester: 6,
      createdAt: now,
      updatedAt: now
    },
    {
      _id: createId(),
      name: 'Priya Nair',
      rollNo: 'AI2026-014',
      course: 'B.Tech AI & Data Science',
      attendance: 89,
      grades: 'A',
      email: 'priya.nair@campus.edu',
      semester: 4,
      createdAt: now,
      updatedAt: now
    },
    {
      _id: createId(),
      name: 'Rohan Verma',
      rollNo: 'IT2026-022',
      course: 'BCA Cloud Engineering',
      attendance: 76,
      grades: 'B+',
      email: 'rohan.verma@campus.edu',
      semester: 4,
      createdAt: now,
      updatedAt: now
    }
  ];

  const adminId = createId();
  const userId = createId();
  const adminHash = bcrypt.hashSync('Admin@123', 10);
  const userHash = bcrypt.hashSync('User@123', 10);

  memory.users = [
    {
      _id: adminId,
      name: 'Utkarsh Tripathi',
      email: 'admin@utkarshtripathi.dev',
      password: adminHash,
      role: 'admin',
      bio: 'Lead Full-Stack & AI Engineer',
      studyGoal: 'Build scalable AI platforms',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: userId,
      name: 'Demo Student',
      email: 'user@utkarshtripathi.dev',
      password: userHash,
      role: 'user',
      bio: 'Computer Science Undergraduate',
      studyGoal: 'Ace Full-Stack Web Development',
      createdAt: now,
      updatedAt: now
    }
  ];

  memory.studyItems = [
    {
      _id: createId(),
      userId,
      title: 'REST API & HTTP Status Codes',
      subject: 'Web Engineering',
      sourceText:
        'REST uses standard HTTP methods: GET retrieves resources, POST creates, PUT replaces, PATCH partially updates, and DELETE removes. Status codes include 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, and 404 Not Found.',
      summary:
        '• REST maps CRUD operations to HTTP verbs (GET, POST, PUT, PATCH, DELETE).\n• Proper status codes communicate outcomes: 2xx for success, 4xx for client errors, 5xx for server errors.\n• PUT performs full replacement while PATCH applies partial updates.',
      quiz: [
        {
          question: 'Which HTTP method is designed for partial updates to a resource?',
          options: ['GET', 'POST', 'PATCH', 'DELETE'],
          answerIndex: 2,
          explanation: 'PATCH applies partial modifications, whereas PUT replaces the entire representation.'
        },
        {
          question: 'Which HTTP status code indicates a new resource was created?',
          options: ['200', '201', '401', '404'],
          answerIndex: 1,
          explanation: '201 Created indicates successful resource creation.'
        }
      ],
      createdAt: now,
      updatedAt: now
    }
  ];

  memory.initialized = true;
}

seedMemory();

function resetMemoryForTests() {
  memory.initialized = false;
  seedMemory();
}

function useMongo() {
  const status = getDBStatus();
  if (!status.connected && isProductionEnv()) {
    const err = new Error('Database connection unavailable in production.');
    err.statusCode = 503;
    throw err;
  }
  return status.connected;
}

// Generic CRUD helpers
const itemsRepo = {
  async list({ search, category } = {}) {
    if (useMongo()) {
      const filter = {};
      if (category && category !== 'All') filter.category = category;
      if (search) filter.title = { $regex: search, $options: 'i' };
      return Item.find(filter).sort({ createdAt: -1 }).lean();
    }
    return memory.items
      .filter((item) => {
        const catOk = !category || category === 'All' || item.category === category;
        const searchOk =
          !search ||
          item.title.toLowerCase().includes(search.toLowerCase()) ||
          (item.description || '').toLowerCase().includes(search.toLowerCase());
        return catOk && searchOk;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },
  async findById(id) {
    if (useMongo()) return Item.findById(id).lean();
    return memory.items.find((i) => i._id === id) || null;
  },
  async create(data) {
    if (useMongo()) return (await Item.create(data)).toObject();
    const now = new Date().toISOString();
    const doc = { _id: createId(), ...data, createdAt: now, updatedAt: now };
    memory.items.unshift(doc);
    return doc;
  },
  async update(id, data) {
    if (useMongo()) return Item.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
    const idx = memory.items.findIndex((i) => i._id === id);
    if (idx === -1) return null;
    memory.items[idx] = { ...memory.items[idx], ...data, updatedAt: new Date().toISOString() };
    return memory.items[idx];
  },
  async remove(id) {
    if (useMongo()) return Item.findByIdAndDelete(id).lean();
    const idx = memory.items.findIndex((i) => i._id === id);
    if (idx === -1) return null;
    const [removed] = memory.items.splice(idx, 1);
    return removed;
  }
};

const usersRepo = {
  async findByEmail(email) {
    const normalized = String(email).toLowerCase().trim();
    if (useMongo()) return User.findOne({ email: normalized });
    return memory.users.find((u) => u.email === normalized) || null;
  },
  async findById(id) {
    if (useMongo()) return User.findById(id).select('-password').lean();
    const user = memory.users.find((u) => u._id === id);
    if (!user) return null;
    const { password, ...safe } = user;
    return safe;
  },
  async listAll() {
    if (useMongo()) return User.find().select('-password').sort({ createdAt: -1 }).lean();
    return memory.users.map(({ password, ...safe }) => safe);
  },
  async create({ name, email, password, role = 'user', bio, studyGoal }) {
    const normalized = String(email).toLowerCase().trim();
    if (useMongo()) {
      const created = await User.create({ name, email: normalized, password, role, bio, studyGoal });
      const obj = created.toObject();
      delete obj.password;
      return obj;
    }
    const now = new Date().toISOString();
    const hashed = await bcrypt.hash(password, 10);
    const doc = {
      _id: createId(),
      name,
      email: normalized,
      password: hashed,
      role,
      bio: bio || 'Full-Stack & AI Learner',
      studyGoal: studyGoal || 'Master Modern Web Development',
      createdAt: now,
      updatedAt: now
    };
    memory.users.unshift(doc);
    const { password: _p, ...safe } = doc;
    return safe;
  },
  async updateProfile(id, updates) {
    if (useMongo()) {
      return User.findByIdAndUpdate(id, updates, { new: true, runValidators: true })
        .select('-password')
        .lean();
    }
    const idx = memory.users.findIndex((u) => u._id === id);
    if (idx === -1) return null;
    memory.users[idx] = { ...memory.users[idx], ...updates, updatedAt: new Date().toISOString() };
    const { password: _p, ...safe } = memory.users[idx];
    return safe;
  },
  async verifyPassword(userDoc, plainPassword) {
    if (!userDoc || !userDoc.password) return false;
    return bcrypt.compare(plainPassword, userDoc.password);
  }
};

const booksRepo = {
  async list({ search, category } = {}) {
    if (useMongo()) {
      const filter = {};
      if (category && category !== 'All') filter.category = category;
      if (search) {
        filter.$or = [
          { title: { $regex: search, $options: 'i' } },
          { author: { $regex: search, $options: 'i' } }
        ];
      }
      return Book.find(filter).sort({ createdAt: -1 }).lean();
    }
    return memory.books.filter((b) => {
      const catOk = !category || category === 'All' || b.category === category;
      const searchOk =
        !search ||
        b.title.toLowerCase().includes(search.toLowerCase()) ||
        b.author.toLowerCase().includes(search.toLowerCase());
      return catOk && searchOk;
    });
  },
  async findById(id) {
    if (useMongo()) return Book.findById(id).lean();
    return memory.books.find((b) => b._id === id) || null;
  },
  async create(data) {
    if (useMongo()) return (await Book.create(data)).toObject();
    const now = new Date().toISOString();
    const doc = { _id: createId(), ...data, createdAt: now, updatedAt: now };
    memory.books.unshift(doc);
    return doc;
  },
  async replace(id, data) {
    if (useMongo()) {
      return Book.findOneAndReplace({ _id: id }, data, { new: true, runValidators: true }).lean();
    }
    const idx = memory.books.findIndex((b) => b._id === id);
    if (idx === -1) return null;
    const now = new Date().toISOString();
    memory.books[idx] = {
      _id: id,
      ...data,
      createdAt: memory.books[idx].createdAt,
      updatedAt: now
    };
    return memory.books[idx];
  },
  async patch(id, data) {
    if (useMongo()) return Book.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
    const idx = memory.books.findIndex((b) => b._id === id);
    if (idx === -1) return null;
    memory.books[idx] = { ...memory.books[idx], ...data, updatedAt: new Date().toISOString() };
    return memory.books[idx];
  },
  async remove(id) {
    if (useMongo()) return Book.findByIdAndDelete(id).lean();
    const idx = memory.books.findIndex((b) => b._id === id);
    if (idx === -1) return null;
    const [removed] = memory.books.splice(idx, 1);
    return removed;
  }
};

const studentsRepo = {
  async list({ search, course } = {}) {
    if (useMongo()) {
      const filter = {};
      if (course && course !== 'All') filter.course = course;
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { rollNo: { $regex: search, $options: 'i' } },
          { course: { $regex: search, $options: 'i' } }
        ];
      }
      return Student.find(filter).sort({ createdAt: -1 }).lean();
    }
    return memory.students.filter((s) => {
      const courseOk = !course || course === 'All' || s.course === course;
      const q = (search || '').toLowerCase();
      const searchOk =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q);
      return courseOk && searchOk;
    });
  },
  async findById(id) {
    if (useMongo()) return Student.findById(id).lean();
    return memory.students.find((s) => s._id === id) || null;
  },
  async findByRollNo(rollNo) {
    const normalized = String(rollNo).trim().toUpperCase();
    if (useMongo()) return Student.findOne({ rollNo: normalized }).lean();
    return memory.students.find((s) => s.rollNo === normalized) || null;
  },
  async create(data) {
    const normalized = { ...data, rollNo: String(data.rollNo).trim().toUpperCase() };
    if (useMongo()) return (await Student.create(normalized)).toObject();
    const now = new Date().toISOString();
    const doc = { _id: createId(), ...normalized, createdAt: now, updatedAt: now };
    memory.students.unshift(doc);
    return doc;
  },
  async update(id, data) {
    const payload = { ...data };
    if (payload.rollNo) payload.rollNo = String(payload.rollNo).trim().toUpperCase();
    if (useMongo()) {
      return Student.findByIdAndUpdate(id, payload, { new: true, runValidators: true }).lean();
    }
    const idx = memory.students.findIndex((s) => s._id === id);
    if (idx === -1) return null;
    memory.students[idx] = { ...memory.students[idx], ...payload, updatedAt: new Date().toISOString() };
    return memory.students[idx];
  },
  async remove(id) {
    if (useMongo()) return Student.findByIdAndDelete(id).lean();
    const idx = memory.students.findIndex((s) => s._id === id);
    if (idx === -1) return null;
    const [removed] = memory.students.splice(idx, 1);
    return removed;
  }
};

const studyRepo = {
  async listByUser(userId) {
    const uid = String(userId);
    if (useMongo()) return StudyItem.find({ userId: uid }).sort({ createdAt: -1 }).lean();
    return memory.studyItems
      .filter((s) => s.userId === uid)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },
  async create(data) {
    const payload = { ...data, userId: String(data.userId) };
    if (useMongo()) return (await StudyItem.create(payload)).toObject();
    const now = new Date().toISOString();
    const doc = { _id: createId(), ...payload, createdAt: now, updatedAt: now };
    memory.studyItems.unshift(doc);
    return doc;
  },
  async remove(id, userId) {
    const uid = String(userId);
    if (useMongo()) return StudyItem.findOneAndDelete({ _id: id, userId: uid }).lean();
    const idx = memory.studyItems.findIndex((s) => s._id === id && s.userId === uid);
    if (idx === -1) return null;
    const [removed] = memory.studyItems.splice(idx, 1);
    return removed;
  }
};

async function seedMongoIfEmpty() {
  if (!useMongo()) return;
  try {
    if ((await Item.countDocuments()) === 0) {
      await Item.insertMany(memory.items.map(({ _id, createdAt, updatedAt, ...rest }) => rest));
    }
    if ((await Book.countDocuments()) === 0) {
      await Book.insertMany(memory.books.map(({ _id, createdAt, updatedAt, ...rest }) => rest));
    }
    if ((await Student.countDocuments()) === 0) {
      await Student.insertMany(memory.students.map(({ _id, createdAt, updatedAt, ...rest }) => rest));
    }
    if ((await User.countDocuments()) === 0) {
      await User.create({
        name: 'Utkarsh Tripathi',
        email: 'admin@utkarshtripathi.dev',
        password: 'Admin@123',
        role: 'admin',
        bio: 'Lead Full-Stack & AI Engineer',
        studyGoal: 'Build scalable AI platforms'
      });
      const demoUser = await User.create({
        name: 'Demo Student',
        email: 'user@utkarshtripathi.dev',
        password: 'User@123',
        role: 'user',
        bio: 'Computer Science Undergraduate',
        studyGoal: 'Ace Full-Stack Web Development'
      });
      await StudyItem.create({
        userId: String(demoUser._id),
        title: 'REST API & HTTP Status Codes',
        subject: 'Web Engineering',
        sourceText: memory.studyItems[0].sourceText,
        summary: memory.studyItems[0].summary,
        quiz: memory.studyItems[0].quiz
      });
    }
  } catch (err) {
    console.warn('[Seed] MongoDB initial seed skipped:', err.message);
  }
}

module.exports = {
  itemsRepo,
  usersRepo,
  booksRepo,
  studentsRepo,
  studyRepo,
  resetMemoryForTests,
  seedMongoIfEmpty
};
