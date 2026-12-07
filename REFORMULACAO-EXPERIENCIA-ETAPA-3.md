# Letria — Experiência de escrita (Etapa 3)

Pacote incremental. Copie os arquivos mantendo os caminhos relativos dentro de `Letria-main`.

## Incluído
- Nova rota `/biblioteca`: cadastro, busca, filtros por categoria/obra, links de referência e remoção de materiais.
- Navegação principal com acesso à Biblioteca.
- Assistente: painel lateral de contexto com as seis seções de memória do projeto ativo.
- Ferramentas: busca, filtros por categoria e seis novas ferramentas de apoio à escrita.
- Estúdio: modo de leitura que oculta os controles de edição e apresenta o capítulo em uma coluna confortável.

## Observações
- A Biblioteca desta etapa salva no armazenamento local do navegador. Ela ainda não sincroniza com a nuvem nem é incluída no backup geral. Isso foi deixado explícito na interface para não prometer uma sincronização inexistente.
- O painel de contexto apenas consulta a memória atual; não altera automaticamente o cânone nem os dados do projeto.
- O modo de leitura é uma visualização, não altera o texto salvo.
- Dependências não foram instaladas neste ambiente; o build completo e os testes de integração precisam ser executados no ambiente do projeto.
