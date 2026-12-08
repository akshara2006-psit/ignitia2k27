# IGNITIA — PSIT Kanpur Annual Techno-Cultural Fest

![Node.js](https://shields.io)
![Express.js](https://shields.io)
![Docker](https://shields.io)
![Vanilla JS](https://shields.io)

Official web application for **IGNITIA**, the annual techno-cultural festival of **PSIT Kanpur**. Built with HTML5, CSS3, Vanilla JavaScript, Node.js, Express.js, and Docker, featuring an interactive 3D showcase, event catalog, 3-day schedule, multi-mode payment gateway checkout, and QR-verified digital E-Passes.

---

## ✨ Features

- **Spatial 3D Campus Showcase:** Interactive CSS 3D gyroscope stage with pointer tilt, explode controls, finish themes (*Solar Amber*, *Electric Cobalt*, *Obsidian Gold*), and a 7-card 3D fanned arena coverflow.
- **Events Directory & Live Search:** Browse *Technical*, *Cultural*, *Gaming*, and *Pro-Nite* events with instant category tabs and keyword search.
- **3-Day Fest Schedule:** Day-by-day event timeline across campus venues (Day 1, Day 2, Day 3).
- **Pass Booking & Payment Gateway:**
  - **Direct UPI QR + UTR Mode:** Generates dynamic scannable UPI QR codes (`upi://pay`) and mobile deep links using a configured UPI ID, with duplicate-protected UTR reference verification.
  - **Razorpay Integration:** Server-side order creation via the Razorpay Orders API and timing-safe `HMAC-SHA256` signature verification.
  - **Sandbox Test Mode:** Built-in instant checkout simulation when no external payment credentials are configured.
- **Digital E-Pass Wallet:** Generates unique `IGN26-XXXXXX` pass codes with scannable SVG QR export and email-based pass sync.

---

## 🛠️ Tech Stack

- **Frontend:** HTML5, CSS3 (Custom Properties, Grid, 3D Transforms), Vanilla JavaScript (ES Modules)
- **Backend:** Node.js, Express.js (`server.js`)
- **Utilities:** `dotenv`, `qrcode`
- **Containerization:** Docker, Docker Compose (`node:22-alpine`)

---

## 📂 Project Structure

```text
├── index.html              # Main application markup and modals
├── server.js               # Express server, catalog API, and payment verification
├── package.json            # Node.js dependencies and scripts
├── Dockerfile              # Production container definition
├── docker-compose.yml      # Compose service with healthcheck on port 3000
├── .env.example            # Environment variable template
├── public/
│   ├── css/
│   │   └── styles.css      # Responsive styling, 3D stage, coverflow, and modals
│   └── js/
│       └── app.js          # Client state, rendering, checkout, and wallet logic
└── src/
    ├── data/
    │   └── catalog.js      # Arenas, pass tiers, events, and schedule data
    └── assets/
        └── images/         # Arena showcase imagery
```

---

## 🚀 Local Setup

### Prerequisites
- **Node.js** v18+ (`v22` recommended)
- **npm**

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables (Optional)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Choose one of the following payment modes in `.env`:

- **Direct UPI QR Mode** *(no merchant account required)*:
  ```env
  UPI_ID=yourname@oksbi
  UPI_NAME=IGNITIA PSIT
  ```
- **Razorpay Mode**:
  ```env
  PAYMENT_KEY_ID=rzp_test_xxxxxxxx
  PAYMENT_KEY_SECRET=xxxxxxxxxxxxxxxx
  ```
- **Sandbox Demo Mode**: Leave both `UPI_ID` and `PAYMENT_KEY_ID` empty.

### 3. Start the Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🐳 Docker Deployment

Make sure `package-lock.json` is present (`npm install` generates it automatically), then build and start the container:

```bash
docker compose up --build -d
```

The service runs on [http://localhost:3000](http://localhost:3000) with a built-in container healthcheck polling `/api/health`.

To stop the container:
```bash
docker compose down
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health and active payment gateway mode |
| `GET` | `/api/catalog` | Returns arenas, passes, events, and schedule slots |
| `POST` | `/api/payments/create-order` | Validates input, computes server-side total, initializes order |
| `POST` | `/api/payments/verify-upi-utr` | Verifies UPI UTR reference and issues digital E-Pass |
| `POST` | `/api/payments/authorize-sandbox` | Generates signed sandbox authorization payload |
| `POST` | `/api/payments/verify` | Verifies `HMAC-SHA256` payment signature and issues E-Pass |
| `GET` | `/api/passes/lookup?email=` | Retrieves issued E-Passes by attendee email |
