(() => {
  "use strict";

  const state = { projects: [], investigations: [], selectedFile: null, crashFile: null, activeInvestigation: null };
  const $ = (id) => document.getElementById(id);
  const dialog = $("notice-dialog");
  const agentDefinitions = [
    { role: "TESTER", slot: 1, title: "Tester AI 1", task: "Crash reproduction" },
    { role: "TESTER", slot: 2, title: "Tester AI 2", task: "Independent reproduction" },
    { role: "ANALYZER", slot: 1, title: "Analyzer AI 1", task: "Crash classification" },
    { role: "ANALYZER", slot: 2, title: "Analyzer AI 2", task: "Independent analysis" },
    { role: "EVIDENCE_VERIFIER", slot: 1, title: "Evidence Verifier", task: "Claim & evidence review" }
  ];

  function notice(title, message) {
    $("dialog-title").textContent = title;
    $("dialog-message").textContent = message;
    if (dialog && !dialog.open) dialog.showModal();
  }

  function navigate(name) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active-view"));
    document.querySelectorAll(".nav-link").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
    const target = $("view-" + name);
    if (target) target.classList.add("active-view");
    const labels = { overview:"Overview", projects:"Projects", investigations:"New investigation", workspace:"Investigation workspace", team:"Team & roles", reports:"Reports" };
    $("breadcrumb-current").textContent = labels[name] || "Workspace";
    $("sidebar").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bytes(n) {
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    if (n < 1073741824) return (n / 1048576).toFixed(2) + " MB";
    return (n / 1073741824).toFixed(2) + " GB";
  }

  function refreshProjectSelect() {
    const select = $("project-select");
    const chosen = select.value;
    select.replaceChildren(new Option("Select project", ""));
    state.projects.forEach((p) => select.add(new Option(p.name, p.id)));
    if (state.projects.some((p) => p.id === chosen)) select.value = chosen;
  }

  function renderProjects() {
    $("metric-projects").textContent = String(state.projects.length);
    const list = $("project-list");
    list.innerHTML = "";
    if (!state.projects.length) {
      list.className = "empty-large";
      const icon = document.createElement("div"); icon.className = "empty-icon"; icon.textContent = "▣";
      const h = document.createElement("h3"); h.textContent = "No projects created";
      const p = document.createElement("p"); p.textContent = "Create a project before starting a formal investigation.";
      const b = document.createElement("button"); b.className = "primary-button"; b.textContent = "＋ Create first project"; b.addEventListener("click", createProject);
      list.append(icon,h,p,b);
    } else {
      list.className = "recent-list";
      state.projects.forEach((project) => {
        const row = document.createElement("div"); row.className = "project-item";
        const icon = document.createElement("span"); icon.className = "file-symbol"; icon.textContent = "▣";
        const details = document.createElement("div");
        const name = document.createElement("b"); name.textContent = project.name;
        const meta = document.createElement("small"); meta.textContent = project.description || "No description";
        details.append(name,meta); row.append(icon,details); list.append(row);
      });
    }
    refreshProjectSelect();
  }

  function createProject() {
    const name = window.prompt("Project name");
    if (!name || !name.trim()) return;
    const description = window.prompt("Project description (optional)") || "";
    state.projects.push({ id: "local-project-" + Date.now(), name: name.trim(), description: description.trim() });
    renderProjects();
    notice("Project created in preview", "This project is stored only in this browser session. Backend persistence and company access control are not connected yet.");
  }

  function renderSelectedFile() {
    const box = $("selected-file");
    if (!state.selectedFile) {
      box.classList.add("hidden");
      $("binary-file").value = "";
      return;
    }
    box.classList.remove("hidden");
    $("file-name").textContent = state.selectedFile.name;
    $("file-meta").textContent = bytes(state.selectedFile.size) + " · " + (state.selectedFile.type || "Unknown media type") + " · Local selection only";
  }

  function chooseTarget(file) {
    if (!file) return;
    state.selectedFile = file;
    renderSelectedFile();
  }

  function chooseCrash(file) {
    state.crashFile = file || null;
    $("crash-file-label").textContent = file ? file.name + " · " + bytes(file.size) : "Attach crash input / core dump / log (optional)";
  }

  function startNewInvestigation() {
    navigate("investigations");
    if (!state.projects.length) {
      notice("Create a project first", "REPLIXOR organises investigations inside projects. Create a project, then return here to select one target binary.");
      navigate("projects");
      return;
    }
    refreshProjectSelect();
  }

  function createInvestigation() {
    if (!state.projects.length) {
      notice("Project required", "Create a project before creating an investigation.");
      navigate("projects");
      return;
    }
    if (!state.selectedFile) {
      notice("Target executable required", "Select exactly one target binary. The preview records its filename and size only; it does not upload or execute it.");
      return;
    }
    const project = state.projects.find((p) => p.id === $("project-select").value);
    if (!project) {
      notice("Select a project", "Choose the project that owns this investigation.");
      $("project-select").focus();
      return;
    }
    const file = state.selectedFile;
    const item = {
      id: "local-investigation-" + Date.now(),
      title: $("investigation-name").value.trim() || file.name + " investigation",
      file,
      crashFile: state.crashFile,
      project,
      notes: $("investigation-notes").value.trim(),
      environment: {
        os: $("os-select").value,
        architecture: $("arch-select").value,
        profile: $("env-profile").value,
        runtimeNotes: $("runtime-notes").value.trim()
      },
      createdAt: new Date().toISOString(),
      status: "DRAFT · NOT RUN"
    };
    state.investigations.push(item);
    state.activeInvestigation = item;
    state.selectedFile = null;
    state.crashFile = null;
    renderSelectedFile();
    chooseCrash(null);
    $("investigation-name").value = "";
    $("investigation-notes").value = "";
    $("runtime-notes").value = "";
    renderInvestigationLists();
    openWorkspace(item.id);
  }

  function renderInvestigationLists() {
    $("metric-investigations").textContent = String(state.investigations.length);
    $("metric-agents").textContent = String(state.investigations.length * 5);
    $("recent-empty").classList.toggle("hidden", state.investigations.length > 0);
    const list = $("recent-list");
    list.replaceChildren();
    state.investigations.slice().reverse().forEach((item) => {
      const button = document.createElement("button"); button.type = "button"; button.className = "investigation-item";
      const icon = document.createElement("span"); icon.className = "file-symbol"; icon.textContent = "▣";
      const details = document.createElement("div");
      const title = document.createElement("b"); title.textContent = item.title;
      const meta = document.createElement("small"); meta.textContent = item.project.name + " · " + item.file.name;
      details.append(title,meta); button.append(icon,details);
      button.addEventListener("click", () => openWorkspace(item.id));
      list.append(button);
    });
  }

  function renderAgentBoard() {
    const board = $("agent-board");
    board.replaceChildren();
    agentDefinitions.forEach((agent) => {
      const card = document.createElement("article"); card.className = "agent-card";
      const top = document.createElement("div"); top.className = "agent-card-top";
      const title = document.createElement("b"); title.textContent = agent.title;
      const slot = document.createElement("span"); slot.className = "agent-slot"; slot.textContent = agent.role;
      const task = document.createElement("small"); task.textContent = agent.task;
      const status = document.createElement("span"); status.className = "agent-status"; status.textContent = "○ NOT STARTED";
      top.append(title,slot); card.append(top,task,status); board.append(card);
    });
  }

  function openWorkspace(id) {
    const item = state.investigations.find((x) => x.id === id);
    if (!item) return;
    state.activeInvestigation = item;
    $("workspace-title").textContent = item.title;
    $("workspace-subtitle").textContent = item.project.name + " · Created " + new Date(item.createdAt).toLocaleString();
    $("workspace-file").textContent = item.file.name;
    $("workspace-file-meta").textContent = bytes(item.file.size) + " · " + (item.file.type || "Unknown type") + (item.crashFile ? " · Crash input: " + item.crashFile.name : " · No crash input attached");
    $("workspace-state").textContent = item.status;
    const manifest = $("workspace-manifest");
    manifest.replaceChildren();
    [
      "OS: " + item.environment.os,
      "Architecture: " + item.environment.architecture,
      "Profile: " + item.environment.profile,
      item.environment.runtimeNotes ? "Runtime: " + item.environment.runtimeNotes : "Runtime details: unspecified"
    ].forEach((value) => {
      const chip = document.createElement("span"); chip.className = "manifest-chip"; chip.textContent = value; manifest.append(chip);
    });
    renderAgentBoard();
    navigate("workspace");
    activateTab("overview");
  }

  function activateTab(name) {
    document.querySelectorAll(".analysis-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === name));
    document.querySelectorAll(".analysis-view").forEach((view) => view.classList.toggle("active-analysis", view.id === "analysis-" + name));
  }

  document.querySelectorAll(".nav-link").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.view)));
  document.querySelectorAll("[data-view-link]").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.viewLink)));
  document.querySelectorAll("[data-action='new-investigation']").forEach((b) => b.addEventListener("click", startNewInvestigation));
  document.querySelectorAll(".analysis-tab").forEach((b) => b.addEventListener("click", () => activateTab(b.dataset.tab)));
  $("mobile-menu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("profile-button").addEventListener("click", () => notice("Account settings", "Authentication, company profile and account preferences will be connected through Amplify Auth and backend services."));
  $("invite-button").addEventListener("click", () => notice("Invitations are not connected", "The role model is shown, but invitations and server-enforced permissions are not active in this preview."));
  $("new-project").addEventListener("click", createProject);
  $("binary-file").addEventListener("change", (e) => chooseTarget(e.target.files && e.target.files[0]));
  $("crash-file").addEventListener("change", (e) => chooseCrash(e.target.files && e.target.files[0]));
  $("remove-file").addEventListener("click", () => { state.selectedFile = null; renderSelectedFile(); });
  $("create-investigation").addEventListener("click", createInvestigation);
  $("close-dialog").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  renderProjects();
  renderInvestigationLists();
  renderAgentBoard();
})();