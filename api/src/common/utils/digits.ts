/** Mantém só dígitos (CPF, CEP, telefone). */
export const onlyDigits = (v: string): string => v.replace(/\D/g, '');

/** Documento fiscal normalizado: CNPJ pode ser alfanumérico (a partir de 2026). */
export const normalizeDocumento = (v: string): string => v.replace(/[^0-9A-Za-z]/g, '').toUpperCase();

/**
 * aaaa-mm da competência. A competência é gravada como DATE (o Prisma devolve 00:00 UTC)
 * e montada em memória às 12:00 de Brasília: nos dois casos a data UTC é o dia correto.
 */
export const anoMes = (d: Date): string => d.toISOString().slice(0, 7);
