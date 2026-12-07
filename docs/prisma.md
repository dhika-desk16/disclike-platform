# Dokumentasi Prisma ORM 8 (PostgreSQL)

Dokumentasi ini mencakup panduan lengkap penggunaan **Prisma ORM versi 8** (`@prisma/orm-postgres`) pada proyek **disclike-platform**, mulai dari konsep arsitektur, perintah CLI, alur kerja schema/contract, hingga sintaks query lengkap menggunakan ORM & SQL query builder.

---

## 1. Arsitektur & Perbedaan Kunci Prisma 8

Berbeda dengan Prisma generasi sebelumnya (Prisma 7 atau versi lebih lama yang menggunakan `schema.prisma` dan `@prisma/client`), Prisma 8 mengadopsi model **Data Contract**:

- **Contract Definisi:** Didefinisikan di `src/prisma/contract.prisma`.
- **Artefak Terkompilasi:**
  - `src/prisma/contract.json` (metadata skema machine-readable).
  - `src/prisma/contract.d.ts` (tipe TypeScript lengkap untuk autocomplete IDE).
- **Inisialisasi Client:** Diinisialisasi di `src/prisma/db.ts` menggunakan `@prisma/orm-postgres/runtime`.
- **Akses Namespace Database:** Pada PostgreSQL, semua model diakses melalui namespace skema database (umumnya `public`):
  - ORM API: `db.orm.public.<Model>` (Contoh: `db.orm.public.User`)
  - SQL Query Builder API: `db.sql.public.<table>`
- **Integrasi NestJS:** Disediakan melalui `PrismaService` di `src/prisma/prisma.service.ts` yang meng-export instance `db` dan menangani lifecycle graceful shutdown (`onApplicationShutdown`).

---

## 2. Struktur File Utama

```
disclike-platform/
├── prisma.config.ts             # Konfigurasi Prisma CLI Engine & target database
├── migrations/                  # Riwayat migrasi database
│   └── app/                     # Migrasi khusus aplikasi
├── src/
│   └── prisma/
│       ├── contract.prisma      # Definisi model data, relasi, dan enum
│       ├── contract.json        # Hasil kompilasi contract (di-generate)
│       ├── contract.d.ts        # Deklarasi tipe TypeScript (di-generate)
│       ├── db.ts                # Inisialisasi koneksi Prisma PostgreSQL runtime
│       ├── prisma.service.ts    # Service wrapper untuk NestJS
│       └── prisma.module.ts     # Global NestJS Module
```

---

## 3. Daftar Perintah CLI (Commands)

Pastikan variabel environment `DATABASE_URL` sudah terdefinisi di file `.env`.

### 3.1 Emit / Generate Contract
Setiap kali melakukan perubahan pada file `src/prisma/contract.prisma`, jalankan:
```bash
# Menggunakan npm script:
npm run contract:emit

# Atau langsung menggunakan npx:
npx prisma contract emit
```
Perintah ini memperbarui `src/prisma/contract.json` dan `src/prisma/contract.d.ts`. Selalu commit kedua file artefak ini ke git.

### 3.2 Database & Migrations

| Perintah | Deskripsi |
|---|---|
| `npx prisma contract emit` | Mengompilasi `contract.prisma` menjadi `contract.json` dan `contract.d.ts` |
| `npx prisma db init` | Membuat tabel awal di database langsung dari contract |
| `npx prisma db update` | Menyesuaikan struktur database dengan contract secara langsung (cocok untuk dev/local) |
| `npx prisma migration plan` | Membuat rencana file migrasi baru di `migrations/app/` berdasarkan selisih contract |
| `npx prisma db migrate` | Menjalankan migrasi yang belum terpasang ke database target |
| `npx prisma migration status` | Menampilkan status migrasi dan memeriksa apakah ada drift |
| `npx prisma skills sync` | Menyelaraskan skill instruksi AI lokal dengan versi Prisma terinstall |

