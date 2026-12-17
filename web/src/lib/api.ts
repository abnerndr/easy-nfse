import 'server-only';
import { cookies } from 'next/headers';

export const EMITENTE_COOKIE = 'emitenteId';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(mensagemDeErro(body) ?? `Erro ${status} na API`);
  }
}

function mensagemDeErro(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return typeof body === 'string' ? body : undefined;
  const b = body as { message?: unknown; erros?: { codigo: string; descricao: string }[]; violacoes?: { message?: string }[] };
  const partes: string[] = [];
  if (Array.isArray(b.message)) partes.push(b.message.join('; '));
  else if (typeof b.message === 'string') partes.push(b.message);
  if (Array.isArray(b.erros)) partes.push(b.erros.map((e) => `[${e.codigo}] ${e.descricao}`).join(' | '));
  if (Array.isArray(b.violacoes)) partes.push(b.violacoes.map((v) => v.message ?? JSON.stringify(v)).join(' | '));
  return partes.filter(Boolean).join(' — ') || undefined;
}

export async function emitenteAtual(): Promise<string | undefined> {
  return (await cookies()).get(EMITENTE_COOKIE)?.value;
}

/** Chamada à API NestJS feita SOMENTE no servidor (a API_KEY nunca vai ao navegador). */
export async function api<T>(path: string, init: RequestInit & { semEmitente?: boolean } = {}): Promise<T> {
  const { semEmitente, headers, ...rest } = init;
  const emitenteId = semEmitente ? undefined : await emitenteAtual();
  const isForm = rest.body instanceof FormData;

  const res = await fetch(`${process.env.API_URL}${path}`, {
    ...rest,
    cache: 'no-store',
    headers: {
      'x-api-key': process.env.API_KEY ?? '',
      ...(emitenteId ? { 'x-emitente-id': emitenteId } : {}),
      ...(rest.body && !isForm ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
  });

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* texto puro */
  }
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : '';
}
