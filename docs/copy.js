for (const code of document.querySelectorAll("pre > code")) {
  if (!navigator.clipboard) break;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-neutral";
  button.textContent = "Copy";
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select text to copy";
    }
  });
  code.parentElement.before(button);
}
