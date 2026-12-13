export interface DiffPart {
  type: "same" | "removed" | "added";
  text: string;
}

/**
 * What a suggestion changes, word by word: a sentence with one word corrected reads as that
 * sentence with one word marked, not as the old and the new sentence one under the other.
 */
export function wordDiff(before: string, after: string): DiffPart[] {
  const a = before.split(/\s+/).filter(Boolean);
  const b = after.split(/\s+/).filter(Boolean);

  // Length of the longest common run of words from each pair of positions onwards.
  const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i][j] = a[i] === b[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  let removed: string[] = [];
  let added: string[] = [];
  const push = (type: DiffPart["type"], words: string[]) => {
    if (words.length === 0) return;
    const last = parts[parts.length - 1];
    if (last?.type === type) last.text += ` ${words.join(" ")}`;
    else parts.push({ type, text: words.join(" ") });
  };
  // What was taken out is shown before what takes its place.
  const flush = () => {
    push("removed", removed);
    push("added", added);
    removed = [];
    added = [];
  };

  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      flush();
      push("same", [a[i]]);
      i++;
      j++;
    } else if (j < b.length && (i === a.length || common[i][j + 1] >= common[i + 1][j])) {
      added.push(b[j++]);
    } else {
      removed.push(a[i++]);
    }
  }
  flush();
  return parts;
}
