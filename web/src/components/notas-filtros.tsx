import Link from 'next/link';

/** Filtros via GET (searchParams): cliente, período de competência, status e busca. */
export function NotasFiltros({
  acao,
  valores,
  clientes,
}: {
  acao: string;
  valores: Record<string, string | undefined>;
  clientes?: { id: string; nome: string }[];
}) {
  return (
    <form action={acao} className="mb-4 grid gap-3 sm:grid-cols-6">
      {clientes && (
        <select name="clienteId" defaultValue={valores.clienteId ?? ''} className="input sm:col-span-2">
          <option value="">Todos os clientes</option>
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      )}
      <input type="date" name="de" defaultValue={valores.de} className="input" title="Competência de" />
      <input type="date" name="ate" defaultValue={valores.ate} className="input" title="Competência até" />
      <select name="status" defaultValue={valores.status ?? ''} className="input">
        <option value="">Todos os status</option>
        {['PENDENTE', 'AUTORIZADA', 'CANCELADA', 'REJEITADA'].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <input name="busca" defaultValue={valores.busca} placeholder="Nome, CPF/CNPJ, nº ou chave" className="input" />
      <div className="flex gap-2 sm:col-span-6">
        <button className="btn-primary">Filtrar</button>
        <Link href={acao} className="btn-secondary">
          Limpar
        </Link>
      </div>
    </form>
  );
}
