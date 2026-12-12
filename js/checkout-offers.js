(() => {
  const {apiFetch, formatCurrency} = window.Momently;
  const panel = document.getElementById("checkout-offers");
  const form = panel.querySelector("form");
  const field = form.elements.code;
  const refreshButton = panel.querySelector("[data-refresh]");
  const status = panel.querySelector("[role=status]");
  const next = document.querySelector("#pay-btn, #proceed-payment");
  let orderId, current, busy = false;
  const money = paise => formatCurrency(paise / 100);
  function setBusy(value) {
    busy = value;
    field.disabled = value;
    form.querySelector("button").disabled = value;
    refreshButton.disabled = value;
  }

  function showLock(locked, message = "") {
    form.hidden = locked;
    refreshButton.hidden = locked;
    status.textContent = locked
      ? "Payment has already started for this order. Your total is fixed, and coupons can’t be changed. You can retry payment at the same price."
      : message;
  }

  async function refresh(id, code) {
    if (busy) return;
    orderId = id;
    setBusy(true);
    next.disabled = true;
    status.textContent = "Checking offers…";
    try {
      const {quote} = await apiFetch("/api/payment/quote", {method:"POST",body:{orderId,code}});
      current = quote;
      showLock(quote.locked, quote.message);
      panel.querySelector("[data-discount]").textContent = quote.code
        ? quote.code + (quote.automatic ? " applied automatically" : " applied") + " · You save " + money(quote.original - quote.payable)
        : "No discount applied";
      panel.querySelector("[data-original]").textContent = money(quote.original);
      panel.querySelector("[data-total]").textContent = money(quote.payable);
      next.textContent = (next.id === "pay-btn" ? "Pay " : "Continue to payment · ") + money(quote.payable);
      next.disabled = false;
    } catch (err) {
      refreshButton.hidden = false;
      status.textContent = err.message + " Refresh offers to try again.";
    } finally {
      setBusy(false);
    }
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (busy || form.hidden) return;
    const code = field.value.trim();
    if (!/^[a-z0-9][a-z0-9_-]{2,31}$/i.test(code)) {
      status.textContent = "Enter a coupon code with 3 to 32 letters, digits, hyphens or underscores.";
      return;
    }
    if (orderId) refresh(orderId, code);
  });
  refreshButton.onclick = () => orderId && refresh(orderId);
  window.checkoutOffers = {
    refresh,
    setBusy,
    lock() {
      setBusy(false);
      showLock(true);
    },
    get payable() { return current?.payable; }
  };
})();