Setelah `npx prisma migration plan` menulis package migrasi (di `migrations/app/`), terapkan ke database target dengan:

```bash
npx prisma db migrate
```

Untuk database dev/local yang tidak perlu history migrasi, gunakan `npx prisma db update` untuk menyelarakan langsung dengan contract.

> **Catatan Penting:** Pada Prisma 8, jangan pernah melakukan reset atau drop database untuk mengatasi masalah migrasi. Gunakan `npx prisma db update` untuk database lokal/development atau author migrasi dengan `npx prisma migration plan`.

---

## 4. Cara Menggunakan di NestJS

Inject `PrismaService` pada service atau controller Anda:

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async getUser(id: string) {
    return await this.prisma.db.orm.public.User
      .where({ id })
      .first();
  }
}
```


---

## 5. Panduan Query Lengkap (ORM Queries)

Akses query dilakukan melalui `db.orm.<namespace>.<Model>` (pada PostgreSQL namespace default adalah `public`).

### 5.1 Read Queries (Membaca Data)

#### Mengambil Satu Record (`.first()`)
```typescript
// Berdasarkan klausa where sederhana
const user = await this.prisma.db.orm.public.User
  .where({ email: 'user@example.com' })
  .first();

// Menggunakan callback condition
const user = await this.prisma.db.orm.public.User
  .where((u) => u.email.equals('user@example.com'))
  .first();
```

#### Mengambil Banyak Record (`.all()`)
```typescript
const activeUsers = await this.prisma.db.orm.public.User
  .where((u) => u.disabledAt.isNull())
  .all();
```

#### Memilih Field Tertentu (`.select()`)
```typescript
const profiles = await this.prisma.db.orm.public.User
  .select(['id', 'username', 'displayName'])
  .all();
```

#### Memuat Relasi (`.include()`)
```typescript
const userWithData = await this.prisma.db.orm.public.User
  .where({ id: userId })
  .include({
    settings: true,
    memberships: {
      include: {
        community: true,
        roles: true,
      },
    },
  })
  .first();
```

#### Sorting (`.orderBy()`)
```typescript
const messages = await this.prisma.db.orm.public.Message
  .where({ channelId })
  .orderBy({ createdAt: 'desc' })
  .limit(50)
  .all();
```

#### Pagination (Offset & Cursor)
```typescript
// Offset pagination (skip/offset + limit)
const page = await this.prisma.db.orm.public.User
  .orderBy({ createdAt: 'asc' })
  .offset(20)
  .limit(10)
  .all();

// Cursor pagination (lebih efisien untuk infinite scroll / feed)
const cursorBatch = await this.prisma.db.orm.public.Message
  .orderBy({ id: 'asc' })
  .cursor({ id: lastMessageId })
  .limit(20)
  .all();
```

#### Filtering Lanjutan (Operator & Combinator)
Import operator tambahan jika diperlukan dari `@prisma/orm-postgres/orm-client`:
```typescript
import { and, or, not } from '@prisma/orm-postgres/orm-client';

// Filter kombinasi AND / OR
const results = await this.prisma.db.orm.public.User
  .where((u) => or(
    u.username.contains('john'),
    u.displayName.startsWith('John')
  ))
  .all();

// Filter perbandingan angka atau tanggal
const recentMembers = await this.prisma.db.orm.public.CommunityMember
  .where((m) => m.joinedAt.gte(new Date('2026-01-01')))
  .all();
```

#### Menghitung Record (`.count()`)
```typescript
const totalMembers = await this.prisma.db.orm.public.CommunityMember
  .where({ communityId, status: 'active' })
  .count();
