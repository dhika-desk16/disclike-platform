# Disclike Platform

Backend API untuk aplikasi **Disclike** — platform sosial real-time mirip Discord, dibangun dengan NestJS, Prisma (PostgreSQL), Socket.io, dan LiveKit.

## Deskripsi Singkat Proyek

**Disclike Platform** adalah layanan backend (REST API + WebSocket) yang menyediakan autentikasi, manajemen user, komunitas, saluran teks & suara, pesan langsung, pertemanan, dan notifikasi real-time. Server berjalan dengan prefix global `/api/v1` pada port 3000 (dapat dikonfigurasi) dan dikonsumsi oleh frontend `disclike-client`.

Teknologi utama: NestJS 12, Prisma ORM (PostgreSQL >= 15), Socket.io (namespace `/events`), LiveKit Server SDK untuk voice channel, JWT + refresh token (Argon2), serta integrasi email via Brevo dan OAuth (Google, GitHub).

## Fitur-Fitur Utama

- **Authentication**: Register/login email+password (Argon2 + JWT dengan refresh token via cookie), verifikasi email, OAuth Google & GitHub
- **Authorization**: Modul permission/RBAC untuk kontrol akses berbasis peran
- **User**: Manajemen profil dan pencarian pengguna
- **Community**: Komunitas, channel teks/suara, kategori channel, member, role, invitation, dan join request
- **Message**: Pesan pada channel komunitas
- **Direct Message**: Chat pribadi antar pengguna
- **Friendship**: Permintaan dan manajemen teman
- **Notification**: Notifikasi real-time
- **Events (WebSocket)**: Namespace `/events` berbasis Socket.io dengan autentikasi token untuk update real-time
- **Voice (LiveKit)**: Penerbitan token dan integrasi voice channel via LiveKit
- **Email**: Pengiriman email transaksional melalui Brevo
- **File Upload**: Penyimpanan file di `./storage/uploads` (multer)
- **Keamanan**: CSRF protection, CORS whitelist (APP_BASE_URL), cookie-parser, ValidationPipe (whitelist + transform)
- **Konsistensi Respons**: ResponseInterceptor dan HttpExceptionFilter dengan format respons seragam
- **Testing**: Vitest (unit, e2e, coverage), oxlint (type-aware lint), Prettier

## Cara Menjalankan Website (Setup)

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup Environment Variables

Salin `.env.example` menjadi `.env` dan sesuaikan nilai berikut:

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

### 3. Siapkan Database (PostgreSQL >= 15)

```bash
npx prisma migrate deploy   # atau prisma migrate dev
npx prisma generate
npm run seed:permissions   # (opsional) seed data permission
```

### 4. Development Mode

```bash
npm run start:dev
```

API tersedia di `http://localhost:3000/api/v1`.

### 5. Build & Production

```bash
npm run build
npm run start:prod
```

### 6. Testing

```bash
npm run test        # unit tests
npm run test:e2e    # e2e tests
npm run test:cov    # test coverage
```

## Screenshot Tampilan Website

Proyek ini adalah **backend API** sehingga tidak memiliki tampilan UI sendiri. Seluruh tampilan website (login, dashboard, komunitas, chat, voice) di-render oleh frontend `disclike-client` — screenshot-nya tersedia di README `disclike-client`.

Berikut contoh bentuk respons JSON yang konsisten dari API ini:

```json
{
  "success": true,
  "message": "OK",
  "data": { },
  "meta": null,
  "timestamp": "2026-12-21T00:00:00.000Z",
  "path": "/api/v1/..."
}
```

Dan contoh respons error:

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
