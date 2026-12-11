# H0M SPIN & TRUTH

**Online Multiplayer Egyptian Truth & Dare Game with Realistic 3D Bottle & Live Voice Chat**  
Developed by **H0M**

---

## Features

- **Real Online Multiplayer (2–12 Players)**: Authoritative Node.js + Express + Socket.IO server with room codes, shareable invitation links (`/?room=CODE`), reconnection tokens, owner controls, and player kick support.
- **Realistic 3D Glass Bottle (Three.js)**: Procedurally lathed transparent glass bottle with `RoomEnvironment` PBR reflections, liquid core, front mouth & back base directional indicators, and server-synchronized physics deceleration. The bottle's actual final orientation determines the **Questioner (Base)** and **Answerer (Mouth)**.
- **Real Live Voice Chat (LiveKit + WebRTC)**:
  - Uses **LiveKit Cloud** (`livekit-server-sdk` + `livekit-client`) when `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are configured.
  - Automatically falls back to **WebRTC Peer-to-Peer Mesh** over Socket.IO signaling when LiveKit credentials are omitted.
  - Includes real microphone capture, Voice Activity Detection (VAD), audio level meters, mic device selector, mic loopback test, incoming mute, per-player volume mixer, and 4 owner-controlled voice modes (`open`, `question`, `answer`, `discussion`).
- **324 Egyptian Arabic Questions & Dares**: Across 9 categories (`صراحة محرجة`, `صراحة مضحكة`, `حب ورومانسية`, `أسئلة بين الأصحاب`, `أسئلة شخصية`, `أسئلة عميقة`, `أسرار واعترافات`, `أسئلة جريئة`, `تحديات مضحكة`), plus custom questions add/remove and non-repeating deck logic.
- **Mobile-First Arabic RTL & Optional English UI**: Full RTL layout tailored for iPhone Safari, Android Chrome, tablets, and desktop browsers.

---

## Local Installation

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`.

---

## LiveKit Cloud Configuration (Recommended for 4–12 Players)

1. Create a free project at [LiveKit Cloud](https://cloud.livekit.io).
2. Copy your **WebSocket URL** (`wss://...`), **API Key**, and **API Secret**.
3. Set them in your server environment / `.env`:
   ```env
   LIVEKIT_URL="wss://your-project.livekit.cloud"
   LIVEKIT_API_KEY="API..."
   LIVEKIT_API_SECRET="..."
   ```
4. Never prefix these secrets with `VITE_`. They stay strictly on the Express backend (`/api/livekit/token`).

---

## Production Build & Deployment

1. Build the frontend bundle:
   ```bash
   npm run build
   ```
2. Start the Node.js production server:
   ```bash
   NODE_ENV=production npx tsx server.ts
   ```
   - **Backend Host (Render / Railway / Fly.io / Cloud Run)**: Deploy the full repository with sticky WebSocket support enabled on port `3000` (or `PORT`).
   - **Managed PostgreSQL (Optional)**: Apply `db/schema.sql` to your PostgreSQL instance and set `DATABASE_URL` when scaling across multiple instances with Redis Socket.IO adapter.
   - **Vercel Frontend (Optional Split Deploy)**: If hosting the static Vite `dist/` on Vercel separately, configure `VITE_SOCKET_URL` or proxy `/socket.io` and `/api/*` to your Node.js Socket.IO backend.
