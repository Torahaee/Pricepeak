# PricePeak

AI-powered smart shopping and price comparison platform built with React (Vite), Express, and MySQL.

## Features

- Compare product prices across platforms (Amazon, Flipkart, Best Buy, Tata Cliq)
- Search live listings from MySQL via `/search?q=...`
- JWT authentication with `bcrypt` password hashing (`/api/auth/register`, `/api/auth/login`)
- Historical price visualization and comparison UI

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide React
- **Backend:** Node.js, Express, MySQL (`mysql2`), `cors`, `dotenv`, `bcryptjs`, `jsonwebtoken`

## Environment Variables

Backend (`.env`):

```env
DB_HOST=your-mysql-host
DB_PORT=3306
DB_USER=your-mysql-user
DB_PASSWORD=your-mysql-password
DB_NAME=railway
JWT_SECRET=your-strong-secret
PORT=3000
FRONTEND_URL=http://localhost:5173
```

Frontend (optional, defaults to `http://localhost:3000`):

```env
VITE_API_URL=http://localhost:3000
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Load `schema.sql` into your MySQL database (or run `node db/init.js`).
3. Start the backend server:
   ```bash
   npm start
   ```
4. Start the frontend dev server:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```
