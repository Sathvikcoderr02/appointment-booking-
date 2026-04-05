# Aurora Book — appointment scheduling (React Native + MongoDB)

A cross-platform **Expo (React Native)** client with a small **Node.js + Express + Mongoose** API. Users register, browse providers, see **real availability** computed from MongoDB appointments, book slots, and cancel upcoming sessions.

**Product name in-app:** Aurora Book — dark “aurora” UI, glass panels, Syne + DM Sans typography, floating tab bar, category chips, and a modal booking flow.

## Architecture

| Layer | Stack |
|--------|--------|
| Mobile app | Expo SDK 54, expo-router, expo-image, expo-blur, expo-linear-gradient, expo-haptics, expo-secure-store |
| API | Express, Mongoose, bcryptjs, JWT |
| Data | MongoDB Atlas (connection string via env only) |

**Why an API?** React Native apps must not embed MongoDB credentials or talk to Atlas directly from the device. The server holds `MONGODB_URI` and exposes REST endpoints under `/api`.

## Security (read this first)

- **Never commit** `server/.env` or paste Atlas passwords into source code or chat history.
- If a database password was shared publicly, **rotate it in MongoDB Atlas** and update your local `server/.env` only.
- Use a strong, unique `JWT_SECRET` in production.

## Prerequisites

- Node.js 20+ recommended  
- MongoDB Atlas cluster and a database user  
- For **physical phones**: the API must be reachable from the device (same Wi‑Fi LAN IP, tunnel like ngrok, or a hosted API). `localhost` / `127.0.0.1` on the phone points to the phone itself, not your computer.

## 1. API setup

```bash
cd server
cp .env.example .env
# Edit .env: MONGODB_URI, JWT_SECRET, PORT (default 3000)
```

**MongoDB URI tip:** append a database name before query params, e.g.  
`mongodb+srv://USER:PASS@cluster.mongodb.net/appointment_app?retryWrites=true&w=majority`

Install and seed sample providers (skipped if providers already exist):

```bash
npm install
npm run seed
npm run dev
```

Health check: `GET http://localhost:3000/health`

### API summary

- `POST /api/auth/register` — `{ email, password, name }`
- `POST /api/auth/login` — `{ email, password }`
- `GET /api/providers` — list  
- `GET /api/providers/:id` — detail  
- `GET /api/providers/:id/slots` — next 14 days, `available` flags  
- `GET /api/appointments` — Bearer token  
- `POST /api/appointments` — `{ providerId, startTime, notes? }`  
- `PATCH /api/appointments/:id/cancel` — Bearer token  

## 2. App setup

From the **repository root**:

```bash
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to your API base URL (no trailing slash)
npm install
npx expo start
```

**Examples**

- iOS Simulator / same machine: `http://127.0.0.1:3000`
- Android emulator → host machine: `http://10.0.2.2:3000`
- Physical device: `http://YOUR_LAN_IP:3000` (firewall allowing the port)

## 3. Building APK / iOS binaries

Install [EAS CLI](https://docs.expo.dev/build/introduction/) and log in:

```bash
npm install -g eas-cli
eas login
eas build:configure
```

- **Android APK (internal testing):** `eas build -p android --profile preview`  
  This repo’s `eas.json` sets `buildType: "apk"` for the `preview` profile.

- **iOS:** `eas build -p ios --profile preview` (requires Apple Developer account for device builds; simulator builds can use a separate profile with `"simulator": true`).

**Note:** Production iOS distribution (TestFlight/App Store) needs bundle identifiers, signing, and privacy strings configured in Apple Developer / App Store Connect — not automated in this README.

## Assumptions

- Slot grid uses the **server’s local timezone** for “business hours” generation; all APIs return **ISO 8601** UTC strings for actual instants.
- Provider images use remote HTTPS URLs (Unsplash) from the seed script.
- JWT is stored with **expo-secure-store** on device.

## Project layout

- `app/` — expo-router screens: auth, tabs (Discover / Agenda / You), provider detail, booking modal  
- `components/aurora/` — UI primitives (background, glass, buttons, typography)  
- `context/AuthContext.tsx` — session + secure token  
- `lib/api.ts` — typed fetch client  
- `server/` — Express API and Mongoose models  

## Libraries & tools

See root `package.json` and `server/package.json` for full dependency lists. Highlights: **Expo**, **React Navigation** (via expo-router), **Mongoose**, **jsonwebtoken**, **bcryptjs**.

---

Good luck with your submission — keep secrets in `.env`, rotate any exposed credentials, and point `EXPO_PUBLIC_API_URL` at a URL your test devices can reach.
