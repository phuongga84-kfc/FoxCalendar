export const download = (name: string, value: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([value]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
