# Credenciais e pré-requisitos

O que você precisa conseguir fora do projeto antes da primeira emissão. São três itens externos (certificado A1, Cloudflare R2 e banco); todo o resto você gera.

## 0. O município do prestador precisa estar no convênio

A emissão pela Sefin Nacional depende de o município do emitente ter aderido à NFS-e Nacional.

- Lista oficial (tabela Power BI): https://www.gov.br/nfse/pt-br/municipios/monitoramento-adesoes
- Pelo sistema: `npm run convenios:sync -w api` baixa essa mesma tabela e grava em `api/data/municipios-conveniados.json` (veja "Consulta automática" no fim deste arquivo).

Se o município não estiver conveniado, o sistema não consegue emitir por essa via.

## 1. Certificado digital e-CNPJ A1

- **Tipo:** e-CNPJ **A1** (arquivo `.pfx`) do **próprio prestador**. O A3 (token/cartão) não funciona em servidor, e a API recusa certificado de outra raiz de CNPJ.
- **Onde comprar:** qualquer Autoridade Certificadora credenciada pela ICP-Brasil. A lista oficial fica no site do ITI (gov.br/iti). Exemplos conhecidos: Certisign, Serasa Experian, Valid, Soluti, Safeweb. Compre só no site oficial da AC (há golpes com revendedores).
- **Custo de referência (2026):** de R$ 110 a R$ 515, conforme tipo, validade e AC; o e-CNPJ A1 de 1 ano costuma ficar na parte de baixo da faixa.

Passo a passo:

1. Escolha "e-CNPJ A1, 12 meses" e pague.
2. Valide a identidade do representante legal, normalmente por videoconferência (cerca de 15 min), com documento com foto do sócio administrador e os dados da empresa.
3. Baixe ou instale o certificado. Se ele foi instalado no navegador/Windows, **exporte como `.pfx` com a chave privada** e defina uma senha.
4. No sistema: **Certificado** → envie o `.pfx` e a senha.

## 2. Cloudflare R2 (armazenamento de XML/PDF)

1. Crie a conta em https://dash.cloudflare.com e ative o R2. É preciso contratar o R2 antes de gerar o token (em geral, cadastrar um meio de pagamento, mesmo na franquia grátis).
2. Crie o bucket `nfse-gateway`, **privado** (os downloads usam URLs assinadas).
3. Gere o token: **Storage & databases → R2 → Overview → API Tokens → Manage → Create Account API token**, permissão **Object Read & Write**, "Apply to specific buckets only" com o bucket marcado.
4. Copie na hora o **Access Key ID** e o **Secret Access Key**: o segredo não pode ser visto de novo.
5. O **Account ID** aparece no endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (tela de confirmação do token ou página Overview do R2).

Documentação: https://developers.cloudflare.com/r2/api/tokens/

## 3. Variáveis de ambiente

### `api/.env` (copie de `api/.env.example`)

| Variável | Onde conseguir |
|---|---|
| `DATABASE_URL` | Já vem pronta para o `docker compose` do projeto |
| `API_KEY` | Gere: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `CERT_MASTER_KEY` | Gere: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` — **guarde um backup** |
| `NFSE_ENV` | Comece com `homologacao` |
| `NFSE_LAYOUT` | Deixe `nt004` |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Passo 2 |
| `R2_BUCKET` | Nome do bucket (`nfse-gateway`) |
| `PORT`, `CORS_ORIGIN`, `NFSE_VER_APLIC`, `NFSE_TIMEOUT_MS`, `R2_SIGNED_URL_TTL_SECONDS` | Os padrões servem |

### `web/.env.local` (copie de `web/.env.example`)

| Variável | Valor |
|---|---|
| `API_URL` | `http://localhost:3333` |
| `API_KEY` | O **mesmo** valor do `api/.env` |

## 4. Sefin / ADN: não há chave de API

Não existe usuário, senha ou chave da Sefin para o `.env`. A autenticação é o próprio certificado A1, enviado por mTLS em cada chamada, e as URLs de homologação (Produção Restrita) e produção já estão no código.

Ponto em aberto: se o seu município exige alguma habilitação ou parametrização prévia do prestador para emitir por API. O primeiro teste em homologação responde isso; se a Sefin recusar por cadastro ou convênio, fale com a prefeitura.

## Consulta automática de municípios (sem abrir o painel)

O sistema lê o mesmo painel público do gov.br/nfse (Power BI) e guarda a lista em `api/data/municipios-conveniados.json`: 5.571 municípios, com **código IBGE, CNPJ da prefeitura, status do convênio** e se aderiram ao emissor nacional.

- **Na tela:** menu **Municípios** (busca por nome, código IBGE ou CNPJ; filtro por UF e status). A tela **Emitente** mostra a situação do município do prestador.
- **Atualização:** automática quando a API sobe e o arquivo tem mais de 24 h; manual pelo botão **Sincronizar agora** ou por `npm run convenios:sync -w api`.
- **API:** `GET /municipios?busca=&uf=&status=`, `GET /municipios/{codigoIbge}`, `POST /municipios/sincronizar`.

Limites: é a API anônima que o próprio painel usa (publish-to-web), não uma API oficial documentada. Se a Receita trocar o link ou o modelo do painel, a sincronização falha com uma mensagem clara e o sistema continua usando o último arquivo baixado. Para trocar o link sem mexer no código, use `NFSE_CONVENIOS_PBI_URL`.
