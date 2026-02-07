# Offline POS System 🦅

A fast, offline-first desktop Point of Sale (POS) system built with Electron, React, and SQLite.

## Features
- 🚀 **100% Offline**: No internet required.
- ⚡ **Fast POS**: Barcode scanner ready (keyboard mode).
- 📦 **Inventory Management**: Auto-stock deduction on sales.
- 📊 **Reports**: Daily/Monthly sales.
- 🗄️ **Local Database**: SQLite storage.

## Tech Stack
- **Electron**: Desktop wrapper.
- **React**: UI Library.
- **SQLite (better-sqlite3)**: High-performance local database.
- **Vite**: Fast build tool.

## Setup & Run

### Prerequisites
- Node.js (v18 or later recommended)

### specific instruction for mac (if you have issues with better-sqlite3)
If you encounter errors related to `better-sqlite3` node version mismatch:
```bash
npm install --save-dev @electron/rebuild
npx electron-rebuild -f -w better-sqlite3
```

### Installation
```bash
npm install
```

### Run (Development)
Starts React dev server and Electron window.
```bash
npm run dev
```

### Build (Production)
Builds the app for your OS (Mac .dmg, Windows .exe).
```bash
npm run build
```

## Shortcuts
- **POS Screen**: Default on open.
- **Barcode Scan**: Works globally on POS screen.
- **Enter (in buffer)**: Adds item to cart.
- **Checkout**: Click "PAY CASH" or Press Enter (if button focused).

## Project Structure
- `electron/`: Backend logic (Main process, DB, Preload).
- `src/`: Frontend UI (React components, Context).
- `dist/`: Built frontend assets.
- `release/`: Built desktop installers.

## Database
Data is stored in `local_db.sqlite` in the app directory (dev) or User Data folder (prod).
