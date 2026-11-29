# Database Integration

## Overview

The application uses Prisma ORM 8 with PostgreSQL
as its database runtime.

## Architecture

- `src/prisma/db.ts`: Initializes the Prisma PostgreSQL runtime.
- `src/database/database.constants.ts`: Defines the database injection token.
- `src/database/database.module.ts`: Registers database providers.
- `src/database/database.service.ts`: Provides database access and handles lifecycle cleanup.

## Lifecycle Management

NestJS shutdown hooks are enabled in `src/main.ts`.

The database runtime is closed through its `close()` method
when the NestJS application shuts down.

## Module Integration

`DatabaseModule` is imported by `AppModule`
and provides shared database access to application modules.