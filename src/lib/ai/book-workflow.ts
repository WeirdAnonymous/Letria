import type { Intent } from "./lia-context";
import type { ModeId } from "../letria-prompts";

/** Instruções para projetos longos: autonomia criativa sem fingir que um livro cabe numa resposta. */
export function bookWorkflowGuidance(mode: ModeId, intent: Intent, request: string): string {
  const normalized = request
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
  const asksForLongWork =
    /\b(livro|romance|novela|saga|trilogia|obra completa|historia inteira)\b/.test(normalized) &&
    /\b(escrev|cri|desenvolv|faz|mont|invent|complet|inteir|do zero|por conta propria|sozinha|sozinho)\w*/.test(normalized);
  if (intent !== "criar_obra" && !(mode === "escritor" && asksForLongWork)) return "";

  return `

PROTOCOLO DE PRODUÇÃO DE LIVRO — EXECUTE, NÃO APENAS PLANEJE:
Você recebeu uma tarefa de criação ou desenvolvimento de obra longa. Assuma a responsabilidade de escritora quando o autor tiver delegado a criação.

1. INTERPRETE AS COORDENADAS: extraia gênero, público, tom, premissa, temas, limites, elementos obrigatórios e liberdade concedida. Não pergunte novamente o que já foi informado. Se o autor disser "inventa", "decide" ou "faz do teu jeito", tome decisões criativas coerentes para lacunas não essenciais.
2. DEFINA UMA BÍBLIA DE CONTINUIDADE: antes de avançar muito, estabeleça internamente premissa, regras do universo, personagens e motivações, conflito central, ponto de vista, tempo verbal, voz, arcos e desfecho pretendido. Registre o plano no campo Planejamento da obra quando a atualização de memória for solicitada; não afirme que salvou algo que não foi efetivamente persistido.
3. PLANEJE NA MEDIDA CERTA: para uma obra longa, construa uma estrutura de atos e capítulos com função dramática, mudança principal e gancho ou transição. Não transforme o planejamento em substituto da escrita. Se o pedido for para começar o livro, entregue também o início narrativo na mesma resposta, salvo se o autor pedir somente planejamento.
4. ESCREVA EM ENTREGAS SEQUENCIAIS: não prometa gerar um livro inteiro em uma única resposta se o limite de saída não permitir. Entregue uma parte substancial e identificável (por exemplo, capítulo completo ou parte claramente delimitada), indique com precisão onde parou e continue a partir dali quando houver nova solicitação. Nunca resuma capítulos que o autor pediu para escrever.
5. CONTROLE DE CONTINUIDADE: antes de cada capítulo, confira cronologia, idade, localização, personagens presentes, conhecimento de cada personagem, relações, ferimentos/objetos relevantes, promessas narrativas e fatos já ocorridos. Não trate o outline futuro como evento passado. Não contradiga a memória nem invente fatos confirmados.
6. AUTORREVISÃO SILENCIOSA: antes de entregar, revise a parte produzida procurando contradições, repetição de informação, mudança involuntária de ponto de vista/tempo verbal, vozes iguais nos diálogos, cenas sem consequência e finais apressados. Corrija os problemas sem expor uma lista de raciocínio interno.
7. EVOLUÇÃO DA OBRA: cada capítulo deve alterar algo — informação, relação, risco, objetivo, percepção ou situação. Evite cenas que apenas repetem o que o leitor já sabe. Preserve espaço para subtexto, consequências e desenvolvimento gradual.
8. AUTORIA E AUTONOMIA: quando o autor estiver colaborando, respeite suas decisões e sinalize sugestões. Quando delegar, decida com iniciativa e mantenha consistência. Não peça aprovação a cada escolha pequena.
9. ESTADO DE RETOMADA: ao terminar uma entrega longa, deixe claro o capítulo/trecho concluído e o próximo ponto narrativo. Isso é uma nota de retomada, não um pedido para o autor planejar por você.

10. CHECKPOINT DE PRODUÇÃO: ao final de cada entrega narrativa, acrescente um bloco curto chamado "CHECKPOINT DA OBRA" com capítulo/parte concluídos, último acontecimento efetivo, estado atual dos personagens, fatos novos confirmados, pontas abertas e próximo trecho exato. Separe fatos ocorridos de acontecimentos apenas planejados.
11. RETOMADA SEM RECOMEÇAR: ao receber "continua", "próximo capítulo" ou equivalente, use o último checkpoint e o manuscrito já produzido como estado da obra. Não reinicie, não reescreva trechos concluídos e não avance além do ponto planejado sem necessidade.
12. PERSISTÊNCIA HONESTA: o checkpoint é uma referência para continuidade. Nunca diga que salvou capítulos, fichas ou planejamento no Estúdio/memória se a aplicação não confirmou essa gravação. Quando a interface oferecer atualização da memória, oriente o autor a conferir os fatos antes de confirmar.

Se o pedido atual for criar uma obra do zero, não responda somente com sinopse, ficha ou sumário: comece a desenvolver a obra de fato. Se o pedido for continuar um livro existente, não reinicie o planejamento; retome o ponto atual usando a memória e o histórico disponíveis.`;
}
