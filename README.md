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

# Opcional: modelo reserva, usado após limite, falha de rede ou indisponibilidade.
# Se omitidos, URL e chave do provedor principal serão reutilizadas.
LETRIA_AI_FALLBACK_MODEL=
LETRIA_AI_FALLBACK_BASE_URL=
LETRIA_AI_FALLBACK_API_KEY=

# Pedidos por endereço visitante, por dia (padrão: 500).
LETRIA_DAILY_LIMIT_PER_VISITOR=500
```

Qualquer provedor compatível com a API de chat completions do OpenAI funciona (OpenAI, Groq, Together, OpenRouter, modelos self-hosted, etc.).
O modelo reserva também precisa ser compatível com essa API. O Letria tenta usá-lo quando o modelo principal retorna limite de uso, indisponibilidade ou falha de conexão.

## Dados e limites

- Projetos, conversas, memória de personagens/universo e textos salvos ficam no `localStorage` do navegador. Não há conta nem sincronização entre dispositivos; limpar os dados do navegador apaga esses registros.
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
- Modelo reserva configurável e limite diário por visitante

## Próximos passos (roadmap)

- Estúdio de escrita (editor, capítulos, personagens, universos…)
- Contas e sincronização de projetos entre dispositivos
- Exportação DOCX / PDF / TXT
- Planos gratuito e premium
