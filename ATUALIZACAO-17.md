# Letria — atualização 17

## Como instalar
Este pacote é incremental sobre a atualização 16. Aplique primeiro a versão 16 sobre seu `Letria-main_15`, depois extraia este ZIP na raiz do mesmo projeto, mantendo os caminhos. Faça uma cópia de segurança do projeto e exporte o backup dos dados antes de atualizar. Não apague seu projeto ou o armazenamento do navegador.

O ZIP contém apenas arquivos novos ou efetivamente modificados nesta etapa. Não inclui dependências, arquivos gerados, configurações exclusivas do ambiente de prévia ou integração com a plataforma de desenvolvimento. Não exige dependências novas.

## Incluído
- Ferramentas adaptadas à largura real do celular: seleção compacta, busca e categorias sem expandir a página lateralmente.
- Navegação adequada a celulares e tablets, incluindo telas intermediárias; menu com acesso a todas as áreas.
- Resultados longos com quebra de linha e comandos separados do texto.
- Envio explícito de cópias das ferramentas ao Estúdio como capítulo novo ou cena em rascunho, ou à Biblioteca como ideia com origem identificada. Nenhum manuscrito existente é substituído.
- Comparação do resultado com o texto original ou versões anteriores.
- Ateliê inicial: experimentos livres e modelos de personagem, cena e universo; versões locais e envio controlado às obras/Biblioteca.
- Letria Write inicial: documentos em branco, e-mails, relatórios, artigos, propostas e roteiros; versões locais, TXT/DOCX e envio às ferramentas para revisão.
- Busca universal inclui experimentos e documentos, abrindo a versão correspondente.
- Preparação editorial: folha de rosto, autoria para impressão, sumário, leitura integral, fonte/tamanho e pendências de capítulos vazios ou sem título.
- Impressão do manuscrito em A5; o usuário pode escolher salvar como PDF na janela de impressão. Fichas, segredos de personagens, notas de trabalho e navegação não entram nesse arquivo.
- Reordenação de capítulos por botões, preservando IDs e vínculos de cenas.
- Obras recentes na página inicial e atalhos ao Ateliê, Write e Biblioteca.

## Validação
- 56 testes automatizados passaram, incluindo preservação de manuscritos, vínculos/origens, reordenação e pendências editoriais.
- Nove páginas verificadas em larguras de 360, 508, 768, 1024 e 1280 pixels, sem rolagem horizontal da página.
- Fluxos exercitados com textos reais de teste: Ateliê → cena; Write → Biblioteca; Ferramentas → capítulo; reabertura de versões; reordenação persistida; busca → documento correto; exportação DOCX.
- PDF de quatro páginas conferido visualmente, com folha de rosto, sumário e capítulos na ordem atual.
- Comparação e histórico de geração testados com resposta simulada da API, não com um provedor de IA real.
- Verificação automática do ambiente de prévia sem erros de compilação. Não foi executada publicação.

## Limites e próximas etapas
Ateliê e Write são versões iniciais funcionais, não a conclusão de toda a visão do produto. Ainda faltam editor rico, quadros/moodboards, imagens e criador de capas, personalização completa, colaboração, revisão avançada com fontes, histórico restaurável da nuvem e cobrança validada.

Os dados novos reutilizam o armazenamento local e o backup geral. Conta, IA real e sincronização dependem dos serviços configurados no projeto do proprietário e não foram ativados ou validados nesta etapa. Entrar em uma conta, por si só, não comprova que os dados foram sincronizados.

Autoria, fonte e tamanho da preparação editorial valem para a visualização/impressão atual; não são metadados permanentes da obra. Paginação/cabeçalhos adicionais dependem das opções de impressão do navegador. Ateliê e Write guardam versões sob comando do autor; não são editores com salvamento automático contínuo.