// Render fenced ```mermaid blocks on ReadTheDocs MkDocs pages without extra Python dependencies.
(function () {
  const blocks = document.querySelectorAll("pre > code.language-mermaid, pre > code.mermaid");
  if (!blocks.length) return;

  blocks.forEach((code) => {
    const pre = code.parentElement;
    const div = document.createElement("div");
    div.className = "mermaid";
    div.textContent = code.textContent;
    pre.replaceWith(div);
  });

  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js";
  script.onload = () => {
    window.mermaid.initialize({ startOnLoad: true, securityLevel: "strict" });
  };
  document.head.appendChild(script);
})();
