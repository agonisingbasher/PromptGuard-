# PromptGuard / DevAudit

Analisador híbrido de código multilíngue, SQL, `Dockerfile` e prompts (`AGENTS.md` / system prompts) com motor determinístico puro, cache por hash SHA-256, quota diária de IA por IP, fallback automático e modo BYOK sem persistência de chaves.

## Demo pública (GitHub Pages, custo zero)

**[Abrir o PromptGuard no navegador](https://agonisingbasher.github.io/PromptGuard-/)** — o motor determinístico roda 100% no navegador, sem chave e sem enviar seu conteúdo a nenhum servidor. BYOK é opcional: a chave fica só em memória, nunca é salva, o conteúdo é mascarado e a chamada vai direto do navegador ao provedor escolhido. IA do servidor, histórico, cache, quota e banco de dados exigem o back-end deste repositório rodando à parte (Docker Compose abaixo); na página estática, o modo IA do servidor e o histórico ficam desativados. **Groq:** os padrões antigos `llama-3.3-70b-versatile` (BYOK) e `llama-3.1-8b-instant` (servidor) foram descontinuados pelo Groq em 2026-08-16 — essa era a causa da falha, não CORS. O BYOK agora usa `openai/gpt-oss-120b` (alternativa leve: `openai/gpt-oss-20b`) e o servidor usa `openai/gpt-oss-20b`, ambos com JSON Schema estrito e erros localizados nos quatro idiomas. A chave BYOK nunca é salva.  

## Arquitetura do Monorepo

- `packages/shared`: contratos TypeScript compartilhados.
- `packages/engine`: motor determinístico puro (custo zero, sem rede) e testes Vitest.
- `apps/api`: API Fastify + PostgreSQL + Redis + integração Groq no servidor e BYOK opcional.
- `apps/web`: interface React + TypeScript + Tailwind (4 idiomas: `pt-BR`, `en`, `es`, `fr`).
- `infra/migrations`: migrations SQL (`001_init.sql` e `002_ai_lote3.sql`).

## Como rodar com Docker Compose

1. Copie `.env.example` para `.env`.
2. Para usar apenas o motor determinístico (custo zero), mantenha `GROQ_API_KEY=` vazia.
3. Para habilitar a IA do servidor, preencha `GROQ_API_KEY` apenas no `.env` do servidor (nunca no front-end).
4. Execute:
   ```bash
   docker compose up --build -d
   docker compose ps
   ```

Acesse http://localhost:5173 e a API em http://localhost:3001. As portas publicadas ficam em loopback. Troque a senha de exemplo antes de usar dados próprios. Em volume novo o Postgres executa as duas migrações. Em volume do Lote 2 faça backup e execute apenas a segunda antes de subir a nova API.

```bash
docker compose up -d postgres redis
docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < infra/migrations/002_ai_lote3.sql
```

## Desenvolvimento

Node 20+ e npm 10+. Na raiz, execute os comandos abaixo. Exporte DATABASE_URL e REDIS_URL para instâncias locais já inicializadas e ajuste CORS_ORIGIN e VITE_API_URL se mudar as portas. Rode npm run dev:api e npm run dev:web em terminais separados.

```bash
npm ci
npm run typecheck
npm test
npm run build
```

Após o build, use `node tests/integration.mjs` apenas com TEST_DATABASE_URL e TEST_REDIS_URL apontando para instâncias **descartáveis e vazias** em 127.0.0.1. A prova aplica migrações, grava dados de teste e simula provedores.

## Linguagens e frameworks

O seletor de código e o upload reconhecem JavaScript, TypeScript, React (JSX/TSX), Angular, Vue, C#, PHP, Python, Go e Java. Cada perfil tem regras determinísticas específicas (e detecção comum de segredos). SQL, Dockerfile e prompts possuem formatos separados. O perfil genérico procura possíveis segredos e permite IA opcional com consentimento. Os resultados são heurísticos, sem compilação, execução, AST completo ou garantia de segurança; valide os achados manualmente. O upload detecta linguagens pela extensão e Angular também por nomes como `*.component.ts`; ajuste o seletor se necessário.

## Uso e limites

- GET /health indica processo ativo. GET /ready verifica as dependências.
- POST /api/analyses recebe o conteúdo do editor. Uma análise nova retorna 201. Uma repetição elegível retorna 200 com cacheHit antes de cobrar quota ou chamar IA.
- GET /api/analyses e GET /api/analyses/:id consultam histórico e detalhes. O histórico é compartilhado. Restrinja a rede e use HTTPS e autenticação externa antes de expor a instância.
- O editor oferece exemplos, escolha de idioma e análise determinística. A regra JS005 é heurística e pode produzir falsos positivos. Revise os achados manualmente.
- Com consentimento, a IA recebe conteúdo mascarado. O cache usa SHA-256 sobre a versão mascarada e parâmetros da análise. A máscara é heurística. Nunca cole credenciais ou material confidencial.
- Sem chave do servidor, com quota esgotada ou falha de IA, o motor local continua disponível. AI_DAILY_QUOTA_PER_IP limita a chave Groq do servidor a três usos por IP em 86400 segundos por padrão. RATE_LIMIT_MAX_REQUESTS controla o tráfego geral. Mantenha TRUST_PROXY=false salvo atrás de proxy confiável que substitua os cabeçalhos de origem.
- BYOK envia a chave em x-byok-key somente para a requisição. O servidor a utiliza no provedor escolhido. A chave fica fora do armazenamento, dos logs e do histórico. BYOK ignora o cache compartilhado e a quota de IA do servidor. O provedor pode cobrar pelo uso.
- Destinos fixos para Groq, OpenAI, Google, Anthropic e OpenRouter. O modelo é editável e tem padrão por provedor em packages/shared. Timeout padrão de 15 s. O navegador guarda apenas a preferência de idioma e continua funcionando sem armazenamento.
