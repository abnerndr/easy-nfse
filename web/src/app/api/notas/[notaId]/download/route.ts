import { NextResponse, type NextRequest } from 'next/server';
import { api, ApiError } from '@/lib/api';

/** Pede à API uma Signed URL temporária do R2 e redireciona o navegador para ela. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ notaId: string }> }) {
  const { notaId } = await params;
  const tipo = req.nextUrl.searchParams.get('tipo') ?? 'pdf';
  if (!['pdf', 'xml', 'dps'].includes(tipo)) return NextResponse.json({ erro: 'tipo inválido' }, { status: 400 });
  try {
    const { url } = await api<{ url: string }>(`/notas/${encodeURIComponent(notaId)}/download?tipo=${tipo}`);
    return NextResponse.redirect(url, 302);
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    return NextResponse.json({ erro: e instanceof Error ? e.message : 'Falha no download' }, { status });
  }
}
