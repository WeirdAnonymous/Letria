# Ativar a sincronização do Estúdio

1. Abra o projeto do Letria no Supabase.
2. Entre em **SQL Editor**.
3. Execute o conteúdo de `migrations/20261202000000_letria_studio_cloud.sql`.
4. Publique a nova versão do Letria.
5. Entre na mesma conta em cada dispositivo. O Estúdio será carregado da nuvem e as alterações serão sincronizadas automaticamente após uma pausa na edição.

A tabela `letria_studio_data` usa RLS: cada conta só pode ler e alterar a própria obra. Se houver uma alteração concorrente detectada em outro dispositivo, a sincronização é interrompida com aviso em vez de sobrescrever silenciosamente a versão remota.

Sem login ou sem a migração aplicada, o Estúdio continua funcionando com salvamento local neste aparelho.
