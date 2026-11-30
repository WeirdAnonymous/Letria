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


## Conta e sincronização na nuvem (Supabase)

O Letria pode salvar as histórias na nuvem, ligadas a uma conta (e-mail e senha), e sincronizar entre aparelhos.

1. Crie um projeto no Supabase e, no **SQL Editor**, rode:

```sql
create table public.letria_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.letria_data enable row level security;
create policy "ler o proprio" on public.letria_data for select using (auth.uid() = user_id);
create policy "criar o proprio" on public.letria_data for insert with check (auth.uid() = user_id);
create policy "atualizar o proprio" on public.letria_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar o proprio" on public.letria_data for delete using (auth.uid() = user_id);
```

2. A URL do projeto e a chave *publishable* ficam em `src/lib/supabase.ts` (são públicas). Para trocar, use as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Nunca coloque a chave `service_role`/*secret* no código nem no repositório.

Como funciona: os dados continuam salvos no navegador e uma cópia é enviada à nuvem poucos segundos depois de cada mudança. Ao entrar em outro aparelho, as histórias são mescladas (o registro mais recente vence quando o ID é o mesmo). Ao sair da conta, os dados são removidos do aparelho e continuam na nuvem. Limitações: ainda não há recuperação de senha por e-mail, e usar o Letria não exige login.

### Login com Google, recuperar senha e exigir login

- **Login com Google:** ative o provedor Google no Supabase (Authentication → Sign In / Providers → Google) com um Client ID e Secret criados no Google Cloud. A URI de retorno a cadastrar no Google é `https://SEU-PROJETO.supabase.co/auth/v1/callback`.
- **Recuperar senha e retorno do login:** no Supabase, em Authentication → URL Configuration, coloque o endereço do site em *Site URL* e em *Redirect URLs*.
- **Exigir login para usar a Lia:** defina na Vercel `LETRIA_REQUIRE_LOGIN=true` e faça um novo deploy. Com login, o limite diário passa a ser por conta (`LETRIA_DAILY_LIMIT_PER_VISITOR`) em vez de por endereço de rede. Sem a variável, o uso continua livre.

### Conteúdo adulto e proteção

O Letria é voltado a adultos: a Lia aceita ficção adulta entre personagens maiores de 18 anos, e há uma confirmação de maioridade (18+) na primeira visita (declaração guardada só no navegador). As instruções da Lia (`src/lib/letria-ai.server.ts`) têm um limite fixo: nunca escrever conteúdo sexual envolvendo menores de 18 anos nem personagens descritos como crianças ou adolescentes.
