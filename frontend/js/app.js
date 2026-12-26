(() => {
  "use strict";

  const state = { selectedFile: null, investigations: [], activeInvestigation: null };
  const $ = (id) => document.getElementById(id);
  const dialog = $("notice-dialog");

  function showNotice(title, message) {
    $("dialog-title").textContent = title;
    $("dialog-message").textContent = message;
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
  }

  function navigate(name) {
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active-view"));
    document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === name));
    const target = $("view-" + name);
    if (target) target.classList.add("active-view");
    const labels = { overview: "Overview", investigations: "Investigations", evidence: "Evidence library", team: "Team & roles", reports: "Reports", workspace: "Investigation" };
    $("breadcrumb-current").textContent = labels[name] || "Workspace";
    $("sidebar").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    return (bytes / (1024 * 1024 * 1024).toFixed(2)) + " GB";
  }

  function renderSelectedFile() {
    const box = $("selected-file");
    if (!state.selectedFile) {
      box.classList.add("hidden");
      $("binary-file").value = "";
      return;
    }
    const file = state.selectedFile;
    box.classList.remove("hidden");
    $("file-name").textContent = file.name;
    $("file-meta").textContent = formatBytes(file.size) + " · " + (file.type || "Unknown media type") + " · Selected locally";
  }

  function selectFile(file) {
    if (!file) return;
    state.selectedFile = file;
    renderSelectedFile();
  }

  function openNewInvestigation() {
    navigate("investigations");
    $("investigation-name").focus({ preventScroll: true });
  }

  function renderInvestigationLists() {
    $("metric-investigations").textContent = String(state.investigations.length);
    $("metric-binaries").textContent = String(state.investigations.length);
    const recent = $("recent-list");
    const list = $("investigation-list");
    $("recent-empty").classList.toggle("hidden", state.investigations.length > 0);
    recent.innerHTML = "";
    list.innerHTML = "";
    if (!state.investigations.length) {
      list.textContent = "No investigation has been created in this preview.";
      list.className = "empty-inline";
      return;
    }
    list.className = "recent-list";
    state.investigations.slice().reverse().forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "investigation-item";
      const icon = document.createElement("span");
      icon.className = "file-symbol";
      icon.textContent = "▣";
      const details = document.createElement("div");
      const title = document.createElement("b");
      title.textContent = item.title;
      const meta = document.createElement("small");
      meta.textContent = item.file.name + " · " + formatBytes(item.file.size);
      details.append(title, meta);
      const tag = document.createElement("em");
      tag.textContent = "LOCAL DRAFT";
      button.append(icon, details, tag);
      button.addEventListener("click", () => openWorkspace(item.id));
      recent.append(button);
      list.append(button.cloneNode(true));
      list.lastChild.addEventListener("click", () => openWorkspace(item.id));
    });
  }

  function createInvestigation() {
    if (!state.selectedFile) {
      showNotice("Select one software file", "Choose a single executable or binary file first. The current preview reads only its filename and size; it does not upload or analyse the file.");
      return;
    }
    const title = $("investigation-name").value.trim() || state.selectedFile.name + " investigation";
    const item = {
      id: "local-" + Date.now(),
      title,
      file: state.selectedFile,
      notes: $("investigation-notes").value.trim(),
      createdAt: new Date()
    };
    state.investigations.push(item);
    state.activeInvestigation = item;
    renderInvestigationLists();
    openWorkspace(item.id);
    $("investigation-name").value = "";
    $("investigation-notes").value = "";
    state.selectedFile = null;
    renderSelectedFile();
  }

  function openWorkspace(id) {
    const item = state.investigations.find((entry) => entry.id === id);
    if (!item) return;
    state.activeInvestigation = item;
    $("workspace-title").textContent = item.title;
    $("workspace-subtitle").textContent = "Focused analysis view · local draft only";
    $("workspace-file").textContent = item.file.name;
    $("workspace-file-meta").textContent = formatBytes(item.file.size) + " · " + (item.file.type || "Unknown media type");
    navigate("workspace");
    activateTab("dfd");
  }

  function activateTab(name) {
    document.querySelectorAll(".analysis-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === name));
    document.querySelectorAll(".analysis-view").forEach((view) => view.classList.toggle("active-analysis", view.id === "analysis-" + name));
  }

  document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", () => navigate(link.dataset.view)));
  document.querySelectorAll("[data-view-link]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.viewLink)));
  document.querySelectorAll("[data-action='new-investigation']").forEach((button) => button.addEventListener("click", openNewInvestigation));
  document.querySelectorAll(".analysis-tab").forEach((tab) => tab.addEventListener("click", () => activateTab(tab.dataset.tab)));
  $("mobile-menu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("profile-button").addEventListener("click", () => showNotice("Account settings", "Company authentication and profile settings will be enabled when the secure backend is connected."));
  $("invite-button").addEventListener("click", () => showNotice("Team invitations are not connected", "Invitations and role enforcement need authenticated backend services. No invitation has been sent."));
  $("binary-file").addEventListener("change", (event) => selectFile(event.target.files && event.target.files[0]));
  $("remove-file").addEventListener("click", () => { state.selectedFile = null; renderSelectedFile(); });
  $("create-investigation").addEventListener("click", createInvestigation);

  const drop = document.querySelector(".file-drop");
  ["dragenter", "dragover"].forEach((type) => drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.add("drag-over");
  }));
  ["dragleave", "drop"].forEach((type) => drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.remove("drag-over");
  }));
  drop.addEventListener("drop", (event) => {
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) selectFile(file);
  });

  $("close-dialog").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  renderInvestigationLists();
})();