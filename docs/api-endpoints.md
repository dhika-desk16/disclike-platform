# Dokumentasi API Endpoint & Fitur

Dokumentasi ini mencakup **seluruh endpoint REST** yang sudah diimplementasi di proyek **disclike-platform** (NestJS + Prisma ORM 8 + PostgreSQL), beserta **fitur-fitur inti** yang sudah jadi.

Semua endpoint dipasang di bawah global prefix `api/v1` yang diatur di `src/main.ts`:

```
http://localhost:PORT/api/v1/<endpoint>
```

---

## 1. Ringkasan Endpoint

### Auth (`/auth`)

| # | Method | Endpoint | Deskripsi | Auth (JWT) | Body / Query |
|---|--------|----------|-----------|------------|--------------|
| 1 | `POST` | `/auth/register` | Registrasi user baru + kirim email verifikasi otomatis | ❌ | `RegisterDto` |
| 2 | `POST` | `/auth/login` | Login email/password, kembalikan `accessToken`, set cookie `refresh_token` (httpOnly, 7 hari) | ❌ | `LoginDto` |
| 3 | `POST` | `/auth/verify-email` | Verifikasi email dengan token | ❌ | `VerifyEmailDto` (`token`) |
| 4 | `POST` | `/auth/resend-verification` | Kirim ulang email verifikasi (jika akun memenuhi syarat) | ❌ | `ResendVerificationDto` (`email`) |
| 5 | `POST` | `/auth/refresh` | Refresh `accessToken` via cookie `refresh_token`; mendeteksi reuse → revoke seluruh session family | ❌ (via cookie) | Cookie `refresh_token` |
| 6 | `POST` | `/auth/logout` | Revoke refresh token + hapus cookie | ❌ | Cookie `refresh_token` |
| 7 | `GET` | `/auth/me` | Mendapatkan profil pengguna yang sedang login | ✅ (`JwtAuthGuard`) | — |

**Contoh body `register`:**

```json
{
  "email": "user@example.com",
  "username": "namauser",
  "displayName": "Nama User",
  "password": "Password123!"
}
```

**Contoh body `login`:**

```json
{
  "email": "user@example.com",
  "password": "Password123!"
}
```

### Community (`/community`)

| # | Method | Endpoint | Deskripsi | Auth | Body / Query |
|---|--------|----------|-----------|------|--------------|
| 8 | `POST` | `/community` | Buat community baru | ✅ | `CreateCommunityDto` |
| 9 | `POST` | `/community/:communityId/join` | Gabung ke community | ✅ | Path `communityId` |
| 10 | `POST` | `/community/:communityId/leave` | Keluar dari community | ✅ | Path `communityId` |
| 11 | `GET` | `/community/public?limit=20` | Daftar community publik (default 20) | ✅ | Query `limit` (number) |
| 12 | `GET` | `/community/:communityId` | Detail satu community | ✅ | Path `communityId` |
| 12a | `GET` | `/community/:communityId/members?limit=20&offset=0` | Daftar member aktif di community (default limit 20, offset 0) | ✅ | Path `communityId`, Query `limit` (1–50), Query `offset` (>=0) |

**Contoh body `create` community:**

```json
{
  "name": "Komunitas Discord",
  "description": "Tempat ngobrol seputar teknologi",
  "visibility": "public"
}
```

### Authorization (`/authorization`)

| # | Method | Endpoint | Deskripsi | Auth | Body |
|---|--------|----------|-----------|------|------|
| 13 | `POST` | `/authorization` | Buat authorization baru | ❌ | `CreateAuthorizationDto` |
| 14 | `GET` | `/authorization` | List semua authorization | ❌ | — |
| 15 | `GET` | `/authorization/:id` | Detail authorization | ❌ | Path `id` |
| 16 | `PATCH` | `/authorization/:id` | Update authorization | ❌ | `UpdateAuthorizationDto` |
| 17 | `DELETE` | `/authorization/:id` | Hapus authorization | ❌ | Path `id` |

### Roles per Community (`/communities/:communityId/roles`)

| # | Method | Endpoint | Deskripsi | Permission yang dibutuhkan | Auth |
|---|--------|----------|-----------|---------------------------|------|
| 18 | `POST` | `/communities/:communityId/roles` | Buat role baru di community | `role.create` | ✅ (`PermissionsGuard`) |
| 19 | `GET` | `/communities/:communityId/roles` | List role di community | `role.view` | ✅ |
| 20 | `PATCH` | `/communities/:communityId/roles/:roleId` | Update role | `role.manage` | ✅ |
| 21 | `DELETE` | `/communities/:communityId/roles/:roleId` | Hapus role | `role.manage` | ✅ |

**Contoh body `create` role:**

```json
{
  "name": "Moderator",
  "color": "#3498db"
}
```

### Sistem

| # | Method | Endpoint | Deskripsi | Auth |
|---|--------|----------|-----------|------|
| 22 | `GET` | `/` | Healthcheck / hello (`AppController`) | ❌ |

---

## 2. Format Respons (Global)

Semua respons di-wrap oleh `ResponseInterceptor` (`src/common/interceptors/response.interceptor.ts`) sehingga memiliki struktur standar:

```json
{
  "statusCode": 200,
  "message": "...",
  "data": { ... }
}
```

Error ditangani oleh `HttpExceptionFilter` (`src/common/filters/http-exception.filter.ts`) dengan standar NestJS:

```json
{
  "statusCode": 400,
  "message": "Email is already registered",
  "error": "Bad Request"
}
```

