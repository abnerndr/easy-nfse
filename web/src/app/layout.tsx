import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { api, emitenteAtual } from '@/lib/api';
import type { EmitenteResumo } from '@/lib/types';
import { documento } from '@/lib/format';
import { selecionarEmitente } from './actions';

export const metadata: Metadata = { title: 'NFS-e Gateway', description: 'Emissão e arquivo de NFS-e Nacional' };

const links = [
  { href: '/clientes', label: 'Clientes' },
  { href: '/notas', label: 'Notas' },
  { href: '/notas/avulsas', label: 'Notas avulsas' },
  { href: '/notas/emitir', label: 'Emitir nota' },
  { href: '/municipios', label: 'Municípios' },
  { href: '/configuracoes/emitente', label: 'Emitente' },
  { href: '/configuracoes/certificado', label: 'Certificado' },
];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let emitentes: EmitenteResumo[] = [];
  let apiOk = true;
  try {
    emitentes = await api<EmitenteResumo[]>('/emitentes', { semEmitente: true });
  } catch {
    apiOk = false;
  }
  const atual = await emitenteAtual();

  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
            <Link href="/" className="font-semibold">NFS-e Gateway</Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                  {l.label}
                </Link>
              ))}
            </nav>
            {emitentes.length > 0 && (
              <form action={selecionarEmitente} className="ml-auto flex items-center gap-2">
                <select name="emitenteId" defaultValue={atual} className="input w-64 py-1">
                  {!atual && <option value="">Selecione o emitente…</option>}
                  {emitentes.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.razaoSocial} — {documento(e.cnpj)}
                    </option>
                  ))}
                </select>
                <button className="btn-secondary py-1">Trocar</button>
              </form>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">
          {!apiOk && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              Não foi possível falar com a API. Confira API_URL e API_KEY em web/.env.local e se a API está rodando.
            </div>
          )}
          {apiOk && emitentes.length === 0 && (
            <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Nenhum emitente cadastrado. <Link className="underline" href="/configuracoes/emitente">Cadastre o prestador</Link> e depois importe o certificado A1.
            </div>
          )}
          {children}
        </main>
      </body>
    </html>
  );
}
