# Letria

Toda ideia merece ganhar vida.

Plataforma de IA para escrita e criação literária — standalone, sem dependência do Lovable.

## Stack

- TanStack Start + React + TypeScript
- Tailwind CSS
- API de IA OpenAI-compatible (você escolhe o provedor)

## Configuração da IA

Crie um arquivo `.env` (ou configure no seu host):

```env
LETRIA_AI_API_KEY=sua-chave-aqui
LETRIA_AI_BASE_URL=https://api.openai.com/v1
LETRIA_AI_MODEL=gpt-4o-mini
```

Qualquer provedor compatível com a API de chat completions do OpenAI funciona (OpenAI, Groq, Together, OpenRouter, modelos self-hosted, etc.).

## Desenvolvimento

```sh
npm install   # ou bun install
npm run dev
```

## O que já está pronto

- Página inicial
- Assistente (Lia) com 6 modos
- 15 ferramentas universais de escrita
- Modo claro / escuro
- Streaming de respostas da IA

## Próximos passos (roadmap)

- Estúdio de escrita (editor, capítulos, personagens, universos…)
- Contas e memória por projeto
- Exportação DOCX / PDF / TXT
- Planos gratuito e premium
