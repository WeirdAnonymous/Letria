# Alterações desta versão do Letria

## Modos de conteúdo
- A primeira visita apresenta duas escolhas: modo juvenil (menores de 18 anos) e modo adulto (18 anos ou mais).
- A interface não oferece uma opção comum para trocar o modo depois da escolha.
- A escolha é aplicada aos prompts da Lia e às ferramentas de escrita.
- O modo juvenil recebe instruções adicionais contra conteúdo sexual explícito e violência gráfica.
- Para contas Supabase, a migração `20261130000001_letria_profiles.sql` cria um registro de modo com permissão de leitura e inserção, sem permissões de atualização ou exclusão para usuários comuns.
- Visitantes sem conta usam armazenamento local; isso pode ser apagado ou alterado pelo próprio usuário.
- A escolha é uma declaração, não uma verificação documental de idade.

## Regra independente para personagens
- O Estúdio e as instruções da Lia não usam 15 anos como idade mínima para personagens, usam qualquer idade.
- Conteúdo sexual envolvendo qualquer personagem menor de 15 anos é bloqueado em ambos os modos.

## Estúdio de escrita inicial
- Nova rota `/estudio` acessível pela navegação e pela página inicial.
- Editor de capítulos com contador de palavras.
- Fichas básicas de personagens.
- Área de elementos do universo.
- Cronologia de acontecimentos.
- Análise literária de capítulo com a Lia.
- Nesta versão, os dados do Estúdio são salvos no `localStorage` deste navegador. Ainda não estão sincronizados com a conta/Supabase nem incluídos no backup geral.

## Antes de publicar
1. Instale as dependências com `npm install`.
2. Execute `npm run test`, `npm run lint` e `npm run build` em um ambiente com dependências instaladas.
3. No Supabase, execute a migração `20261130000001_letria_profiles.sql` no SQL Editor, além da migração de uso já documentada no README.
4. Configure os provedores de IA e Supabase conforme o README.
5. Para uma plataforma pública com controle etário real, contrate/integre verificação de idade apropriada. O modo não prova a idade informada.

## Limitação da validação desta entrega
A instalação de dependências não pôde ser concluída neste ambiente. Os arquivos alterados passaram por verificação de sintaxe TypeScript/TSX e testes rápidos das regras de segurança, mas a suíte Vitest, o lint e o build completo ainda precisam ser executados localmente.

## Correções (revisão)
- Corrigidos erros de TypeScript (exports inexistentes em `lib/ai/index.ts`, `document-extract`, `sync-state`, `local-data`, `memory-update`, `assistente.tsx`).
- Filtro de segurança: idade explícita agora cobre 1–14 e não confunde "32 anos" com "2 anos".
- Código formatado com Prettier; testes atualizados (39 passando).
- Plural correto no contador do Estúdio.

## Ampliação do Estúdio e capacidade (02/12/2026)
- Histórico de conversa ampliado para até 120 mensagens e orçamento de 300 mil caracteres, mantendo corte progressivo para respeitar a janela do modelo.
- Orçamento de memória ampliado para 240 mil caracteres; limites de corpo e contexto da API ampliados com validação no servidor.
- Planejamentos longos agora recebem orientação para serem entregues em blocos de até 10 etapas, com continuidade identificada.
- A memória do projeto mostra um lembrete após 15 mensagens ainda não incorporadas. A atualização continua sob controle do autor para evitar chamadas automáticas inesperadas.
- Fichas do Estúdio ampliadas com personalidade, passado, objetivos, voz e relações entre personagens.
- Adicionada exportação do manuscrito em DOCX, gerada localmente no navegador.
- O Estúdio permanece salvo localmente neste aparelho; sincronização em nuvem exige concluir a integração de tabelas e permissões do Supabase antes de ser ativada com segurança.

## Complementos desta atualização

- **Estúdio na nuvem:** sincronização independente do manuscrito, fichas, universo e cronologia com a tabela `letria_studio_data` do Supabase; sincronização automática após pausa na edição; recuperação da versão remota ao entrar em outro dispositivo; proteção contra sobrescrita concorrente detectada.
- **Mapa de relacionamentos:** nova aba visual que conecta fichas quando o nome exato de outro personagem aparece no campo de relações.
- **Privacidade:** migration com Row Level Security para restringir leitura e gravação à conta proprietária.
- **Ativação:** consultar `supabase/README-ESTUDIO-NUVEM.md` e executar a migration no Supabase antes de publicar para habilitar a nuvem. Sem isso, o salvamento local continua funcionando.