```

---

### 5.2 Write Queries (Menulis & Memodifikasi Data)

#### Menambahkan Record Baru (`.create()`)
```typescript
const newUser = await this.prisma.db.orm.public.User.create({
  email: 'newuser@example.com',
  username: 'newuser',
  displayName: 'New User',
  passwordHash: hashedPassword,
});
```

#### Membuat Sekaligus Banyak Record (`.createMany()`)
```typescript
await this.prisma.db.orm.public.MemberRole.createMany([
  { memberId: 'member-uuid-1', roleId: 'role-uuid-1' },
  { memberId: 'member-uuid-2', roleId: 'role-uuid-1' },
]);
```

#### Mengubah Data (`.update()`)
```typescript
const updatedUser = await this.prisma.db.orm.public.User
  .where({ id: userId })
  .update({
    displayName: 'Updated Name',
    bio: 'Software engineer and gamer',
  });
```

#### Update Banyak Record Sekaligus
```typescript
await this.prisma.db.orm.public.Notification
  .where((n) => and(
    n.recipientId.equals(userId),
    n.readAt.isNull()
  ))
  .update({
    readAt: new Date(),
  });
```

#### Menghapus Data (`.delete()`)
```typescript
// Hapus record spesifik
await this.prisma.db.orm.public.RefreshSession
  .where({ id: sessionId })
  .delete();

// Hapus record kadaluarsa
await this.prisma.db.orm.public.RefreshSession
  .where((s) => s.expiresAt.lt(new Date()))
  .delete();
```

---

#### Upsert (`.upsert()`)
Menyisipkan record jika belum ada, atau memperbarui jika sudah ada:
```typescript
const user = await this.prisma.db.orm.public.User
  .select('id', 'email', 'displayName')
  .upsert({
    create: {
      email: 'user@example.com',
      username: 'user1',
      displayName: 'User One',
    },
    update: {
      displayName: 'User One (Updated)',
    },
  });
```

#### Update & Delete Variasi Khusus
```typescript
// Update dan dapatkan jumlah row yang terpengaruh
const updateCount = await this.prisma.db.orm.public.Notification
  .where((n) => n.recipientId.equals(userId))
  .updateAndCount({ readAt: new Date() });

// Delete banyak dan dapatkan jumlah baris terhapus
const deleteCount = await this.prisma.db.orm.public.RefreshSession
  .where((s) => s.expiresAt.lt(new Date()))
  .deleteAndCount();
```
*(Catatan: `updateAll`, `updateAndCount`, `deleteAll`, `deleteAndCount` menolak pemanggilan jika terdapat klausa `limit`, `offset`, atau `cursor` demi keamanan).*


### 5.3 Filter Relasi & Reducer pada `.include()`

#### A. Filter Relasi (`some`, `none`, `every`)
Digunakan untuk memfilter baris induk berdasarkan kondisi relasinya:
```typescript
// Cari user yang tidak memiliki post dengan kata 'draft'
const users = await this.prisma.db.orm.public.User
  .where((u) => u.messages.none((m) => m.content.ilike('%spam%')))
  .all();

// Cari user yang memiliki setidaknya satu pesan
const activeUsers = await this.prisma.db.orm.public.User
  .where((u) => u.messages.some())
  .all();

// Cari user yang semua verifikasinya sudah digunakan
const verified = await this.prisma.db.orm.public.User
  .where((u) => u.verificationTokens.every((t) => t.usedAt.isNotNull()))
  .all();
```

#### B. Reducer pada `.include()` (Menghitung / Menjumlah Relasi tanpa load array)
Alih-alih memuat seluruh array entitas anak ke memori, Anda bisa mereduksinya menjadi angka scalar langsung di query:
```typescript
// Menghitung jumlah relasi langsung
const usersWithCount = await this.prisma.db.orm.public.User
  .include('messages', (messages) => messages.count())
  .all();
// Hasil: Array<{ ...user, messages: number }> (jika 0 maka mengembalikan 0)

// Menghitung lossless bigint (untuk relasi/angka besar)
const usersWithBigIntCount = await this.prisma.db.orm.public.User
  .include('messages', (messages) => messages.countBigInt())
  .all();
// Hasil: Array<{ ...user, messages: bigint }>

