(() => {
  "use strict";
  const dialog = document.getElementById("notice-dialog");
  const openButtons = [
    document.getElementById("start-investigation"),
    document.getElementById("empty-start")
  ];
  const closeButton = document.getElementById("close-dialog");

  for (const button of openButtons) {
    if (button) button.addEventListener("click", () => {
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    });
  }

  if (closeButton && dialog) {
    closeButton.addEventListener("click", () => dialog.close());
  }

  if (dialog) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
})();