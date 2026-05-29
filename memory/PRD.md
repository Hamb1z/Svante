# GigLink - PRD

## Overview
GigLink is a React Native Expo mobile marketplace app where users post local gigs and other users (workers) accept them to earn money via a simulated wallet.

## Tech Stack
- Backend: FastAPI + Motor (MongoDB), JWT auth (bcrypt), `/api` prefixed routes
- Frontend: Expo SDK 54, expo-router file-based routing, TypeScript
- Storage: `@/src/utils/storage` (SecureStore for auth token)
- Theme: Light, Swiss & High-Contrast with Electric Blue accent (#0055FF)

## Features Implemented
- Email/password auth with **18+ age verification** at signup (DOB validation server-side)
- Post jobs (title, description, pay, category, location name + lat/lng)
- Browse jobs feed with **list and simulated map view** (visual pins with $price)
- Filter jobs by category (delivery, cleaning, moving, tech, tutoring, general)
- Accept / mark complete flow; simulated wallet transfer between poster and worker
- Polling-based 1:1 messaging between users (every 3 seconds)
- Friends: search users, send/accept friend requests, friend list
- Wallet: balance display, top-up ($25/$50/$100 simulated), transaction history
- Ratings & reviews 1-5 stars after job completion; profile shows avg rating + recent reviews
- Bottom tabs: Explore | My Gigs | Post | Messages | Profile

## API Endpoints (all under /api)
- POST /auth/signup, /auth/login, GET /auth/me, PATCH /users/me
- GET /users/search, /users/{id}
- POST /jobs, GET /jobs, /jobs/mine, /jobs/{id}, POST /jobs/{id}/accept, /jobs/{id}/complete
- POST/GET /messages, /messages/threads, /messages/{other_id}
- POST /friends/request, /friends/accept, GET /friends
- GET /wallet, POST /wallet/topup
- POST /ratings, GET /ratings/{uid}

## Known Limitations
- Map is a simulated visual grid (no react-native-maps) for Expo Go compatibility
- Lat/lng entered manually in post form (defaults to SF coords)
- Wallet is simulated only; no real payments
