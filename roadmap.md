# Letria roadmap
- [x] Página inicial, Lia (assistente com 6 modos), 15 ferramentas universais, modo claro/escuro
- [x] Conversas, projetos e textos salvos no navegador
- [x] Memória de projeto (sinopse, universo, personagens e continuidade)
- [x] Respostas formatadas em Markdown e ações de copiar, parar e gerar novamente
- [x] Contador de 200.000 caracteres e mensagens específicas para erros de IA
- [x] Limite diário por visitante ajustável para testes
- [x] Lista de conversas com busca, favoritos, renomear, apagar e exportar TXT
- [x] Backup JSON com importação que mescla dados
- [x] Ditado e leitura em voz alta pelo navegador
- [x] Importação local de TXT, DOCX e PDF com texto selecionável
- [x] Histórico de versões, meta diária de palavras e controle de criatividade
- [x] Conta (e-mail e senha) com sincronização das histórias na nuvem (Supabase)
- [x] Login com Google, recuperação de senha por e-mail e opção de exigir login para usar a Lia
- [x] Campo "Estilo e voz", botão "Atualizar com a conversa" na memória e prompt da Lia reforçado
- [x] Chat mais limpo no celular: modo, modelos, memória, meta e versões numa janela de opções; bolha Ajuda escondida no chat
- [ ] Tela para ver e restaurar versões antigas da nuvem (os dados já são guardados em letria_data_history)
- [ ] Limite de gerações simultâneas compartilhado entre instâncias (hoje é por instância)
- [ ] Verificação real de idade (a escolha continua sendo uma declaração; perfis autenticados já têm modo imutável após a migração, visitantes sem conta usam armazenamento local)
- [ ] Registrar tokens e custo estimado por usuário, não só caracteres
- [ ] Testes de integração API + Supabase + provedor de IA
- [ ] Dividir assistente.tsx em componentes de chat/memória e hooks
- [ ] Armazenamento local em IndexedDB para projetos grandes
- [ ] Banco de personagens com fichas separadas (hoje a Lia já prioriza as fichas citadas no pedido)
- [x] Estúdio inicial local (editor de capítulos, fichas de personagens, universo, cronologia e revisão com a Lia)
- [ ] Estúdio sincronizado com conta, mapa de relações, cartões/quadros, histórico de versões e exportação
- [x] Contas e sincronização de projetos entre dispositivos (com mesclagem e histórico de versões na nuvem)
- [x] Rodada técnica: limite diário no Supabase, IP confiável, modos juvenil/adulto enviados à API, triagem de segurança no servidor, limites de custo, erros diferenciados, memória em camadas, contexto único e testes
- [ ] Exportação DOCX/PDF
- [ ] Planos gratuito e premium (limites e preços a definir)

Nota: o limite diário fica no Supabase quando SUPABASE_SERVICE_ROLE_KEY está definida; sem ela, volta a ser por instância. O limite de respostas simultâneas é sempre por instância.

- [x] Filtro de menores com menos falso positivo; triagem só da mensagem atual; pedido bloqueado some do histórico do chat
- [x] Tokens de saída padrão 16k (chat) / 32k (ferramentas); IP padrão x-real-ip; histórico na nuvem limitado a 5 cópias

- [x] Separação entre idade do usuário (modo juvenil/adulto) e idade mínima de personagens (15+); conteúdo sexual com personagens menores de 18 anos permanece bloqueado nas instruções da Lia.
