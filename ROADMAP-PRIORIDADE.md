# Roadmap priorizado — Letria (realista)

Foco: continuidade da história, estabilidade e valor pro autor.  
Itens da “wishlist genérica de assistente” ficam no fim ou fora do escopo curto.

## Agora (feito nesta rodada)

- [x] Mais contexto direto: 120 mensagens / 320k chars de histórico / 240k de memória
- [x] Contador de mensagens ainda fora da memória na UI
- [x] Aviso automático quando a memória atrasa (≥ 12 mensagens pendentes)
- [x] Aviso quando o histórico antigo cai do contexto e o resumo está vazio
- [x] **Memória semi-automática** — toggle “Automática”; ao passar do limiar (ou resumo vazio com histórico cortado), a Lia atualiza sozinha; desfazer continua disponível

## Curto prazo (próximas entregas úteis)

1. **IndexedDB para projetos grandes**  
   Tirar o peso do `localStorage` antes de estourar no navegador.

3. **Estúdio na nuvem**  
   Capítulos, fichas e cronologia sincronizados com a conta (hoje só local).

4. **Exportação DOCX**  
   Capítulo ou projeto inteiro, com estilos básicos.

5. **Banco de personagens**  
   Fichas separadas + menção prioritária no prompt (já existe seleção por nome; falta UI própria).

6. **Tela de versões da nuvem**  
   Os 5 snapshots já existem; falta restaurar pela interface.

## Médio prazo (vale a pena)

- Versionamento/diff de texto gerado (comparar duas respostas ou dois capítulos)
- Tom/personalidade ajustável por projeto (sliders leves: formalidade, verbosidade, calor)
- Limite diário e concurrent compartilhados de verdade entre instâncias
- Contagem de tokens/custo estimado por usuário

## Depois / só se virar produto maior

- Plugins externos (Notion, Obsidian, GitHub…)
- Canvas multimodal (diagramas, wireframes…)
- Sandbox de código no chat
- Modelo local offline-first
- Agentes especializados em paralelo
- Auditoria de viés automática

Esses últimos são caros de manter e pouco alinhados ao núcleo de **escrita literária contínua**.
