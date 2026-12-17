-- Garante no máximo 1 certificado ativo por emitente (o Prisma não declara índice parcial no schema).
-- Uso: npx prisma migrate dev --create-only --name certificado_ativo_unico
--      cole este SQL no migration.sql criado e rode: npx prisma migrate dev
CREATE UNIQUE INDEX IF NOT EXISTS "certificados_emitente_ativo_unico"
  ON "certificados" ("emitenteId")
  WHERE "ativo" = true;
