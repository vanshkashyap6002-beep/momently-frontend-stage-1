(() => {
  const {apiFetch, formatCurrency} = window.Momently;
  const panel = document.getElementById("checkout-offers");
  const form = panel.querySelector("form");
  const field = form.elements.code;
  const next = document.querySelector("#pay-btn, #proceed-payment");
  let orderId, current, busy = false;
  const money = paise => formatCurrency(paise / 100);
  async function refresh(id, code) {
    if (busy) return;
    orderId = id;
    busy = true;
    next.disabled = true;
    form.querySelector("button").disabled = true;
    panel.querySelector("[role=status]").textContent = "Checking offers…";
    try {
      const {quote} = await apiFetch("/api/payment/quote", {method:"POST",body:{orderId,code}});
      current = quote;
      form.hidden = quote.locked;
      panel.querySelector("[data-discount]").textContent = quote.code
        ? quote.code + (quote.automatic ? " applied automatically" : " applied") + " · You save " + money(quote.original - quote.payable)
        : "No discount applied";
      panel.querySelector("[data-original]").textContent = money(quote.original);
      panel.querySelector("[data-total]").textContent = money(quote.payable);
      panel.querySelector("[role=status]").textContent = quote.message || "";
      next.textContent = (next.id === "pay-btn" ? "Pay " : "Continue to payment · ") + money(quote.payable);
      next.disabled = false;
    } catch (err) {
      panel.querySelector("[role=status]").textContent = err.message + " Refresh offers to try again.";
    } finally {
      busy = false;
      form.querySelector("button").disabled = false;
    }
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const code = field.value.trim();
    if (!/^[a-z0-9][a-z0-9_-]{2,31}$/i.test(code)) {
      panel.querySelector("[role=status]").textContent = "Enter a coupon code with 3 to 32 letters, digits, hyphens or underscores.";
      return;
    }
    if (orderId) refresh(orderId, code);
  });
  panel.querySelector("[data-refresh]").onclick = () => orderId && refresh(orderId);
  window.checkoutOffers = {refresh, get payable() {return current?.payable;}};
})();
