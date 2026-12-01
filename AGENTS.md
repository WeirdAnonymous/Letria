# Letria — notas do projeto

- Chamadas de IA passam por `POST /api/letria` (`src/routes/api/letria.ts`), com streaming em texto puro.
- Modos e ferramentas ficam em `src/lib/letria-prompts.ts`; as instruções da Lia ficam divididas em `src/lib/ai/` (personalidade, escrita, segurança, memória, contexto, modelos, erros) para mudar uma parte sem afetar as outras.
- `src/lib/letria-ai.server.ts` só faz o transporte (OpenAI-compatible); erros no meio do stream vão como marcador `STREAM_ERROR_MARKER` para o navegador manter o texto parcial.
- Limite de contexto definido uma vez em `src/lib/ai/lia-context.ts` e usado pelo navegador e pelo servidor, para não haver números diferentes em cada ponta.
- Regras de segurança (18+, menores) são aplicadas no servidor (`violatesMinorSafety`, cabeçalho/conta de idade), não só no prompt nem no localStorage.
- Limite diário fica no Supabase via RPC com service_role (fallback em memória); nunca confiar no primeiro item de x-forwarded-for.
- Rodar `bun run test` e `bun run build` antes de publicar; cada regra de IA/limite tem teste em `src/test/`.
- A Lia aceita conteúdo adulto / NSFW entre personagens adultos (18+) quando o usuário pedir; nunca envolvendo menores de 15.
