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
- Conteúdo sexual envolvendo qualquer personagem menor de 18 anos é bloqueado em ambos os modos.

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
- Filtro de segurança: idade explícita agora cobre 1–17 e não confunde "32 anos" com "2 anos".
- Código formatado com Prettier; testes atualizados (39 passando).
- Plural correto no contador do Estúdio.
