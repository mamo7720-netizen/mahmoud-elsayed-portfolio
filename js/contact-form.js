(function () {
  const form = document.getElementById("contactForm");
  const status = document.getElementById("contactFormStatus");
  if (!form || !status) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const client = window.getPortfolioSupabase?.();
    if (!client) { status.textContent = "The form is loading. Please try again."; return; }
    status.textContent = "Sending…";
    const values = Object.fromEntries(new FormData(form).entries());
    const { error } = await client.from("contact_messages").insert(values);
    if (error) { status.textContent = "Something went wrong. Please email me directly."; return; }
    form.reset();
    status.textContent = "Thanks — your project inquiry has been received.";
  });
})();