// Mengambil sum, avg, min, max
const usersWithStats = await this.prisma.db.orm.public.User
  .include('messages', (messages) => messages.combine({
    total: messages.count(),
    latestFive: messages.orderBy((m) => m.createdAt.desc()).limit(5),
  }))
  .all();
// Hasil: Array<{ ...user, messages: { total: number; latestFive: Message[] } }>
```

---

### 5.4 Aggregations & Group By (`.aggregate()`, `.groupBy()`)

#### A. Agregasi Global
```typescript
const stats = await this.prisma.db.orm.public.User
  .aggregate((a) => ({
    totalUsers: a.count(),
  }));
// Hasil: { totalUsers: number }

// Menggunakan operasi sum/avg/min/max
const attachStats = await this.prisma.db.orm.public.MessageAttachment
  .aggregate((a) => ({
    totalSize: a.sum('fileSize'),
    maxSize: a.max('fileSize'),
  }));
```

#### B. Group By dengan Having
```typescript
const rolesDistribution = await this.prisma.db.orm.public.CommunityMember
  .groupBy('status')
  .having((h) => h.count().gte(5))
  .aggregate((a) => ({
    memberCount: a.count(),
  }));
```

| Operasi | Tipe Output Standar | Lossless Alternative | Catatan |
|---|---|---|---|
| `count()` | `number` | `countBigInt()` (`bigint`) | Nilai kosong menghasilkan `0` (bukan null) |
| `sum(col)` | `number \| null` | `sumBigInt(col)` (`bigint \| null`) | Nilai kosong menghasilkan `null` |
| `avg(col)` | `number \| null` | `avgDecimal(col)` (`string \| null`) | Nilai kosong menghasilkan `null` |
| `min/max(col)` | Tipe kolom `\| null` | - | Nilai kosong menghasilkan `null` |

---

### 5.5 Full-Text Search (PostgreSQL Native)

Prisma 8 memiliki integrasi native dengan PostgreSQL `tsquery` dan `tsvector`.

```typescript
import { tsquery, websearchToTsquery } from '@prisma/orm-postgres/target/full-text';

// 1. Pencarian menggunakan input user bergaya search engine (websearchToTsquery)
const q = websearchToTsquery('discord bot tutorial -draft');
const hits = await this.prisma.db.orm.public.Message
  .select(['id', 'content', 'createdAt'])
  .where((m) => m.content.fullTextMatches(q))
  .orderBy((m) => m.content.fullTextRank(q).desc())
  .limit(20)
  .all();

// 2. Typeahead / autocomplete prefix (tsquery tag)
const prefixQuery = tsquery`${searchTerm}:*`;
const suggestions = await this.prisma.db.orm.public.Message
  .where((m) => m.content.fullTextMatches(prefixQuery))
  .limit(5)
  .all();
```

---

### 5.6 Row Locking untuk Concurrency (`forUpdate`, `forNoKeyUpdate`)

Di dalam transaksi (`db.transaction`), Anda dapat mengunci baris database untuk mencegah race condition:

```typescript
await this.prisma.db.transaction(async (tx) => {
  // Mengunci baris untuk update:
  const user = await tx.orm.public.User
    .where({ id: userId })
    .forNoKeyUpdate() // Direkomendasikan untuk menghindari bentrok dengan pengecekan FK tabel lain
    .first();

  // Pola Work Queue: mengambil job/task pertama yang belum terkunci
  const job = await tx.orm.public.JoinRequest
    .where({ status: 'pending' })
    .orderBy((j) => j.createdAt.asc())
    .forUpdate({ skipLocked: true })
    .first();
});
```
Metode penguncian yang didukung:
- `.forUpdate()`
- `.forNoKeyUpdate()` (terbaik jika baris direferensikan foreign key oleh operasi paralel)
- `.forShare()`
- `.forKeyShare()`
Opsi tambahan: `{ skipLocked: true }` atau `{ nowait: true }`.

---


### 5.3 Transaksi Database (`db.transaction`)

Ketika beberapa operasi harus bersifat atomik (berhasil semua atau gagal semua):

```typescript
await this.prisma.db.transaction(async (tx) => {
  // 1. Buat role baru di dalam transaksi
  const role = await tx.orm.public.Role.create({
    communityId,
    name: 'Moderator',
    color: '#3498db',
    position: 1,
  });

  // 2. Assign permission ke role tersebut
  await tx.orm.public.RolePermission.create({
    roleId: role.id,
    permissionId: permissionId,
  });
});
```

---

### 5.4 Raw SQL Query Builder (`db.sql`)

Untuk kebutuhan query kompleks, custom projection, atau optimasi khusus, gunakan query builder `db.sql`:

```typescript
// Query mengembalikan rows: gunakan db.query()
const plan = this.prisma.db.sql.public.users
  .select(['id', 'email', 'display_name'])
  .where((u) => u.created_at.gte(new Date('2026-01-01')));

