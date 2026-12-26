(() => {
  "use strict";
  const API = String(window.REPLIXOR_API_BASE || "").replace(/\/$/,"");
  const $ = (id) => document.getElementById(id);
  let csrfToken = "";
  const authScreen = $("auth-screen");

  function setFeedback(id,message,isError=true) {
    const el = $(id);
    el.textContent = message || "";
    el.classList.toggle("error",Boolean(message && isError));
  }
  function showAuth(mode) {
    document.body.classList.remove("authenticated");
    $("login-form").classList.toggle("hidden",mode !== "login");
    $("register-form").classList.toggle("hidden",mode !== "register");
    document.querySelectorAll("[data-auth-tab]").forEach((tab) => tab.classList.toggle("active",tab.dataset.authTab === mode));
    setFeedback("login-feedback","");
    setFeedback("register-feedback","");
  }
  function enterWorkspace(user) {
    document.body.classList.add("authenticated");
    $("account-name").textContent = user.name + " · " + user.role;
    const companyName = document.querySelector(".workspace-switch b");
    if (companyName) companyName.textContent = user.company.name;
    const avatar = document.querySelector(".workspace-avatar");
    if (avatar) avatar.textContent = (user.company.name || "R").slice(0,1).toUpperCase();
    const brandAvatar = document.querySelector(".brand-mark");
    if (brandAvatar) brandAvatar.textContent = "R";
  }
  async function request(path,options={}) {
    const response = await fetch(API + path,{
      ...options,
      credentials:"include",
      headers:{
        ...(options.body ? {"Content-Type":"application/json"} : {}),
        ...(options.csrf ? {"X-CSRF-Token":csrfToken} : {}),
        ...options.headers
      }
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
  }
  async function refreshCsrf() {
    const data = await request("/api/auth/csrf");
    csrfToken = data.csrfToken;
  }
  function formData(form) {
    return Object.fromEntries(new FormData(form).entries());
  }
  async function boot() {
    showAuth("login");
    try {
      await refreshCsrf();
      const data = await request("/api/auth/me");
      csrfToken = data.csrfToken || csrfToken;
      enterWorkspace(data.user);
    } catch (error) {
      if (error instanceof TypeError || /fetch/i.test(error.message)) {
        setFeedback("login-feedback","Authentication server is not connected. Start the REPLIXOR API and configure its URL.",true);
      } else if (!/Authentication required|401/i.test(error.message)) {
        setFeedback("login-feedback",error.message,true);
      }
    }
  }

  document.querySelectorAll("[data-auth-tab]").forEach((tab) => tab.addEventListener("click",() => showAuth(tab.dataset.authTab)));
  $("login-form").addEventListener("submit",async(event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = formData(form);
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    setFeedback("login-feedback","Signing in…",false);
    try {
      if (!csrfToken) await refreshCsrf();
      const data = await request("/api/auth/login",{method:"POST",csrf:true,body:JSON.stringify(payload)});
      csrfToken = data.csrfToken;
      enterWorkspace(data.user);
    } catch(error) { setFeedback("login-feedback",error.message,true); }
    finally { submit.disabled = false; }
  });
  $("register-form").addEventListener("submit",async(event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const raw = formData(form);
    const operatingSystems = [...form.querySelectorAll('input[name="operatingSystems"]:checked')].map((el) => el.value);
    const technologyStack = (raw.technologyStack || "").split(",").map((x) => x.trim()).filter(Boolean);
    if (!operatingSystems.length) {
      setFeedback("register-feedback","Select at least one operating system.",true);
      return;
    }
    const payload = {
      name:raw.name,email:raw.email,password:raw.password,companyName:raw.companyName,
      technologyStack,operatingSystems
    };
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    setFeedback("register-feedback","Creating secure company workspace…",false);
    try {
      if (!csrfToken) await refreshCsrf();
      const data = await request("/api/auth/register",{method:"POST",csrf:true,body:JSON.stringify(payload)});
      csrfToken = data.csrfToken;
      enterWorkspace(data.user);
    } catch(error) { setFeedback("register-feedback",error.message,true); }
    finally { submit.disabled = false; }
  });
  $("logout-button").addEventListener("click",async() => {
    try {
      await request("/api/auth/logout",{method:"POST",csrf:true});
      csrfToken = "";
      await refreshCsrf();
      showAuth("login");
    } catch(error) { alert(error.message); }
  });
  boot();
})();
