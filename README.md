<div align="center">

# ⚙️ Disclike Platform

**Backend REST API & WebSocket untuk Disclike, platform sosial real-time mirip Discord.**

![NestJS](https://img.shields.io/badge/NestJS_12-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_15+-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![LiveKit](https://img.shields.io/badge/LiveKit-002CF2?style=for-the-badge)

[Fitur](#-fitur-utama) •
[Tech Stack](#-tech-stack) •
[Memulai](#-memulai) •
[Scripts](#-scripts) •
[Format Respons](#-format-respons)

</div>

---

## 📖 Tentang Proyek

**Disclike Platform** menyediakan autentikasi, manajemen user, komunitas, saluran teks & suara, pesan langsung, pertemanan, dan notifikasi real-time. Server memakai prefix global `/api/v1` pada port `3000` (dapat dikonfigurasi) dan dikonsumsi oleh frontend `disclike-client`.

> [!NOTE]
> Repositori ini hanya berisi backend. Screenshot tampilan aplikasi ada di README `disclike-client`.

## ✨ Fitur Utama

| Modul | Deskripsi |
| :--- | :--- |
| 🔐 **Authentication** | Register/login (Argon2 + JWT, refresh token via cookie), verifikasi email, OAuth Google & GitHub |
| 🛡️ **Authorization** | Permission/RBAC berbasis peran |
| 👤 **User** | Manajemen profil dan pencarian pengguna |
| 🏘️ **Community** | Channel teks/suara, kategori, member, role, invitation, dan join request |
| 💬 **Message** | Pesan pada channel komunitas |
| 💌 **Direct Message** | Chat pribadi antar pengguna |
| 🤝 **Friendship** | Permintaan dan manajemen teman |
| 🔔 **Notification** | Notifikasi real-time |
| ⚡ **Events** | Namespace Socket.io `/events` dengan autentikasi token |
| 🎙️ **Voice** | Penerbitan token dan integrasi voice channel LiveKit |
| 📧 **Email** | Email transaksional via Brevo |
| 📁 **File Upload** | Disimpan di `./storage/uploads` (Multer) |

**Keamanan & konsistensi:** CSRF protection, CORS whitelist (`APP_BASE_URL`), cookie-parser, `ValidationPipe` (whitelist + transform), `ResponseInterceptor`, dan `HttpExceptionFilter`.

## 🧱 Tech Stack

| Kategori | Teknologi |
| :--- | :--- |
| **Core** | NestJS 12 (Express), TypeScript 6, RxJS |
| **Database** | PostgreSQL 15+ (`pg`) |
| **ORM** | Prisma 8 RC (`@prisma/orm-postgres`), Prisma Client 7 |
| **Authentication** | JWT, Argon2, Google Auth Library, cookie-parser |
| **Validation** | class-validator, class-transformer |
| **Real-time** | NestJS WebSockets, Socket.io 4 |
| **Voice** | LiveKit Server SDK |
| **Email** | Brevo |
| **Configuration** | NestJS Config, dotenv |
| **Testing** | Vitest 4, Supertest, V8 Coverage |
| **Tooling** | Oxlint (type-aware), Prettier, tsx |

```mermaid
flowchart LR
    A[disclike-client] -->|REST /api/v1| B[disclike-platform]
    A <-->|Socket.io /events| B
    B -->|Prisma| D[(PostgreSQL)]
    B -->|Server SDK| C[LiveKit]
    B -->|Email| E[Brevo]
    A <-->|Voice| C
```

## 🚀 Memulai

### Prasyarat

- Node.js dan npm
- PostgreSQL 15 atau lebih baru
- Akun Brevo, LiveKit, serta OAuth app Google & GitHub

### 1. Install dependencies

```bash
npm install
```

### 2. Atur environment variables

Salin `.env.example` menjadi `.env`, lalu sesuaikan:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/disclike_db"
APP_BASE_URL="http://localhost:5173"
JWT_SECRET="<secret-kuat>"
PORT=3000

# Email (Brevo)
BREVO_API_KEY="<api-key>"
MAIL_FROM_ADDRESS="nama@email.com"
MAIL_FROM_NAME="Disclike"

# OAuth Google
GOOGLE_CLIENT_ID="<client-id>"
GOOGLE_CLIENT_SECRET="<client-secret>"
GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/auth/google/callback

# OAuth GitHub
GITHUB_CLIENT_ID="<client-id>"
GITHUB_CLIENT_SECRET="<client-secret>"
GITHUB_CALLBACK_URL=http://localhost:3000/api/v1/auth/github/callback

OAUTH_SUCCESS_REDIRECT=http://localhost:5173/auth/callback
OAUTH_FAILURE_REDIRECT=http://localhost:5173/login

# LiveKit (voice channel)
LIVEKIT_URL="wss://<host>.livekit.cloud"
LIVEKIT_API_KEY="<api-key>"
LIVEKIT_API_SECRET="<api-secret>"

# Upload
UPLOAD_DIR="./storage/uploads"
```

### 3. Siapkan database

```bash
npm run contract:emit      # generate contract & types
npx prisma db migrate      # terapkan migrasi
npm run seed:permissions   # (opsional) seed permission
```

### 4. Jalankan server

```bash
npm run start:dev
```

API tersedia di **http://localhost:3000/api/v1**.

## 📜 Scripts

| Perintah | Fungsi |
| :--- | :--- |
| `npm run start:dev` | Development dengan watch mode |
| `npm run start:debug` | Development dengan debugger |
| `npm run build` | Build aplikasi |
| `npm run start:prod` | Menjalankan hasil build |
| `npm run test` | Unit test |
| `npm run test:e2e` | End-to-end test |
| `npm run test:cov` | Test coverage |
| `npm run lint` | Lint dengan Oxlint |
| `npm run format` | Format dengan Prettier |

## 📦 Format Respons

<details>
<summary><b>✅ Sukses</b></summary>

```json
{
  "success": true,
  "message": "OK",
  "data": {},
  "meta": null,
  "timestamp": "2026-12-21T00:00:00.000Z",
  "path": "/api/v1/..."
}
```

</details>

<details>
<summary><b>❌ Error</b></summary>

```json
{
  "success": false,
  "message": "Unauthorized",
  "error": {
    "code": "UNAUTHORIZED",
    "details": null
  },
  "timestamp": "2026-12-21T00:00:00.000Z",
  "path": "/api/v1/..."
}
```

</details>
