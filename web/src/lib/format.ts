export function documento(v: string): string {
  if (v.length === 11) return v.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  if (v.length === 14) return v.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  return v;
}

export function moeda(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '—';
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function data(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export function dataHora(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

/** Competência é gravada como DATE (UTC): exibir sem conversão de fuso. */
export function competencia(v: string): string {
  const [a, m] = v.slice(0, 7).split('-');
  return `${m}/${a}`;
}

export function cep(v: string): string {
  return v.replace(/^(\d{5})(\d{3})$/, '$1-$2');
}
