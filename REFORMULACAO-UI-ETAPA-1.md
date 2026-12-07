# Reformulação visual do Letria — Etapa 1

Direção aprovada: **híbrida** (editorial + moderna + acolhedora), com organização equilibrada.

## O que mudou

- Nova paleta clara e escura em tons de ameixa, lavanda e papel quente.
- Tipografia DM Sans para interface e Fraunces para títulos.
- Cabeçalho reorganizado com navegação mais clara e menu móvel.
- Acesso visível à página de planos.
- Botões de tema e conta com apresentação mais consistente.
- Atalho flutuante da Lia com melhor hierarquia visual.
- Página inicial reconstruída com hierarquia editorial, chamadas principais e áreas Stories/Write mais distintas.
- Nova página `/planos`, ligada aos limites que já existem em `src/lib/plans.ts`.

## O que não foi alterado

- Chamadas de IA, prompts e personalidade da Lia.
- Dados locais, IndexedDB e sincronização Supabase.
- Estrutura de conversas, memória e projetos.
- Editor e dados do Estúdio.
- Regras de segurança e limites do servidor.

## Limitações conhecidas

A página de planos é informativa. O projeto ainda não possui checkout, cobrança, gestão de assinatura ou confirmação de pagamentos. Os limites apresentados vêm das configurações atuais do código e ainda precisam de revisão de produto.

## Próximas etapas sugeridas

1. Reformular Assistente e Ferramentas mantendo seus fluxos atuais.
2. Reformular o Estúdio com editor central e painéis auxiliares responsivos.
3. Criar páginas de perfil, configurações e uso do plano.
4. Testar em telas pequenas, tablet e desktop.
5. Executar `bun run test`, `bun run lint` e `bun run build` antes de publicar.
