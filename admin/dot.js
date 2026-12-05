(async () => {
  "use strict";
  const el = id => document.getElementById(id);
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  const config = window.ANYTODEV_ADMIN_CONFIG;
  let selected;
  let request = 0;
  try {
    // Store only the device credential. No administrator session is needed.
    let secret = localStorage.getItem("anytodev-dot-key");
    if (!secret) {
      secret = hex(crypto.getRandomValues(new Uint8Array(32)));
      localStorage.setItem("anytodev-dot-key", secret);
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
    el("pair").textContent = hex(new Uint8Array(digest));
    async function query(ref, approve) {
      const response = await fetch(config.supabaseUrl + "/rest/v1/rpc/dot_renewal", {
        method: "POST", headers: {apikey: config.publishableKey, "Content-Type": "application/json"},
        body: JSON.stringify({p_secret: secret, p_ref: ref, p_approve: approve})
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.message || "連線失敗，請重新查詢");
      return data;
    }
    function clear() {
      request++;
      selected = null;
      el("result").textContent = "";
      el("approve").hidden = true;
    }
    async function show(ref, approve) {
      clear();
      const current = request;
      try {
        const row = await query(ref, approve);
        if (current !== request) return;
        selected = row;
        const status = row.status === "approved" ? "已開通，到期日 " + new Date(row.expires_at).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"}) : "待核帳";
        el("result").textContent = [row.ref, row.email, row.months + " 個月 · NT$" + row.amount, status].join("\n");
        el("approve").hidden = row.status !== "reported";
      } catch (error) {
        if (current === request) el("result").textContent = error.message;
      }
    }
    el("ref").oninput = clear;
    el("lookup").onsubmit = event => { event.preventDefault(); show(el("ref").value.trim(), false); };
    el("approve").onclick = () => {
      if (selected && confirm("已核對 " + selected.ref + " 的 NT$" + selected.amount + " 入帳，確定替 " + selected.email + " 續約？")) show(selected.ref, true);
    };
  } catch (error) {
    el("result").textContent = "無法使用瀏覽器憑證：" + error.message;
  }
})();