`ValidationPipe` global diaktifkan (`whitelist`, `forbidNonWhitelisted`, `transform`) sehingga DTO yang tidak sesuai akan otomatis ditolak sebelum sampai ke controller.

---

## 3. Autentikasi & Keamanan

- **Access Token:** JWT (bearer) via `Authorization: Bearer <token>`, dicek oleh `JwtAuthGuard`.
- **Refresh Token:** disimpan dalam cookie `httpOnly`, `sameSite=lax`, `secure` di production, path `/api/v1/auth`, expired 7 hari.
- **Token Rotation:** setiap refresh membuat `RefreshSession` baru dan mencoret yang lama.
- **Token Reuse Detection:** jika refresh token dipakai ulang (indikasi pencurian), seluruh session family direvoke dan semua sesi terkait invalid.
- **CSRF Protection:** diaktifkan dengan `trustedOrigins` dari `APP_BASE_URL`.
- **CORS:** diaktifkan untuk origin frontend dengan `credentials: true`.
- **Email Verification:** user baru wajib verifikasi email sebelum login (`emailVerifiedAt` harus terisi).

---

## 4. Fitur yang Sudah Jadi

### Autentikasi & Sesi
1. Register user dengan email, username, displayName, dan password (hash bcrypt).
2. Login email/password + verifikasi email wajib (`emailVerifiedAt`).
3. Access Token (JWT) + Refresh Token rotation di cookie httpOnly.
4. Refresh token reuse detection → revoke seluruh family sesi.
5. Logout merevoke refresh token dan membersihkan cookie.
6. Endpoint `/auth/me` untuk profil sendiri (dilindungi JWT).
7. Email verifikasi: kirim saat register, verifikasi token, dan resend verifikasi (via `BrevoProvider`).

### Komunitas (Community)
1. Buat community (nama, deskripsi, visibility `public`/`private`).
2. Join dan leave community.
3. Lihat daftar community publik dengan pagination `limit`.
4. Lihat detail satu community.

### RBAC (Role-Based Access Control)
1. CRUD Role per community dengan permission (`role.create`, `role.view`, `role.manage`).
2. `PermissionsGuard` + decorator `@Permissions('...')` untuk kontrol akses fitur-level.
3. Model `Permission`, `Role`, `RolePermission`, `MemberRole`, `ChannelRoleOverride`, `ChannelRoleOverridePermission`.
4. Evaluator permission (`PermissionEvaluatorService.hasPermission`).

### Database (Prisma 8)
- Contract di `src/prisma/contract.prisma`, artefak `contract.json` + `contract.d.ts`.
- Model yang tersedia: `User`, `AuthIdentity`, `RefreshSession`, `EmailVerificationToken`, `UserSettings`, `UserPresence`, `Friendship`, `UserBlock`, `Community`, `CommunityMember`, `Role`, `Permission`, `RolePermission`, `MemberRole`, `ChannelCategory`, `Channel`, `ChannelRoleOverride`, `ChannelRoleOverridePermission`, `Message`, `MessageAttachment`, `MessageReaction`, `Invitation`, `JoinRequest`, `DirectConversation`, `DirectMessage`, `VoiceSession`, `Notification`.
- Akses ORM lewat `db.orm.public.<Model>`.
- Seed permissions tersedia di `src/prisma/seeds/permissions.seed.ts`.

### Infrastruktur
- Global prefix `api/v1`.
- CORS + CSRF protection.
- Global `ValidationPipe`, `ResponseInterceptor`, `HttpExceptionFilter`.
- Prisma 8 runtime via `PrismaService` / `db.ts` (PostgreSQL).

---

## 5. File / Endpoint yang Masih Kosong (Placeholder)

File berikut sudah ada di struktur proyek tetapi **belum memiliki implementasi endpoint**:

- `src/email/email.controller.ts` — class ada, tapi tidak ada route.
- `src/authorization/members/members.controller.ts` — 0 baris.
- `src/authorization/channel-overrides/channel-overrides.controller.ts` — 0 baris.
- `src/authorization/permissions/permissions.controller.ts` — 0 baris.
- `src/auth/services/oauth.service.ts` — 0 baris.
- `src/auth/strategies/google.strategy.ts` — 0 baris.
- `src/auth/strategies/github.strategy.ts` — 0 baris.

---

## 6. Contoh Penggunaan (cURL)

```bash
BASE=http://localhost:3000/api/v1

# Register
curl -X POST $BASE/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"a@b.com","username":"user1","displayName":"User One","password":"rahasia123"}'

# Login (cookie refresh_token otomatis diset)
curl -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"a@b.com","password":"rahasia123"}' \
  -c cookies.txt

# Ambil profil (butuh Access Token)
curl -X GET $BASE/auth/me \
  -H "Authorization: Bearer <ACCESS_TOKEN>"

# Refresh access token via cookie
curl -X POST $BASE/auth/refresh \
  -b cookies.txt -c cookies.txt

# Buat community
curl -X POST $BASE/community \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Komunitas Baru","visibility":"public"}'
```

---

## 7. Referensi Lain di Repositori

- [`docs/prisma.md`](./prisma.md) — Panduan Prisma ORM 8, query ORM & SQL builder, transaksi, full-text search.
- [`docs/database-schema.md`](./database-schema.md) — Lengkapnya model, enum, relasi, dan migrasi database.
- `src/prisma/contract.prisma` — Sumber kebenaran data contract.
- `src/main.ts` — Konfigurasi global prefix, CORS, CSRF, ValidationPipe.
