'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api, ApiError, EMITENTE_COOKIE } from '@/lib/api';

export interface FormState {
  erro?: string;
  ok?: string;
}

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
};
/** Na edição: string vazia é enviada e significa "apagar o campo". */
const raw = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === 'string' ? v.trim() : undefined;
};
const num = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v === undefined ? undefined : Number(v.replace(',', '.'));
};
const erro = (e: unknown): FormState => ({ erro: e instanceof ApiError ? e.message : 'Erro inesperado. Tente novamente.' });

async function definirEmitente(id: string) {
  (await cookies()).set(EMITENTE_COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
}

// ---------------------------------------------------------------------------
// Emitente / certificado
// ---------------------------------------------------------------------------

export async function selecionarEmitente(fd: FormData) {
  const id = str(fd, 'emitenteId');
  if (id) await definirEmitente(id);
  redirect('/clientes');
}

export async function salvarEmitente(_: FormState, fd: FormData): Promise<FormState> {
  const id = str(fd, 'id');
  const body = {
    razaoSocial: str(fd, 'razaoSocial'),
    nomeFantasia: str(fd, 'nomeFantasia'),
    ...(id ? {} : { cnpj: str(fd, 'cnpj') }),
    inscricaoMunicipal: str(fd, 'inscricaoMunicipal'),
    email: str(fd, 'email'),
    telefone: str(fd, 'telefone'),
    cep: str(fd, 'cep'),
    logradouro: str(fd, 'logradouro'),
    numero: str(fd, 'numero'),
    complemento: str(fd, 'complemento'),
    bairro: str(fd, 'bairro'),
    codigoMunicipioIbge: str(fd, 'codigoMunicipioIbge'),
    municipio: str(fd, 'municipio'),
    uf: str(fd, 'uf')?.toUpperCase(),
    opcaoSimplesNacional: num(fd, 'opcaoSimplesNacional'),
    regimeApuracaoSN: num(fd, 'regimeApuracaoSN'),
    regimeEspecialTributacao: num(fd, 'regimeEspecialTributacao') ?? 0,
    serieDpsPadrao: str(fd, 'serieDpsPadrao'),
  };
  try {
    if (id) {
      await api(`/emitentes/${id}`, { method: 'PATCH', body: JSON.stringify(body), semEmitente: true });
    } else {
      const criado = await api<{ id: string }>('/emitentes', { method: 'POST', body: JSON.stringify(body), semEmitente: true });
      await definirEmitente(criado.id);
    }
  } catch (e) {
    return erro(e);
  }
  revalidatePath('/', 'layout');
  return { ok: 'Emitente salvo.' };
}

export async function enviarCertificado(_: FormState, fd: FormData): Promise<FormState> {
  const arquivo = fd.get('pfx');
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: 'Selecione o arquivo .pfx' };
  const envio = new FormData();
  envio.set('pfx', arquivo, arquivo.name);
  envio.set('senha', String(fd.get('senha') ?? ''));
  try {
    const r = await api<{ titular: string; validoAte: string }>('/certificados', { method: 'POST', body: envio });
    revalidatePath('/configuracoes/certificado');
    return { ok: `Certificado de ${r.titular} importado (válido até ${new Date(r.validoAte).toLocaleDateString('pt-BR')}).` };
  } catch (e) {
    return erro(e);
  }
}

// ---------------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------------

function tomadorDoForm(fd: FormData, prefixo = '') {
  const p = (k: string) => `${prefixo}${k}`;
  return {
    tipoPessoa: str(fd, p('tipoPessoa')),
    documento: str(fd, p('documento')),
    nome: str(fd, p('nome')),
    inscricaoMunicipal: str(fd, p('inscricaoMunicipal')),
    email: str(fd, p('email')),
    telefone: str(fd, p('telefone')),
    cep: str(fd, p('cep')),
    logradouro: str(fd, p('logradouro')),
    numero: str(fd, p('numero')),
    complemento: str(fd, p('complemento')),
    bairro: str(fd, p('bairro')),
    codigoMunicipioIbge: str(fd, p('codigoMunicipioIbge')),
    municipio: str(fd, p('municipio')),
    uf: str(fd, p('uf'))?.toUpperCase(),
  };
}

