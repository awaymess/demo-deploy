# demo-app

Created by **Mini PC DevOps Platform**

## Stack
- **Frontend**: Next.js 14 + TypeScript + Tailwind CSS
- **Backend**: Express + TypeScript
- **Database**: PostgreSQL 16
- **Cache**: Redis 7

## Local Development
```bash
# Frontend
cd frontend && npm install && npm run dev

# Backend
cd backend && npm install && npm run dev
```

## Deploy
Push to `main` branch → GitHub Actions → auto-deploy via webhook.

## URLs
- Frontend: http://demo-app.localhost
- Backend:  http://api.demo-app.localhost
