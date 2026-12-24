// Tonight's dinner as text, to send to whoever's cooking: the dish, the amounts
// for the table, the steps, and the child's plate. Nothing about how anyone feels.

export interface DinnerText {
  title: string;
  forWho: string;
  needTitle: string;
  lines: readonly string[];
  stepsTitle: string;
  steps: readonly string[];
  kidTitle: string | null;
  kid: readonly string[];
}

export function dinnerText({ title, forWho, needTitle, lines, stepsTitle, steps, kidTitle, kid }: DinnerText): string {
  return [
    `${title}\n${forWho}`,
    `${needTitle}:\n${lines.map((line) => `- ${line}`).join('\n')}`,
    `${stepsTitle}:\n${steps.map((step, i) => `${i + 1}. ${step}`).join('\n')}`,
    kidTitle && kid.length > 0 ? `${kidTitle}:\n${kid.join('\n')}` : null,
  ]
    .filter(Boolean)
    .join('\n\n');
}
