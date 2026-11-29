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

# Pedidos por endereço visitante, por dia (padrão: 500).
LETRIA_DAILY_LIMIT_PER_VISITOR=500
```

Qualquer provedor compatível com a API de chat completions do OpenAI funciona (OpenAI, Groq, Together, OpenRouter, modelos self-hosted, etc.).

## Dados e limites

- Projetos, conversas, versões, memória de personagens/universo e textos salvos ficam no `localStorage` do navegador. Não há conta nem sincronização entre dispositivos; limpar os dados do navegador apaga esses registros.
- Exporte conversas em TXT ou todos os dados num backup JSON. A importação mantém IDs diferentes e, em caso de ID repetido, usa o registro mais recente.
- Dite e ouça respostas pelo suporte de voz do navegador. A disponibilidade e a qualidade variam conforme navegador e aparelho.
- Arquivos TXT, DOCX e PDFs com texto selecionável são convertidos localmente no navegador; imagens e PDFs escaneados não têm OCR.
- O endpoint aplica um limite diário por endereço IP encaminhado pelo host. O contador padrão vive na memória do processo: reiniciar o servidor zera o contador, e várias instâncias não compartilham o mesmo limite. Para impor um limite global em escala, conecte-o a um armazenamento compartilhado ou exija login.
- O campo de texto aceita até 200.000 caracteres. O servidor retorna avisos diferentes para limite diário, texto/contexto grande, configuração inválida e indisponibilidade do provedor.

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
- Conversas e projetos persistidos no navegador
- Memória de projeto para sinopse, universo, personagens e continuidade
- Formatação Markdown e ações de copiar, parar e gerar novamente
- Textos das ferramentas salvos no navegador
- Lista de conversas com busca, favoritos, renomear, apagar e exportar
- Backup JSON e exportação TXT
- Ditado, leitura em voz alta e importação de arquivos TXT/DOCX/PDF
- Histórico de versões, meta diária de palavras e controles de criatividade

## Próximos passos (roadmap)

- Estúdio de escrita (editor de capítulos, linha do tempo, relações e organização…)
- Contas e sincronização de projetos entre dispositivos
- Exportação DOCX / PDF
- Planos gratuito e premium
