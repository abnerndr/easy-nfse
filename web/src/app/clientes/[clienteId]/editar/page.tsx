import { api } from '@/lib/api';
import type { Cliente } from '@/lib/types';
import { ClienteForm } from '@/components/cliente-form';

export default async function EditarClientePage({ params }: { params: Promise<{ clienteId: string }> }) {
  const { clienteId } = await params;
  const cliente = await api<Cliente>(`/clientes/${clienteId}`);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Editar cliente</h1>
      <ClienteForm cliente={cliente} />
    </div>
  );
}
