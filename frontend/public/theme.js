const scheme = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  const pref = localStorage.getItem("theme") || "system";
  document.documentElement.classList.toggle(
    "dark",
    pref === "dark" || (pref === "system" && scheme.matches),
  );
}
applyTheme();
scheme.addEventListener("change", applyTheme);
window.addEventListener("storage", applyTheme);
