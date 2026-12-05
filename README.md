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

# Pedidos por conta/visitante, por dia (padrão: 500).
LETRIA_DAILY_LIMIT_PER_VISITOR=500

# Limite compartilhado e registro de consumo (recomendado em produção).
# Chave "service_role" do Supabase: só no servidor, nunca com prefixo VITE_.
SUPABASE_SERVICE_ROLE_KEY=
# Cabeçalho de IP confiável do seu host (ex.: cf-connecting-ip na Cloudflare,
# x-real-ip na Vercel). Sem ele, o Letria usa uma ordem segura padrão.
LETRIA_TRUSTED_IP_HEADER=

# Controle de custos
LETRIA_AI_MAX_OUTPUT_TOKENS=4000        # saída máxima numa conversa
LETRIA_AI_MAX_TOOL_OUTPUT_TOKENS=8000   # saída máxima nas ferramentas
LETRIA_AI_TIMEOUT_MS=600000             # tempo máximo de uma resposta (10 min)
LETRIA_MAX_CONCURRENT_PER_VISITOR=2     # respostas simultâneas por pessoa

```

Modelos de raciocínio (`o1`, `o3`, `o4`, `gpt-5`…) são detectados automaticamente: recebem `max_completion_tokens` e não recebem `temperature`.

### Banco (Supabase)

Rode `supabase/migrations/20261130000000_letria_usage.sql` no SQL Editor. Ele já cria `letria_data` (se ainda não existir) antes do gatilho, então funciona tanto num projeto novo quanto num que já tem a tabela. Ele cria:

- `letria_usage` + funções `letria_consume_request` / `letria_record_output`: limite diário compartilhado entre instâncias e consumo (pedidos, caracteres enviados e recebidos) por conta ou visitante. Só o servidor acessa.
- `letria_data_history` + gatilho: guarda as 5 últimas versões da nuvem de cada conta sempre que ela é sobrescrita, para recuperar algo perdido numa sincronização.

No fim do arquivo há duas consultas comentadas para conferir se as tabelas e o gatilho foram criados.

Sem `SUPABASE_SERVICE_ROLE_KEY`, o limite volta a ser um contador em memória por instância (o servidor avisa no log).

Qualquer provedor compatível com a API de chat completions do OpenAI funciona (OpenAI, Groq, Together, OpenRouter, modelos self-hosted, etc.).

## Dados e limites

- Projetos, conversas, versões, memória e textos salvos ficam no **IndexedDB** do navegador (com migração automática a partir do `localStorage` antigo) e, com conta, são sincronizados com o Supabase (veja abaixo).
- Exporte conversas em TXT ou todos os dados num backup JSON. A importação mantém IDs diferentes e, em caso de ID repetido, usa o registro mais recente.
- Dite e ouça respostas pelo suporte de voz do navegador. A disponibilidade e a qualidade variam conforme navegador e aparelho.
- Arquivos TXT, DOCX e PDFs com texto selecionável são convertidos localmente no navegador; imagens e PDFs escaneados não têm OCR.
- Limite diário por conta (com login) ou por IP, guardado no Supabase quando configurado; limite de respostas simultâneas por instância.
- O campo de texto aceita até 200.000 caracteres.
- **Estratégia única de contexto** (`src/lib/ai/lia-context.ts`): o navegador envia até 120 mensagens, o servidor aceita as mesmas 120 e corta pelo orçamento de caracteres (320k) mantendo as mais novas. O que fica de fora é coberto pelo "Resumo da história até agora" da memória (orçamento 240k).
- **Memória em camadas:** histórico completo (no aparelho/nuvem) → resumo progressivo → memória do projeto (estilo, sinopse, universo, personagens, continuidade) → contexto enviado à Lia. "Atualizar com a conversa" processa todas as mensagens ainda não incorporadas, em partes, e lembra até onde já leu. A interface mostra quantas mensagens ainda estão fora da memória e avisa quando passa do limite recomendado.
- Erros diferenciados: falha de conexão, limite do provedor, modelo incompatível, contexto grande, tempo esgotado, resposta interrompida (o texto parcial é mantido), limite diário, geração simultânea, falha ao salvar.

## Instruções da Lia

Ficam em `src/lib/ai/`: `lia-personality.ts`, `lia-writing-rules.ts` (inclui as regras de cada modo), `lia-safety.ts`, `lia-memory.ts`, `lia-context.ts` (contexto e identificação do tipo de pedido: conversar, cena, revisar, planejar, alterar o projeto), `lia-models.ts`, `lia-errors.ts`, `memory-update.ts` e `index.ts`, que monta o prompt. Os testes em `src/test/` cobrem cada parte.

## Desenvolvimento

```sh
npm install   # ou bun install
npm run dev
```

## O que já está pronto

- Modos juvenil/adulto com escolha inicial e aplicação das instruções de segurança à Lia e às ferramentas
- Estúdio de escrita inicial com capítulos, personagens de qualquer idade, elementos do universo, cronologia e análise literária com a Lia; dados salvos localmente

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

- Estúdio de escrita (primeira versão local: editor de capítulos, fichas de personagens, universo e cronologia; sincronização e recursos avançados pendentes)
- Exportação DOCX / PDF
- Planos gratuito e premium


## Conta e sincronização na nuvem (Supabase)

O Letria pode salvar as histórias na nuvem, ligadas a uma conta (e-mail e senha), e sincronizar entre aparelhos.

1. Crie um projeto no Supabase e, no **SQL Editor**, rode o arquivo de migração acima (ele já inclui esta tabela). Para referência, a parte de `letria_data` é:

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

2. Rode também `supabase/migrations/20261130000001_letria_profiles.sql` para criar o perfil com modo de conteúdo imutável por usuários comuns (sem políticas de UPDATE/DELETE).
3. A URL do projeto e a chave *publishable* ficam em `src/lib/supabase.ts` (são públicas). Para trocar, use as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Nunca coloque a chave `service_role`/*secret* no código nem no repositório.

Como funciona: os dados continuam salvos no navegador e uma cópia é enviada à nuvem poucos segundos depois de cada mudança. Ao entrar em outro aparelho, as histórias são mescladas (o registro mais recente vence quando o ID é o mesmo). Ao sair da conta, os dados são removidos do aparelho e continuam na nuvem. Para não perder o trabalho de um aparelho, a gravação na nuvem só acontece se ninguém a alterou desde a última leitura; se alterou, os dados são mesclados antes de enviar. Cada versão sobrescrita fica em `letria_data_history` (5 últimas).

### Login com Google, recuperar senha e exigir login

- **Login com Google:** ative o provedor Google no Supabase (Authentication → Sign In / Providers → Google) com um Client ID e Secret criados no Google Cloud. A URI de retorno a cadastrar no Google é `https://SEU-PROJETO.supabase.co/auth/v1/callback`.
- **Recuperar senha e retorno do login:** no Supabase, em Authentication → URL Configuration, coloque o endereço do site em *Site URL* e em *Redirect URLs*.
- **Exigir login para usar a Lia:** defina na Vercel `LETRIA_REQUIRE_LOGIN=true` e faça um novo deploy. Com login, o limite diário passa a ser por conta (`LETRIA_DAILY_LIMIT_PER_VISITOR`) em vez de por endereço de rede. Sem a variável, o uso continua livre.

