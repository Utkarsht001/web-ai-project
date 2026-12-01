# Full-Stack Web & Generative AI Suite (14 Projects)

> **Engineered & Audited by Utkarsh Tripathi**

A structured, production-ready portfolio of **14 full-stack web & AI applications** organized cleanly into two folders: `frontend/` and `backend/`.

---

## Folder Structure

- `frontend/` — Unified portal (`index.html`) + all 14 responsive web & AI applications (`01-startup-landing` through `14-capstone-study-companion`)
- `backend/` — Express.js server (`server.js`, `app.js`), Mongoose schemas (`models/`), security & JWT middleware (`middleware/`), Gemini/Hugging Face proxy services (`services/`), Swagger/OpenAPI docs (`/api-docs`), and Jest + Supertest test suite (`tests/`)
- `postman_collection.json` — Downloadable Postman v2.1 API collection
- `vercel.json` & `render.yaml` — Cloud deployment configurations for Vercel and Render

---

## Local Setup

1. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```
2. **Configure environment variables:**
   Copy `backend/.env.example` to `backend/.env` and set:
   - `PORT=5000`
   - `MONGO_URI` (optional locally — automatically falls back to an in-memory store if omitted)
   - `JWT_SECRET`
   - `GEMINI_API_KEY` / `API_KEY` (optional — uses built-in demo fallback responses if omitted)
   - `HF_API_KEY` (optional for Stable Diffusion XL text-to-image)
3. **Start the server:**
   ```bash
   npm start
   ```
4. **Open in browser:**
   - App Showcase Portal: `http://localhost:5000/`
   - Swagger API Docs: `http://localhost:5000/api-docs`
   - Health Check: `http://localhost:5000/api/health`
   - Postman Collection: `http://localhost:5000/postman_collection.json`

---

## Testing, Performance & Security Verification

Run the automated Jest + Supertest integration suite with code coverage:

```bash
cd backend
npm test
```

Security controls enabled in `backend/middleware/security.js`:
- **Helmet.js** HTTP security headers
- **CORS** configurable origin policy
- **Express Rate Limiting** (`/api` throttling)
- **XSS & NoSQL Injection Sanitization** (strips `$`-prefixed/dotted Mongo operators and `<script>` vectors)
- **bcryptjs + JWT** authentication and role-based access control (`user` vs `admin`)

---

## Step-by-Step Cloud Deployment

### Option A: Deploy to Render
1. Push this repository to GitHub.
2. On [Render](https://render.com), click **New + -> Blueprint** (uses `render.yaml`) or **Web Service**.
3. Set Build Command: `cd backend && npm install`
4. Set Start Command: `cd backend && npm start`
5. Add Environment Variables: `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `API_KEY`.
6. Set Health Check Path to `/api/health`.

### Option B: Deploy to Vercel
1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com) (configured via `vercel.json`).
3. Add `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and `API_KEY` in Project Settings -> Environment Variables.
4. Deploy and verify `/api/health`.
