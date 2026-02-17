console.log("content.js injetado com sucesso!");
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SEARCH_PRODUCT") {
    const query = message.query;
    console.log("Recebi termo:", query);

    preencherCampoEBuscar(query);
  }
});

function preencherCampoEBuscar(query) {
  // 1) tenta encontrar input comum
  const input =
    document.querySelector("input[type='search']") ||
    document.querySelector("input[name='q']") ||
    document.querySelector("input[type='text']");

  if (!input) {
    console.log("Nenhum campo de busca encontrado");
    return;
  }

  // 2) seta valor
  input.value = query;

  // 3) dispara eventos para SPAs perceberem
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));

  // 4) tenta enviar formulário
  const form = input.closest("form");
  if (form) {
    form.submit();
    return;
  }

  // 5) ou clica em um botão de busca
  const button =
    document.querySelector("button[type='submit']") ||
    document.querySelector("button[aria-label*='buscar' i]") ||
    document.querySelector("button[aria-label*='search' i]");

  if (button) button.click();
}