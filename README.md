# PromptGuard / DevAudit

O Lote 2 analisa código, SQL, Dockerfiles e prompts com 14 regras locais. Devolve achados, recomendações, uma nota de 0 a 100 e uma estimativa de tokens. A API se comunica com o PostgreSQL e o Redis locais. Não há IA, telemetria, chamadas a serviços externos de análise ou chave de API. O primeiro build precisa de internet para baixar imagens e dependências.

## Execução com Docker Compose v2

Use Docker com Compose v2. Para trabalhar fora dos containers use Node.js 20 ou superior e npm 10 ou superior.

```sh
cp .env.example .env
docker compose up --build -d
docker compose ps
curl -i http://localhost:3001/health
curl -i http://localhost:3001/ready
```

Aguarde postgres, redis e api ficarem healthy. Só a API publica porta, em loopback. A imagem Node multi-stage instala pelo lockfile com npm ci e só mantém dependências de produção no runtime, sob appuser. A API espera os dois serviços saudáveis. O Compose monta infra/migrations/001_init.sql na inicialização do Postgres 16. Ele roda automaticamente apenas ao criar o volume pgdata. Para uma base local existente, confira o destino e aplique manualmente o script idempotente se necessário. CREATE IF NOT EXISTS não transforma tabelas antigas nem limpa dados anteriores. O Redis 7 usa redisdata. Pare com docker compose down, que preserva os volumes nomeados.

## Desenvolvimento

```sh
npm ci
npm run typecheck
npm test
npm run build
```

O pretypecheck gera as declarações de shared e engine consumidas pelos workspaces. O build compila shared, engine e api nessa ordem. Para execução nativa, prepare uma base PostgreSQL com a extensão pgcrypto disponível, aplique a migração, inicie Redis e exporte DATABASE_URL e REDIS_URL apontando para esses serviços. Exporte HOST=127.0.0.1 para uso local. Execute npm run start:api ou npm run dev:api após compilar. O processo lê process.env, sem carregar .env automaticamente. O Compose não publica as portas dos bancos no host.

## Variáveis

| Variável | Padrão e função |
|---|---|
| NODE_ENV, LOG_LEVEL | production, info. O Compose fixa production. |
| PORT, HOST | 3001 e 0.0.0.0. No Compose, PORT muda a porta do host e a interna permanece 3001. |
| TRUST_PROXY | false. Só use true se a API receber tráfego exclusivamente de um proxy confiável que substitua os cabeçalhos de encaminhamento. |
| CORS_ORIGIN | http://localhost:5173. Aceita lista separada por vírgula. Evite o curinga. |
| MAX_PAYLOAD_BYTES, MAX_CONTENT_CHARS | 262144 bytes no corpo e 120000 unidades de string no conteúdo. |
| RATE_LIMIT_WINDOW_SEC, RATE_LIMIT_MAX_REQUESTS | 60 segundos e 30 requisições por IP. |
| POSTGRES_USER, POSTGRES_DB, POSTGRES_PASSWORD | promptguard, promptguard e valor de exemplo local. Troque antes de usar com dados próprios. |
| DATABASE_URL, REDIS_URL | Obrigatórias fora do Compose. O Compose monta a conexão PostgreSQL a partir de POSTGRES_* e usa redis://redis:6379. |
| POSTGRES_PORT, REDIS_PORT | 5432 e 6379 são referências no exemplo. Não configuram portas publicadas. |

## API Fastify 5

GET /health retorna 200 se o processo responde. GET /ready retorna 200 quando PostgreSQL e Redis respondem, ou 503 se degradado. O limite por janela fixa exclui essas duas rotas. Ao ultrapassar a cota, retorna 429 com Retry-After. Se o Redis falhar, o limitador registra aviso e permite a solicitação.

POST /api/analyses aceita inputType code, sql, dockerfile ou prompt, language opcional de até 40 caracteres e content obrigatório. O servidor normaliza CRLF e remove espaços das extremidades. Exemplo fictício para uma base vazia:

```sh
for i in 1 2; do
  curl -i http://localhost:3001/api/analyses -H 'Content-Type: application/json' \
    -d '{"inputType":"code","language":"typescript","content":"console.log(1);"}'
done
```

Campos selecionados da primeira resposta (HTTP 201):

```json
{"inputType":"code","language":"typescript","contentPreview":"console.log(1);","score":97,"cacheHit":false}
```

A segunda retorna 200 com o mesmo id e cacheHit true. A resposta completa inclui findings, counts, tokenEstimate, versão, tamanho, hash e data. GET /api/analyses/:id busca por UUID. GET /api/analyses?page=1&limit=20&inputType=code filtra o histórico (limite 1–100, filtro opcional). Os GETs refletem a execução original. cacheHit no POST indica a origem daquela resposta. Entradas inválidas retornam 400, corpo excessivo 413 e UUID inexistente 404.

## Arquitetura e limites

- packages/shared contém contratos TypeScript. packages/engine contém regras puras e testes Vitest. apps/api valida com Zod e usa pg e ioredis. apps/web reserva o frontend para o Lote 3, junto da integração opcional com Groq.
- PostgreSQL armazena análises, achados e cache SHA-256 por versão do motor, tipo, linguagem e texto normalizado. A transação grava as três tabelas. Duas requisições simultâneas em cache frio ainda podem gerar duas análises. O índice único mantém uma referência de cache.
- O preview usa até três linhas e 240 caracteres, com máscara por linha antes do corte. Evidências e diffs também passam por máscara. Os padrões são heurísticos e podem deixar passar formatos desconhecidos. Use apenas dados fictícios. A API local não tem autenticação nem separação de histórico por usuário. CORS não substitui controle de acesso.
- Cada ocorrência desconta 25 (critical), 15 (high), 8 (medium), 3 (low) ou 0 (info), com piso 0 e teto 100. Tokens são uma estimativa arredondada para cima, caracteres divididos por 3,5 em código e SQL ou 4 nos demais tipos.
- DF001–DF005 verificam tags, USER, ordem das cópias, peso da base e segredos. DF002 considera o último USER do estágio final. Não resolve herança da imagem, variáveis ou alvos intermediários. DF004 não mede tamanho.
- JS001–JS006 procuram logs, any, SQL interpolado, execução dinâmica, await e credenciais. Sem AST, JS003 pode perder SQL multilinha. JS005 é low, usa proximidade textual de try e catch e pode errar em blocos longos, escopos vizinhos e tratamento no chamador.
- PR001–PR003 procuram repetição, formato ausente e instruções suspeitas. Ignoram algumas repetições curtas, reconhecem sinais de formato em português e inglês e podem sinalizar citações educativas ou perder paráfrases.
- Para aceite, valide os três comandos npm, os três serviços saudáveis, POST repetido, máscara de uma chave fictícia na primeira linha inclusive nos GETs, e DF002 em uma imagem com builder root e estágio final não-root.
