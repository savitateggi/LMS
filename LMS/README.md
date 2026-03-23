# LMS Starter Implementation

This workspace now contains:

- `backend/` - Express + TypeScript API with MySQL integration.
- `frontend/` - Next.js 14 + TypeScript app with auth, subject tree, and video playback flow.

## Backend

1. Copy env file:
   - `backend/.env.example` -> `backend/.env`
2. Install dependencies:
   - `cd backend`
   - `npm install`
3. Run migration SQL in order:
   - `backend/migrations/001_init.sql`
   - `backend/migrations/002_seed_demo.sql` (optional demo content)
4. Start server:
   - `npm run dev`

Base URL: `http://localhost:4000/api`

## Frontend

1. Copy env file:
   - `frontend/.env.example` -> `frontend/.env.local`
2. Install dependencies:
   - `cd frontend`
   - `npm install`
3. Start app:
   - `npm run dev`

App URL: `http://localhost:3000`

Admin tools page: `http://localhost:3000/admin` (requires login)

## Implemented endpoints

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/sessions`
- `POST /api/auth/logout-all`
- `GET /api/users/me`
- `GET /api/subjects`
- `POST /api/subjects`
- `GET /api/subjects/:subjectId`
- `GET /api/subjects/:subjectId/tree`
- `GET /api/subjects/:subjectId/first-video`
- `POST /api/subjects/:subjectId/enroll`
- `POST /api/subjects/:subjectId/sections`
- `PATCH /api/subjects/sections/:sectionId/order`
- `POST /api/subjects/sections/:sectionId/videos`
- `PATCH /api/subjects/videos/:videoId/order`
- `GET /api/videos/:videoId`
- `GET /api/progress/subjects/:subjectId`
- `GET /api/progress/videos/:videoId`
- `POST /api/progress/videos/:videoId`

## Enrollment behavior

Protected learning endpoints require enrollment and return `403 NOT_ENROLLED` when missing:

- `GET /api/subjects/:subjectId/tree`
- `GET /api/subjects/:subjectId/first-video`
- `GET /api/videos/:videoId`
- `GET /api/progress/subjects/:subjectId`
- `GET /api/progress/videos/:videoId`
- `POST /api/progress/videos/:videoId`
