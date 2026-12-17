# NFS-e Gateway

Emissão, cancelamento e arquivamento de NFS-e pelo **Padrão Nacional** (Sefin Nacional + ADN), direto nas APIs do governo, sem intermediários pagos.

- `api/`: NestJS 12 (ESM), Prisma 7 + PostgreSQL, integração com a Sefin (mTLS), DANFSe local e Cloudflare R2.
- `web/`: Next.js 16 (App Router) + Tailwind 4. Fala com a API **só pelo servidor**, então a `API_KEY` nunca chega ao navegador.

## Requisitos

- **Node.js ≥ 22.19** (exigido pela `open-nfse`)
- Docker (para o PostgreSQL local) ou um PostgreSQL 15+
- Bucket no Cloudflare R2 e um token de API com permissão de leitura/escrita
- Certificado digital **A1** (.pfx) do prestador. Veja onde conseguir cada credencial em [CREDENCIAIS.md](CREDENCIAIS.md)
- O prestador habilitado no Sistema Nacional NFS-e (o município precisa ser conveniado)

## Subindo no WSL

```bash
npm install                      # instala os dois workspaces e gera o Prisma Client
docker compose up -d             # PostgreSQL em localhost:5432

cp api/.env.example api/.env     # preencha API_KEY, CERT_MASTER_KEY e R2_*
cp web/.env.example web/.env.local   # API_KEY igual à da API

# gere a chave mestra dos certificados (32 bytes em base64) e cole em CERT_MASTER_KEY
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

cd api
npx prisma migrate dev --name init
# índice parcial: no máximo 1 certificado ativo por emitente
npx prisma migrate dev --create-only --name certificado_ativo_unico
#   → cole o conteúdo de prisma/sql/certificado-ativo-unico.sql no migration.sql criado
npx prisma migrate dev
cd ..

npm run dev:api                  # http://localhost:3333  (GET /health exige x-api-key)
npm run dev:web                  # http://localhost:3000
```

Primeiro uso: **Emitente** → cadastre o prestador → **Certificado** → importe o .pfx → **Clientes** → **Emitir nota**.

## Ambiente (homologação × produção)

| Variável | Valores | Efeito |
|---|---|---|
| `NFSE_ENV` | `homologacao` \| `producao` | URLs da Sefin/ADN e `tpAmb` (2/1) da DPS |
| `NFSE_LAYOUT` | `nt004` \| `nt009` | Leiaute 1.01 (padrão) ou 1.02 (NT 009, Reforma Tributária). Em produção, `nt009` usa `https://sefin.nfse.gov.br/v2` |
| `NFSE_SEFIN_URL` / `NFSE_ADN_URL` | URL | Sobrescrevem as URLs padrão |

A numeração da DPS é separada por emitente, ambiente e série, então testes em homologação não consomem a numeração de produção. As telas listam só as notas do ambiente configurado. Reprocessar ou cancelar uma nota de outro ambiente é recusado.

## Fluxo de emissão

1. `PfxLoaderService` decifra o .pfx e a senha (AES-256-GCM, AAD amarrado ao emitente).
2. `DpsBuilderService` monta a DPS do leiaute configurado e **valida contra o XSD oficial**.
3. `XmlSignerService` assina `infDPS` com XMLDSig (RSA-SHA256, exc-c14n, enveloped).
4. A nota é gravada como `PENDENTE` e a DPS assinada vai para o R2 **antes** do envio.
5. `SefinClientService` envia `POST /nfse` com `{ dpsXmlGZipB64 }` via `https.Agent` com mTLS.
6. Autorizada: o XML da NFS-e e o DANFSe (gerado localmente) vão para o R2 e a nota passa a `AUTORIZADA`. Rejeitada: a nota fica `REJEITADA`, com o código e a mensagem da Sefin.
7. Sem resposta (timeout/5xx): a nota continua `PENDENTE`. **"Consultar na Sefin"** (`POST /notas/:id/reprocessar`) consulta `GET /dps/{id}` e conclui a nota.

