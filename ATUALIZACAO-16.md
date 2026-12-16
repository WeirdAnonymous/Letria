# Letria — atualização 16

## Instalação incremental
Extraia os arquivos deste ZIP na raiz do seu projeto Letria-main, mantendo os caminhos. O pacote contém apenas arquivos novos ou diferentes em relação ao Letria-main_15.zip enviado. Faça uma cópia de segurança antes de atualizar. Não apague seu projeto ou seus dados do navegador.

## O que muda
- Busca universal em `/busca`, disponível na navegação e no celular: capítulos, fichas, universo, cronologia, cenas, Biblioteca, memória da Lia, conversas e textos salvos das Ferramentas.
- Resultados indicam área, tipo e origem, com filtros; a busca ignora acentos e exige todas as palavras pesquisadas.
- Abrir um resultado seleciona a obra/capítulo no Estúdio, o projeto da Lia ou o material na Biblioteca. Textos salvos direcionam à área Ferramentas.
- A Biblioteca aguarda a leitura dos dados locais, evitando carregar um acervo vazio antes do IndexedDB.
- Referências antigas são incorporadas ao acervo sem sobrescrever itens existentes; a cópia original de referências é preservada.
- Cópias antigas de dados só são removidas do localStorage após todas as gravações da migração no IndexedDB terem sucesso.
- Corrigidos o import duplicado da Biblioteca, a chave IndexedDB do Estúdio e erros de tipos herdados. As verificações estritas foram mantidas.

## Validação
49 testes automatizados passaram. Fluxos no navegador verificados em computador e celular: escrever capítulo, cadastrar material, buscar, abrir resultado, recarregar, buscar sem acento e resultado vazio. Sem erros de execução nesses fluxos. A verificação automática do projeto indicou sucesso.

## Limites desta etapa
A busca consulta dados disponíveis no aparelho, não uma pesquisa remota na nuvem. A integração já existente de contas e IA foi preservada; não foi ativada nem validada com um provedor real nesta entrega. Sincronização depende da configuração do serviço e da conta. Os documentos de visão e planos são direção para próximas versões, não funcionalidades já concluídas.

O pacote não contém configuração, dependência ou telemetria que conecte ao ambiente de desenvolvimento. A configuração independente existente no projeto original permanece intacta; não precisa ser substituída por configurações da prévia.
