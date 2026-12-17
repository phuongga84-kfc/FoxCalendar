export const toggleChoice = (choices: number[], i: number, checked: boolean) =>
  checked ? [...choices, i] : choices.filter((x) => x !== i);
