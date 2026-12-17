import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` (postinstall) não precisa de banco: o fallback evita falha antes do .env existir.
  // migrate/db usam a DATABASE_URL real de api/.env.
  datasource: { url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/nfse_gateway' },
});
