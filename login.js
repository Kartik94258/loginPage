(() => {
  "use strict";

  // These published sample values only open the local journal preview.
  const demo = {email: "hello@afterglow.example", password: "GoldenHour26!"};
  const rememberKey = "afterglow.rememberedDemoEmail";
  const form = document.querySelector("#login-form");
  const email = document.querySelector("#email");
  const password = document.querySelector("#password");
  const remember = document.querySelector("#remember");
  const status = document.querySelector("#form-status");
  const reveal = document.querySelector("#show-password");
  const help = document.querySelector("#help-dialog");
  const signIn = document.querySelector("#sign-in");
  const journal = document.querySelector("#journal");
  const panel = document.querySelector(".auth-panel");

  function rememberEmail(save) {
    try {
      if (save) localStorage.setItem(rememberKey, demo.email);
      else localStorage.removeItem(rememberKey);
    } catch { /* Preview still works where storage is unavailable. */ }
  }
  try {
    if (localStorage.getItem(rememberKey) === demo.email) {
      email.value = demo.email;
      remember.checked = true;
    }
  } catch { /* Storage is optional. */ }
  remember.addEventListener("change", () => { if (!remember.checked) rememberEmail(false); });

  function setError(input, message) {
    input.setAttribute("aria-invalid", String(Boolean(message)));
    document.querySelector("#" + input.id + "-error").textContent = message;
  }
  function setStatus(message, kind = "error") {
    status.dataset.kind = kind;
    status.textContent = message;
  }
  for (const input of [email, password]) {
    input.addEventListener("input", () => { setError(input, ""); setStatus(""); });
  }
  function setVisibility(visible) {
    password.type = visible ? "text" : "password";
    reveal.setAttribute("aria-label", visible ? "Hide password" : "Show password");
    reveal.title = reveal.getAttribute("aria-label");
    reveal.querySelector("use").setAttribute("href", visible ? "#eye-off" : "#eye");
  }
  reveal.addEventListener("click", () => setVisibility(password.type === "password"));

  function fillDemo() {
    if (help.open) help.close();
    email.value = demo.email;
    password.value = demo.password;
    setError(email, "");
    setError(password, "");
    setVisibility(false);
    setStatus("Demo details filled. Select Sign in to open the journal.", "hint");
    document.querySelector("#submit-login").focus();
  }
  document.querySelector("#fill-demo").addEventListener("click", fillDemo);
  document.querySelector("#help-fill").addEventListener("click", fillDemo);
  document.querySelector("#demo-email").textContent = demo.email;
  document.querySelector("#demo-password").textContent = demo.password;
  for (const id of ["#login-help", "#about"]) {
    document.querySelector(id).addEventListener("click", () => {
      document.querySelector("#help-fill").hidden = !journal.hidden;
      help.showModal();
    });
  }
  document.querySelectorAll("[data-close]").forEach(button =>
    button.addEventListener("click", () => button.closest("dialog").close()));
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    setStatus("");
    const address = email.value.trim();
    const emailError = !address ? "Enter your email address." :
      email.validity.typeMismatch ? "Enter a valid email address." : "";
    const passwordError = password.value ? "" : "Enter your password.";
    setError(email, emailError);
    setError(password, passwordError);
    if (emailError || passwordError) {
      (emailError ? email : password).focus();
      return;
    }
    if (address.toLowerCase() !== demo.email || password.value !== demo.password) {
      setStatus("Choose Use demo details to sign in with the sample account.");
      return;
    }

    rememberEmail(remember.checked);
    password.value = "";
    setVisibility(false);
    signIn.hidden = true;
    journal.hidden = false;
    panel.setAttribute("aria-labelledby", "journal-title");
    document.title = "Your journal · Afterglow";
    document.querySelector("#journal-title").focus();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && document.documentElement.dataset.motion !== "off") {
      journal.animate([{opacity: .3, transform: "translateY(8px)"}, {opacity: 1, transform: "translateY(0)"}],
        {duration: 380, easing: "ease-out"});
      journal.querySelectorAll(".journal-tile").forEach((tile, index) => {
        tile.animate([
          {opacity: 0, transform: "translateY(12px) scale(.96)"},
          {opacity: 1, transform: "translateY(0) scale(1)"}
        ], {duration: 430, delay: index * 65, fill: "backwards", easing: "cubic-bezier(.2,.8,.22,1)"});
      });
    }
  });
  document.querySelector("#sign-out").addEventListener("click", () => {
    journal.hidden = true;
    signIn.hidden = false;
    panel.setAttribute("aria-labelledby", "login-title");
    document.title = "Sign in · Afterglow";
    if (!remember.checked) email.value = "";
    setStatus("Signed out of the demo account.", "hint");
    email.focus();
  });
})();
