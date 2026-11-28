# Letria — notas do projeto

- Chamadas de IA passam por `POST /api/letria` (`src/routes/api/letria.ts`), com streaming em texto puro.
- Prompts e modos ficam em `src/lib/letria-prompts.ts`.
- A lógica de stream está em `src/lib/letria-ai.server.ts` e usa API OpenAI-compatible via variáveis de ambiente.
- A Lia aceita conteúdo adulto / NSFW quando o usuário pedir (liberdade criativa).