export async function salvarCliente(_: FormState, fd: FormData): Promise<FormState> {
  const id = str(fd, 'id');
  const { tipoPessoa, documento, ...resto } = tomadorDoForm(fd);
  let destino: string;
  try {
    if (id) {
      const opcionais = Object.fromEntries(
        ['nomeFantasia', 'inscricaoMunicipal', 'email', 'telefone', 'complemento'].map((k) => [k, raw(fd, k)]),
      );
      await api(`/clientes/${id}`, { method: 'PATCH', body: JSON.stringify({ ...resto, ...opcionais }) });
      destino = id;
    } else {
      const c = await api<{ id: string }>('/clientes', {
        method: 'POST',
        body: JSON.stringify({ tipoPessoa, documento, ...resto, nomeFantasia: str(fd, 'nomeFantasia') }),
      });
      destino = c.id;
    }
  } catch (e) {
    return erro(e);
  }
  revalidatePath('/clientes');
  redirect(`/clientes/${destino}`);
}

export async function removerCliente(fd: FormData) {
  await api(`/clientes/${str(fd, 'id')}`, { method: 'DELETE' });
  revalidatePath('/clientes');
  redirect('/clientes');
}

// ---------------------------------------------------------------------------
// Notas
// ---------------------------------------------------------------------------

export async function emitirNota(_: FormState, fd: FormData): Promise<FormState> {
  const modo = str(fd, 'modo');
  const regime = str(fd, 'regimeTributos');
  const body = {
    ...(modo === 'vinculada' ? { clienteId: str(fd, 'clienteId') } : { tomador: tomadorDoForm(fd, 'tomador.') }),
    competencia: str(fd, 'competencia'),
    servico: {
      codigoTributacaoNacional: str(fd, 'codigoTributacaoNacional'),
      codigoTributacaoMunicipal: str(fd, 'codigoTributacaoMunicipal'),
      codigoNbs: str(fd, 'codigoNbs'),
      descricao: str(fd, 'descricao'),
      codigoMunicipioPrestacao: str(fd, 'codigoMunicipioPrestacao'),
    },
    valores: {
      valorServico: num(fd, 'valorServico'),
      aliquotaIss: num(fd, 'aliquotaIss'),
      issRetido: fd.get('issRetido') === 'on',
      ...(regime === 'sn' ? { pTotTribSN: num(fd, 'pTotTribSN') } : {}),
      ...(regime === 'normal'
        ? { pTotTrib: { federal: num(fd, 'pFed') ?? 0, estadual: num(fd, 'pEst') ?? 0, municipal: num(fd, 'pMun') ?? 0 } }
        : {}),
    },
  };
  if (modo === 'vinculada' && !str(fd, 'clienteId')) return { erro: 'Selecione o cliente' };

  let notaId: string;
  try {
    const nota = await api<{ id: string }>('/notas/emitir', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'idempotency-key': str(fd, 'idempotencyKey') ?? crypto.randomUUID() },
    });
    notaId = nota.id;
  } catch (e) {
    return erro(e);
  }
  revalidatePath('/notas');
  redirect(`/notas/${notaId}`);
}

export async function cancelarNota(_: FormState, fd: FormData): Promise<FormState> {
  const id = str(fd, 'id');
  try {
    await api(`/notas/${id}/cancelar`, {
      method: 'POST',
      body: JSON.stringify({ codigoMotivo: num(fd, 'codigoMotivo'), motivo: str(fd, 'motivo') }),
    });
  } catch (e) {
    return erro(e);
  }
  revalidatePath(`/notas/${id}`);
  return { ok: 'Nota cancelada na Sefin.' };
}

export async function reprocessarNota(fd: FormData) {
  const id = str(fd, 'id');
  await api(`/notas/${id}/reprocessar`, { method: 'POST' });
  revalidatePath(`/notas/${id}`);
}

// ---------------------------------------------------------------------------
// Municípios (lista de convênios da NFS-e Nacional)
// ---------------------------------------------------------------------------

export async function sincronizarMunicipios(): Promise<void> {
  await api('/municipios/sincronizar', { method: 'POST', semEmitente: true });
  revalidatePath('/municipios');
}
