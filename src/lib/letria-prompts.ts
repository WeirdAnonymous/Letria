export const MODES = {
  assistente: { label: "Assistente", hint: "Ajuda geral e dúvidas sobre o Letria" },
  escritor: { label: "Escritor", hint: "Desenvolve histórias e textos completos" },
  editor: { label: "Editor", hint: "Corrige, revisa e aperfeiçoa" },
  criativo: { label: "Criativo", hint: "Ideias, alternativas e possibilidades" },
  roteirista: { label: "Roteirista", hint: "Cenas, diálogos e roteiros" },
  planejador: { label: "Planejador", hint: "Estruturas, capítulos e cronologias" },
} as const;
export type ModeId = keyof typeof MODES;

export const TOOLS = {
  escrever: { label: "Escrever por mim", hint: "Produz um texto a partir de uma descrição", prompt: "Escreva um texto completo a partir da descrição do usuário." },
  melhorar: { label: "Melhorar meu texto", hint: "Aprimora o conteúdo existente", prompt: "Melhore o texto mantendo a voz do autor. Devolva só o texto melhorado." },
  gramatica: { label: "Corrigir gramática", hint: "Ortografia e pontuação", prompt: "Corrija ortografia, gramática e pontuação sem mudar estilo ou conteúdo. Devolva só o texto corrigido." },
  estilo: { label: "Mudar o estilo", hint: "Adapta tom e linguagem", prompt: "Reescreva o texto no tom/estilo indicado nas instruções (ou mais elegante, se nada for dito)." },
  expandir: { label: "Expandir texto", hint: "Desenvolve com mais detalhes", prompt: "Expanda o texto com mais detalhes, preservando o sentido e a voz." },
  encurtar: { label: "Encurtar texto", hint: "Reduz preservando o sentido", prompt: "Encurte o texto preservando o sentido essencial." },
  resumir: { label: "Resumir", hint: "Extrai o principal", prompt: "Resuma o texto destacando as informações principais." },
  ideias: { label: "Gerar ideias", hint: "Temas e abordagens", prompt: "Sugira de 6 a 10 ideias, temas ou abordagens criativas e variadas, em lista." },
  titulos: { label: "Criar títulos", hint: "Títulos para o conteúdo", prompt: "Sugira 8 títulos variados e marcantes para o conteúdo, em lista." },
  palavras: { label: "Encontrar palavras", hint: "Sinônimos e alternativas", prompt: "Apresente sinônimos e alternativas para a(s) palavra(s) ou expressão, com nuances de uso." },
  reorganizar: { label: "Reorganizar", hint: "Melhora estrutura e ordem", prompt: "Reorganize o texto para uma estrutura e ordem mais claras, sem perder conteúdo." },
  traduzir: { label: "Traduzir", hint: "Considera contexto e intenção", prompt: "Traduza o texto para o idioma indicado nas instruções (inglês, se nada for dito), considerando contexto e intenção." },
  repeticoes: { label: "Detectar repetições", hint: "Identifica redundâncias", prompt: "Aponte repetições e redundâncias do texto e sugira alternativas para cada uma." },
  continuar: { label: "Continuar escrita", hint: "Segue a partir do texto", prompt: "Continue o texto a partir de onde parou, mantendo estilo, tom e coerência. Devolva só a continuação." },
  memoria: { label: "Atualizar memória do projeto", hint: "Uso interno do assistente", hidden: true, prompt: "Você receberá a memória atual de um projeto de escrita e a conversa recente. Atualize a memória incorporando apenas os fatos novos que a conversa estabeleceu (personagens, relações, acontecimentos, regras do mundo, estilo), mantendo tudo o que já existe e sem inventar nada. Escreva de forma objetiva, em tópicos curtos dentro de cada campo. Responda SOMENTE com um objeto JSON válido, sem Markdown nem comentários, com exatamente estas chaves de texto: style, synopsis, world, characters, continuity." },
  publico: { label: "Adaptar público", hint: "Ajusta ao leitor", prompt: "Adapte a linguagem do texto ao público indicado nas instruções." },
} as const;
export type ToolId = keyof typeof TOOLS;
