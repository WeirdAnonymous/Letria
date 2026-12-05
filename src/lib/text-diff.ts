/** Diff simples por linhas (útil para comparar respostas ou capítulos). */

export type DiffLine = {
  type: "same" | "add" | "del";
  text: string;
};

/**
 * Compara dois textos linha a linha.
 * Não é Myers completo: usa LCS em matriz para textos de tamanho moderado.
 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.replace(/\r\n/g, "\n").split("\n");
  const b = after.replace(/\r\n/g, "\n").split("\n");
  // Proteção: textos enormes caem em resumo grosso.
  if (a.length * b.length > 400_000) {
    return coarseDiff(a, b);
  }
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] =
        a[i] === b[j] ? (dp[i + 1]![j + 1] ?? 0) + 1 : Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: "same", text: a[i]! });
      i++;
      j++;
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      out.push({ type: "del", text: a[i]! });
      i++;
    } else {
      out.push({ type: "add", text: b[j]! });
      j++;
    }
  }
  while (i < n) {
    out.push({ type: "del", text: a[i]! });
    i++;
  }
  while (j < m) {
    out.push({ type: "add", text: b[j]! });
    j++;
  }
  return out;
}

function coarseDiff(a: string[], b: string[]): DiffLine[] {
  const out: DiffLine[] = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    const left = a[i];
    const right = b[i];
    if (left === undefined && right !== undefined) out.push({ type: "add", text: right });
    else if (right === undefined && left !== undefined) out.push({ type: "del", text: left });
    else if (left === right) out.push({ type: "same", text: left! });
    else {
      if (left !== undefined) out.push({ type: "del", text: left });
      if (right !== undefined) out.push({ type: "add", text: right });
    }
  }
  return out;
}

export function diffStats(lines: DiffLine[]) {
  let added = 0;
  let removed = 0;
  for (const line of lines) {
    if (line.type === "add") added++;
    if (line.type === "del") removed++;
  }
  return { added, removed };
}
