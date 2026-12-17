import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().positive().default(3333),
  API_KEY: z.string().min(16, 'API_KEY deve ter ao menos 16 caracteres'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  NFSE_ENV: z.enum(['homologacao', 'producao']).default('homologacao'),
  NFSE_LAYOUT: z.enum(['nt004', 'nt009']).default('nt004'),
  NFSE_VER_APLIC: z.string().min(1).max(20).default('nfse-gateway-0.1'),
  NFSE_SEFIN_URL: z.url().optional(),
  NFSE_ADN_URL: z.url().optional(),
  NFSE_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),

  CERT_MASTER_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'CERT_MASTER_KEY deve ter 32 bytes em base64'),
  CERT_MASTER_KEY_VERSION: z.coerce.number().int().positive().default(1),
  /** Chaves antigas para decifrar certificados após rotação: "1:base64,2:base64". */
  CERT_MASTER_KEYS_ANTERIORES: z.string().optional(),

  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET: z.string().min(1),
  R2_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
});

export type Env = z.infer<typeof EnvSchema>;

function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Variáveis de ambiente inválidas:\n${issues}`);
  }
  return parsed.data;
}

export const env: Env = loadEnv();