### Modos de conteúdo e proteção

O Letria oferece dois ambientes: **modo juvenil** (para usuários menores de 18 anos) e **modo adulto** (para usuários com 18 anos ou mais). A escolha é solicitada na primeira visita e fica registrada no navegador. Quando há uma conta Supabase e a migração `20261130000001_letria_profiles.sql` foi aplicada, ela também é gravada em `letria_profiles`; a tabela permite leitura e inserção pelo próprio usuário, mas não atualização ou exclusão. Assim, a escolha fica vinculada à conta e acompanha o usuário entre aparelhos. A interface não oferece uma troca comum depois da escolha.

O modo juvenil orienta a Lia a não gerar conteúdo sexual explícito nem violência gráfica. O modo adulto permite trabalhar com temas maduros e violência ficcional, respeitando as regras de segurança da plataforma. A API recebe o modo pelo cabeçalho `X-Letria-Content-Mode`; quando há conta com modo salvo, o valor da conta prevalece sobre o cabeçalho.

**Regra independente para personagens:** o Estúdio aceita personagens de qualquer idade, inclusive crianças e recém-nascidos. Histórias não sexuais envolvendo menores são permitidas. Conteúdo sexual envolvendo personagens menores de 15 anos é proibido nos dois modos.

A escolha atual é uma declaração, não uma verificação documental de idade. A linha de perfil impede que uma conta altere ou apague o modo depois de escolhido, mas não comprova que a pessoa informou a faixa etária verdadeira. Visitantes sem conta dependem do armazenamento local, que pode ser alterado. Para um lançamento público que precise garantir a faixa etária, implemente um serviço de verificação de idade adequado.

## Limites conhecidos (leia antes de publicar)

- **A seleção de modo não é verificação de idade.** Contas com a migração aplicada não conseguem editar ou apagar a linha de modo, mas a escolha continua sendo uma declaração. Visitantes sem conta podem alterar o armazenamento local.
- **A triagem de segurança é heurística.** Ela não compreende todo o contexto e não substitui moderação especializada, revisão dos prompts e testes adversariais.
- **Gerações simultâneas** são contadas em memória por instância. Com várias instâncias, cada uma tem seu próprio contador (o limite diário é compartilhado pelo Supabase).
- **IP de visitantes:** defina `LETRIA_TRUSTED_IP_HEADER` conforme o host (ex.: `cf-connecting-ip` na Cloudflare). Sem nenhum cabeçalho, visitantes sem conta dividem o mesmo limite, e o servidor avisa no log.
- **Histórico de versões** (`letria_data_history`) fica guardado, mas ainda não há tela para ver e restaurar.

## Variáveis de ambiente (Vercel)

```env
LETRIA_AI_API_KEY=
LETRIA_AI_BASE_URL=https://openrouter.ai/api/v1
LETRIA_AI_MODEL=
LETRIA_AI_MAX_OUTPUT_TOKENS=16000
LETRIA_AI_MAX_TOOL_OUTPUT_TOKENS=32000
LETRIA_TRUSTED_IP_HEADER=x-real-ip
SUPABASE_SERVICE_ROLE_KEY=   # só na Vercel; nunca no GitHub
```

Limite diário compartilhado: rode `supabase/migrations/20261130000000_letria_usage.sql` no SQL Editor do Supabase e cadastre a `SUPABASE_SERVICE_ROLE_KEY` na Vercel. Sem isso, o contador volta a ser por instância.

Histórico na nuvem: o trigger guarda as **5** versões anteriores de `letria_data` (antes eram 20), para não estourar o plano gratuito com histórias grandes.