const rows = await this.prisma.db.query(plan);

// Perintah non-returning (UPDATE/DELETE raw): gunakan db.execute()
const updatePlan = this.prisma.db.sql.public.users
  .update({ display_name: 'Super Admin' })
  .where((u) => u.email.equals('admin@example.com'));

await this.prisma.db.execute(updatePlan);
```

---
---

### 5.7 Menyusun Query dengan Fragment, Scope & Custom Collections

#### A. Query Fragments (`db.orm.fragment` & `.with()`)
Untuk membagikan potongan query (seperti filter umum atau `select`/`include` bersama) ke berbagai tempat:
```typescript
import { field, type } from '@prisma/orm-postgres/contract-builder';

// Scope / fragment filter tanggal
const createdSince = (since: Date) =>
  db.orm.fragment({ createdAt: field.column(type.TimestamptzTemporal()) }, (rows) =>
    rows.where((r) => r.createdAt.gte(since)),
  );

// Penggunaan dengan .with()
await db.orm.public.User.with(createdSince(sinceDate)).all();
```

#### B. Mengurutkan Berdasarkan Parameter Request (`orderByField`)
Mencegah SQL injection saat menerima parameter sort dari client:
```typescript
import { orderByField } from '@prisma/orm-postgres/orm-client';

await db.orm.public.Post
  .orderBy(orderByField(db.orm.public.Post, input.orderBy, input.direction, ['title', 'createdAt']))
  .limit(20)
  .all();
```

---

### 5.8 Penamaan Tipe TypeScript & Result Types

Untuk mendeklarasikan tipe data model, hasil query, atau response endpoint:
```typescript
import type { models, Models } from './contract';
import type { Scalars, Shape } from '@prisma/orm-postgres/family-contract/types';
import type { ResultType } from '@prisma/orm-postgres/components/runtime';

// 1. Tipe row scalar tanpa relasi
type UserScalars = Scalars<Models.public_User>;

// 2. Tipe hasil return query fleksibel (termasuk .include / .select)
type UserWithPosts = ResultType<typeof db.orm.public.User.include('posts')>;

// 3. Shape response endpoint kustom (menghilangkan password, memilih kolom relasi tertentu)
type UserResponse = Shape<Models.public_User, { '-': 'passwordHash'; posts: { '+': 'id' | 'title' } }>;
```

---


## 6. Ringkasan Best Practices

1. **Selalu jalankan `npm run contract:emit`** setelah mengedit `contract.prisma` agar TypeScript dan IDE mengenali struktur terbaru.
2. **Gunakan namespace `public`** saat memanggil ORM di PostgreSQL (`this.prisma.db.orm.public.<Model>`).
3. **Manfaatkan Cursor Pagination** (`.cursor().limit().all()`) untuk infinite scrolling performa tinggi dibandingkan limit/offset.
4. **Bungkus operasi multi-tabel krusial dalam `db.transaction`** untuk menjaga integritas data.
5. **Jangan ubah `contract.json` dan `contract.d.ts` secara manual**, biarkan generator CLI yang memperbaruinya.
