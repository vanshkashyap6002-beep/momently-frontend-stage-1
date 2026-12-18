(() => {
  const { apiFetch } = window.Momently;
  const byId = id => document.getElementById("coupon-" + id);
  const panel = byId("panel"), form = byId("form"), fields = form.elements;
  const endpoint = "/api/admin/coupons";
  const money = new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR"});
  const ist = new Intl.DateTimeFormat("en-IN", {timeZone:"Asia/Kolkata", dateStyle:"medium",timeStyle:"short"});
  let templates = [], campaigns = [], editing = null, loaded = false, busy = false;
  const notice = text => { byId("notice").textContent = text; };
  const node = (tag, text) => Object.assign(document.createElement(tag), {textContent:text});

  function datetimeInput(value) {
    return new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0,16);
  }
  function status(c) {
    if (c.archived) return "Archived";
    if (Date.now() >= Date.parse(c.ends_at)) return "Expired";
    if (c.paused) return "Paused";
    return Date.now() < Date.parse(c.starts_at) ? "Scheduled" : "In schedule";
  }
  function render() {
    const list = byId("list");
    list.replaceChildren();
    if (!campaigns.length) list.append(node("p","No coupons yet."));
    for (const c of campaigns) {
      const row = node("article","");
      row.append(node("strong",c.code + " · " + c.percent + "% · " + (c.auto_apply ? "Automatic" : "Code only") + " · " + status(c)));
      row.append(node("p",ist.format(new Date(c.starts_at)) + " – " + ist.format(new Date(c.ends_at)) + " IST"));
      row.append(node("p",templates.filter(t=>c.templates.includes(String(t.id))).map(t=>t.name).join(", ")));
      function button(label, fn) {
        const b = node("button",label);
        b.type = "button"; b.className = "btn btn-outline btn-sm"; b.onclick = fn; row.append(b);
      }
      if (!c.archived) {
        button("Edit / reschedule",()=>edit(c));
        const action = c.paused ? "resume" : "pause";
        button(c.paused ? "Resume" : "Pause",()=>change(c,action));
        button("Archive",()=>change(c,"archive"));
        if (!c.used) button("Delete",()=>change(c,"delete"));
      }
      list.append(row);
    }
  }
  function preview() {
    for (const label of byId("choices").children) {
      const regular = Number(label.dataset.price);
      const percent = fields.percent.valueAsNumber;
      label.lastChild.textContent = Number.isInteger(percent) && percent >= 1 && percent <= 99
        ? money.format(regular) + " → " + money.format(regular * (100-percent)/100)
        : money.format(regular);
    }
  }
  function edit(c) {
    editing = c; form.reset();
    byId("heading").textContent = c ? "Edit coupon" : "Create coupon";
    fields.code.value = c?.code || "";
    fields.autoApply.checked = Boolean(c?.auto_apply);
    fields.percent.value = c?.percent ?? "";
    fields.start.value = c ? datetimeInput(c.starts_at) : "";
    fields.end.value = c ? datetimeInput(c.ends_at) : "";
    const choices = byId("choices");
    choices.replaceChildren();
    for (const t of templates) {
      const label = node("label","");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox"; checkbox.value = t.id;
      checkbox.checked = c?.templates.includes(String(t.id)) || false;
      label.dataset.price = t.price;
      label.append(checkbox,document.createTextNode(t.name + " "),node("span",""));
      choices.append(label);
    }
    preview(); form.hidden = false; fields.code.focus();
  }
  async function load() {
    const [offers, catalogue] = await Promise.all([apiFetch(endpoint),apiFetch("/api/templates/admin")]);
    campaigns = offers.campaigns; templates = catalogue.templates; loaded = true;
    byId("new").disabled = false; render();
  }
  async function run(fn) {
    if (busy) return;
    busy = true; panel.setAttribute("aria-busy","true");
    try { notice(""); await fn(); }
    catch (err) { notice(err.message || "Unable to load coupon data."); }
    finally { busy = false; panel.removeAttribute("aria-busy"); }
  }
  async function change(c, action) {
    if (["delete","archive"].includes(action) && !window.confirm(action + " " + c.code + "?")) return;
    await run(async()=>{
      await apiFetch(endpoint+"/"+c.id,{method:action==="delete"?"DELETE":"PATCH",body:{action,revision:c.revision}});
      form.hidden = true; await load(); notice("Coupon updated.");
    });
  }
  form.onsubmit = event => {
    event.preventDefault();
    const startsAt = fields.start.value + ":00+05:30", endsAt = fields.end.value + ":00+05:30";
    const selected = [...byId("choices").querySelectorAll("input:checked")].map(input=>input.value);
    if (!selected.length || Date.parse(endsAt)<=Date.parse(startsAt)) {
      notice("Select at least one template and set the end after the start."); return;
    }
    const id = editing?.id;
    const body = {autoApply:fields.autoApply.checked,code:fields.code.value,percent:fields.percent.valueAsNumber,startsAt,endsAt,templates:selected,revision:editing?.revision};
    run(async()=>{
      await apiFetch(id ? endpoint+"/"+id : endpoint,{method:id?"PUT":"POST",body});
      form.hidden=true; await load(); notice("Schedule saved.");
    });
  };
  fields.percent.oninput=preview;
  byId("cancel").onclick=()=>{form.hidden=true;};
  byId("new").onclick=()=>edit(null);
  byId("refresh").onclick=()=>run(load);
  panel.ontoggle=()=>{if(panel.open && !loaded) run(load);};
})();
