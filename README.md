# Eagle POS System 🦅

A high-performance, offline-first Point of Sale and Accounting system designed for small to medium retail businesses. Built with Electron.js and React, focusing on security, simplicity, and reliability.

## ✨ Key Features
- **Sales Management:** Fast POS interface with barcode scanner support and thermal printing.
- **Inventory Tracking:** Real-time stock movements (IN/OUT/ADJUST) with low-stock alerts.
- **Financial Analytics:** Detailed daily and monthly reports for profits, sales, and expenses.
- **Advanced Security:** Role-based access control (Manager vs. Staff) via PIN protection.
- **Data Encryption:** Sensitive configurations and passwords are encrypted/hashed within the SQLite database.
- **Branding & Customization:** Dynamic support for store logos, local currencies, and custom receipt headers/footers.

## 🛠 Tech Stack
- **Frontend:** React.js
- **Desktop Wrapper:** Electron.js
- **Database:** SQLite (via better-sqlite3)
- **Security:** SHA-256 Hashing & Custom Data Obfuscation

---

## ⚖️ License & Terms of Use
This project is licensed under a **Modified MIT License**. Please refer to the [LICENSE](./LICENSE) file for full legal terms, liability disclaimers, and data protection policies.

---

## 🚀 Development Setup
1. Clone the repository.
2. Run `npm install` to install dependencies.
3. Run `npm run dev` to start the development environment.
4. To generate a secure, obfuscated production build: `npm run build`.

**Developed by: Eagle Software Development 🦅**