Cancelamento: `POST /notas/:id/cancelar` → `pedRegEvento` com `e101101` → `POST /nfse/{chave}/eventos`. Depois disso o DANFSe é regenerado com a marca de cancelada. Se a Sefin não responder, o evento fica PENDENTE e uma nova tentativa é liberada após 1 minuto. Se a Sefin tiver registrado o primeiro pedido, ela rejeita o segundo e a mensagem aparece no histórico da nota. Confira no Portal Nacional.

## Arquivos no R2

```
clientes/{clienteId}/{aaaa-mm}/{chave}.xml | {chave}.pdf | {chave}-dps.xml | {chave}-cancelamento*.xml
avulsas/{aaaa-mm}/...
homologacao/clientes/... e homologacao/avulsas/...   ← tudo que é emitido em homologação
```

A DPS assinada é gravada como `{idDps}-dps.xml` antes do envio e copiada para `{chave}-dps.xml` quando a nota é autorizada.

Os downloads usam Signed URL (`R2_SIGNED_URL_TTL_SECONDS`, padrão de 300 s), pela rota `web/src/app/api/notas/[notaId]/download`.

## Municípios conveniados

`npm run convenios:sync -w api` baixa do painel público do gov.br/nfse a lista de municípios (código IBGE, CNPJ da prefeitura, status do convênio). A API renova o arquivo sozinha uma vez por dia. Detalhes em [CREDENCIAIS.md](CREDENCIAIS.md).

## Endpoints da API

Todos os endpoints exigem `x-api-key`. Os de dados exigem também `x-emitente-id`.

| Método | Rota | |
|---|---|---|
| GET/POST/PATCH | `/emitentes`, `/emitentes/:id` | Prestadores |
| GET/POST | `/certificados` | Importa o .pfx (multipart: `pfx`, `senha`) |
| GET/POST/PATCH/DELETE | `/clientes`, `/clientes/:id` | Tomadores (exclusão lógica) |
| GET | `/notas?clienteId&avulsas&status&de&ate&busca&pagina` | Listagem |
| POST | `/notas/emitir` | Vinculada (`clienteId`) ou avulsa (`tomador`). Header `Idempotency-Key` |
| POST | `/notas/:id/reprocessar` | Reconciliação de nota PENDENTE |
| POST | `/notas/:id/cancelar` | `{ codigoMotivo: 1\|2\|9, motivo }` |
| GET | `/notas/:id/download?tipo=pdf\|xml\|dps` | `{ url, expiraEm }` |
| GET/POST | `/municipios`, `/municipios/:codigoIbge`, `/municipios/sincronizar` | Situação dos municípios na NFS-e Nacional |

## Antes de ir para produção

- Emita e cancele em **homologação** com o seu certificado e os códigos de serviço (`cTribNac`) reais do prestador.
- Confira os percentuais de tributos aproximados (Lei 12.741/2012) para o regime do emitente.
- **Reforma Tributária (IBS/CBS):** o leiaute `nt004` não envia o grupo `IBSCBS`. Antes de virar para `nt009` em produção, confirme nas notas técnicas vigentes se o grupo passou a ser obrigatório para o seu caso. O `DpsBuilderService` ainda não preenche o grupo `ibsCbs`.
- A autenticação é só a `API_KEY` entre o Next.js e a API. Para mais de um usuário, adicione login no `web` (Auth.js, por exemplo) antes de publicar.
- Faça backup da `CERT_MASTER_KEY`: sem ela, os certificados guardados no banco não podem ser decifrados. Para rotacioná-la, mova a chave atual para `CERT_MASTER_KEYS_ANTERIORES` (`versao:base64`), defina a nova chave, aumente `CERT_MASTER_KEY_VERSION` e importe os certificados de novo.
