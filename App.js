const $ = (id) => document.getElementById(id);
const KEY = "todo.v1",
  MK = "todo.v1.meta",
  PC = { 1: "#22a06b", 2: "#e0a100", 3: "#e5484d" };
const CATS = ["Geral", "Trabalho", "Casa", "Estudos"],
  PR = { 2: "Prioridade média", 3: "Prioridade alta", 1: "Prioridade baixa" };
const REP = {
  "": "Não repetir",
  daily: "Todo dia",
  weekly: "Toda semana",
  monthly: "Todo mês",
};
let tasks = [],
  meta = { log: [], theme: "auto" },
  filter = "all",
  fcat = "all",
  q = "",
  notifyOn = false,
  draft = null,
  tt;

const p2 = (n) => String(n).padStart(2, "0");
const day = (d) => {
  const x = new Date(d);
  return x.getFullYear() + "-" + p2(x.getMonth() + 1) + "-" + p2(x.getDate());
};
const loc = (d) => day(d) + "T" + p2(d.getHours()) + ":" + p2(d.getMinutes());
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const fmt = (d) =>
  new Date(d).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const opts = (o, sel) =>
  Object.entries(o)
    .map(([k, v]) => `<option value="${k}">${v}</option>`)
    .join("");
const catOpts = () => CATS.map((c) => `<option>${c}</option>`).join("");

/* ===== Notificações nativas (Capacitor Local Notifications) ===== */
const LN =
  window.Capacitor &&
  window.Capacitor.isNativePlatform &&
  window.Capacitor.isNativePlatform()
    ? window.Capacitor.Plugins.LocalNotifications
    : null;
const CH = "tarefas";
// o plugin exige um id numérico (inteiro de 32 bits): gera um a partir do id da tarefa
const nid = (id) => {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 2147483647 || 1;
};
let syncTimer,
  syncChain = Promise.resolve();

// agenda tudo de novo (com pequeno atraso para juntar várias alterações seguidas)
function syncNotifs() {
  if (!LN) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncChain = syncChain.then(doSync).catch(() => {});
  }, 300);
}
async function doSync() {
  const pend = await LN.getPending();
  if (pend.notifications.length)
    await LN.cancel({
      notifications: pend.notifications.map((n) => ({ id: n.id })),
    });
  if (!notifyOn) return;
  const now = Date.now();
  const list = tasks
    .filter((t) => !t.done && t.due && new Date(t.due) > now)
    .map((t) => ({
      id: nid(t.id),
      title: "Lembrete de tarefa",
      body: t.title,
      channelId: CH,
      schedule: { at: new Date(t.due), allowWhileIdle: true },
    }));
  if (list.length) await LN.schedule({ notifications: list });
}
async function setupNative() {
  try {
    await LN.createChannel({
      id: CH,
      name: "Lembretes de tarefas",
      importance: 5,
      vibration: true,
      visibility: 1,
    });
  } catch (e) {}
}
// Android 12+: avisos no horário exato dependem de "Alarmes e lembretes"
async function ensureExact() {
  try {
    const r = await LN.checkExactNotificationSetting();
    if (r.exact_alarm !== "granted") {
      toast("Permita 'Alarmes e lembretes' para avisos na hora certa");
      await LN.changeExactNotificationSetting();
    }
  } catch (e) {}
}

function load() {
  try {
    tasks = JSON.parse(localStorage.getItem(KEY) || "[]");
    notifyOn = localStorage.getItem(KEY + ".n") === "1";
    meta = Object.assign(meta, JSON.parse(localStorage.getItem(MK) || "{}"));
  } catch (e) {
    tasks = [];
  }
  tasks.forEach((t) => {
    t.cat = t.cat || "Geral";
    t.repeat = t.repeat || "";
    t.notes = t.notes || "";
    t.subs = t.subs || [];
  });
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks));
    localStorage.setItem(MK, JSON.stringify(meta));
    localStorage.setItem(KEY + ".n", notifyOn ? "1" : "0");
  } catch (e) {}
  syncNotifs();
}

function toast(msg, acts = [], ms = 5000) {
  const t = $("toast");
  t.innerHTML = "<span></span>";
  t.firstChild.textContent = msg;
  if (acts.length) {
    const d = document.createElement("div");
    acts.forEach((a) => {
      const b = document.createElement("button");
      b.textContent = a.l;
      b.onclick = () => {
        a.f();
        t.classList.remove("show");
      };
      d.append(b);
    });
    t.append(d);
    ms = Math.max(ms, 9000);
  }
  t.classList.add("show");
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove("show"), ms);
}

function applyTheme() {
  const r = document.documentElement;
  if (meta.theme === "auto") r.removeAttribute("data-theme");
  else r.setAttribute("data-theme", meta.theme);
  const dk =
    meta.theme === "dark" ||
    (meta.theme === "auto" &&
      matchMedia("(prefers-color-scheme: dark)").matches);
  $("bulb").classList.toggle("on", !dk);
}

function render() {
  const total = tasks.length,
    done = tasks.filter((t) => t.done).length,
    now = Date.now();

  $("bell").classList.toggle("on", notifyOn);
  $("bell").textContent = notifyOn ? "Avisos ativos" : "Ativar avisos";
  let v = tasks.filter(
    (t) =>
      (filter === "done" ? t.done : !t.done) &&
      (fcat === "all" || t.cat === fcat) &&
      (!q || (t.title + " " + t.notes).toLowerCase().includes(q)),
  );
  v = [...v.filter((t) => !t.done), ...v.filter((t) => t.done)];
  $("list").innerHTML = v.length
    ? v
        .map((t) => {
          const late = !t.done && t.due && new Date(t.due) < now,
            sd = t.subs.filter((s) => s.done).length;
          const m = [
            t.cat,
            t.due && fmt(t.due) + (late ? " · atrasada" : ""),
            t.repeat && REP[t.repeat],
            t.subs.length && `${sd}/${t.subs.length} subtarefas`,
          ]
            .filter(Boolean)
            .join(" · ");
          return `<li data-id="${t.id}" class="${t.done ? "done" : ""} ${late ? "late" : ""}" style="--p:${PC[t.prio]}">
      <span class="grip" aria-label="Reordenar"></span>
      <input type="checkbox" class="chk" ${t.done ? "checked" : ""} aria-label="Concluir">
      <div class="body" data-edit><div class="t">${esc(t.title)}</div><div class="meta">${esc(m)}</div>${t.notes ? `<div class="note">${esc(t.notes)}</div>` : ""}</div>
      <button class="del" data-del>Apagar</button></li>`;
        })
        .join("")
    : '<div class="empty">Nenhuma tarefa</div>';
  $("count").textContent = `${total - done} pendente(s)`;
}

function nextDue(t) {
  if (!t.due) return null;
  const d = new Date(t.due),
    now = Date.now();
  let n = 0;
  const step = () => {
    t.repeat === "daily"
      ? d.setDate(d.getDate() + 1)
      : t.repeat === "weekly"
        ? d.setDate(d.getDate() + 7)
        : d.setMonth(d.getMonth() + 1);
  };
  do {
    step();
  } while (d <= now && ++n < 400);
  return loc(d);
}
function setDone(t, on) {
  t.done = on;
  if (on) {
    t.doneDay = day(Date.now());
    meta.log.push(t.doneDay);
    if (t.repeat && !t.spawned) {
      t.spawned = true;
      const c = JSON.parse(JSON.stringify(t));
      Object.assign(c, {
        id: uid(),
        done: false,
        notified: false,
        spawned: false,
        doneDay: null,
        due: nextDue(t),
        subs: t.subs.map((s) => ({ ...s, done: false })),
      });
      tasks.splice(tasks.indexOf(t) + 1, 0, c);
      toast("Próxima repetição criada");
    }
  } else {
    const i = meta.log.indexOf(t.doneDay);
    if (i > -1) meta.log.splice(i, 1);
  }
  save();
  render();
}

function setDefaultDue() {
  const d = new Date(),
    n = new Date(d);
  n.setHours(d.getHours() + 1, 0, 0, 0);
  $("due").value = day(n) === day(d) ? loc(n) : day(d) + "T23:59";
}
function add() {
  const title = $("title").value.trim();
  if (!title) {
    $("title").focus();
    return;
  }
  tasks.push({
    id: uid(),
    title,
    done: false,
    prio: +$("prio").value,
    due: $("due").value || null,
    notified: false,
    cat: $("cat").value,
    repeat: $("rep").value,
    notes: "",
    subs: [],
  });
  $("title").value = "";
  setDefaultDue();
  save();
  render();
}

function snoozeTo(t, m) {
  const d = new Date();
  if (m === "day") {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
  } else d.setTime(d.getTime() + m * 60000);
  return loc(d);
}

function openEdit(t) {
  draft = JSON.parse(JSON.stringify(t));
  $("eTitle").value = draft.title;
  $("eDue").value = draft.due || "";
  $("ePrio").value = draft.prio;
  $("eCat").value = draft.cat;
  $("eRep").value = draft.repeat;
  $("eNotes").value = draft.notes;
  drawSubs();
  $("ov").hidden = false;
}
function drawSubs() {
  $("eSubs").innerHTML = draft.subs
    .map(
      (s, i) =>
        `<div class="sub-i ${s.done ? "d" : ""}"><input type="checkbox" class="chk" data-si="${i}" ${s.done ? "checked" : ""}><span>${esc(s.t)}</span><button class="del" data-sr="${i}">Remover</button></div>`,
    )
    .join("");
}

function sysNotify(t) {
  return (async () => {
    if (LN) return; // no app nativo, o plugin já dispara a notificação
    try {
      if (
        !notifyOn ||
        !("Notification" in window) ||
        Notification.permission !== "granted"
      )
        return;
      const reg =
        navigator.serviceWorker &&
        (await navigator.serviceWorker.getRegistration());
      if (reg && reg.showNotification) {
        await reg.showNotification("Lembrete de tarefa", {
          body: t.title,
          tag: t.id,
          vibrate: [200, 100, 200],
          requireInteraction: true,
        });
        return;
      }
      new Notification("Lembrete de tarefa", { body: t.title, tag: t.id });
    } catch (e) {}
  })();
}
function alertTask(t) {
  const sn = (m, l) => ({
    l,
    f: () => {
      t.due = snoozeTo(t, m);
      t.notified = false;
      save();
      render();
    },
  });
  toast("Lembrete: " + t.title, [
    sn(10, "Adiar 10 min"),
    sn(60, "1 hora"),
    sn("day", "Amanhã"),
  ]);
  try {
    navigator.vibrate && navigator.vibrate([200, 100, 200]);
  } catch (e) {}
  sysNotify(t);
}
function check() {
  const now = Date.now();
  let ch = false;
  tasks.forEach((t) => {
    if (!t.done && t.due && !t.notified && new Date(t.due) <= now) {
      t.notified = true;
      ch = true;
      alertTask(t);
    }
  });
  if (ch) {
    save();
    render();
  }
}

/* eventos */
$("addBtn").onclick = add;
$("title").onkeydown = (e) => {
  if (e.key === "Enter") add();
};
$("q").oninput = (e) => {
  q = e.target.value.trim().toLowerCase();
  render();
};
$("fcat").onchange = (e) => {
  fcat = e.target.value;
  render();
};
$("list").onclick = (e) => {
  const li = e.target.closest("li");
  if (!li) return;
  const t = tasks.find((x) => x.id === li.dataset.id);
  if (!t) return;
  if (e.target.closest(".chk")) {
    if (e.target.checked) {
      e.preventDefault();
      askDone(t);
    } else setDone(t, false);
  } else if (e.target.closest("[data-del]")) {
    const i = tasks.indexOf(t);
    tasks.splice(i, 1);
    save();
    render();
    toast("Tarefa apagada", [
      {
        l: "Desfazer",
        f: () => {
          tasks.splice(i, 0, t);
          save();
          render();
        },
      },
    ]);
  } else if (e.target.closest("[data-edit]")) openEdit(t);
};
$("list").addEventListener("pointerdown", (e) => {
  const g = e.target.closest(".grip");
  if (!g) return;
  const li = g.closest("li");
  e.preventDefault();
  g.setPointerCapture(e.pointerId);
  li.classList.add("drag");
  const off = e.clientY - li.getBoundingClientRect().top;
  li.style.transform = "scale(1.03)";
  const mv = (ev) => {
    const list = $("list"),
      rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rel = ev.clientY - list.getBoundingClientRect().top;
    const sibs = [...list.children].filter((x) => x !== li && x.dataset.id);
    const before =
      sibs.find(
        (s) => rel < s.offsetTop - list.offsetTop + s.offsetHeight / 2,
      ) || null;
    if (before !== li.nextElementSibling) {
      const first = new Map(
        sibs.map((s) => [s, s.getBoundingClientRect().top]),
      );
      sibs.forEach((s) => s.getAnimations().forEach((a) => a.cancel()));
      li.style.transform = "";
      list.insertBefore(li, before);
      if (!rm)
        sibs.forEach((s) => {
          const dy = first.get(s) - s.getBoundingClientRect().top;
          if (dy)
            s.animate(
              [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
              { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" },
            );
        });
    }
    li.style.transform = "";
    const nat = li.getBoundingClientRect().top;
    li.style.transform = `translateY(${ev.clientY - off - nat}px) scale(1.03)`;
    if (ev.clientY < 70) scrollBy(0, -10);
    else if (ev.clientY > innerHeight - 110) scrollBy(0, 10);
  };
  const up = () => {
    g.removeEventListener("pointermove", mv);
    g.removeEventListener("pointerup", up);
    g.removeEventListener("pointercancel", up);
    const ids = [...$("list").children]
        .map((x) => x.dataset.id)
        .filter(Boolean),
      set = new Set(ids);
    tasks = [
      ...ids.map((id) => tasks.find((t) => t.id === id)),
      ...tasks.filter((t) => !set.has(t.id)),
    ];
    save();
    li.style.transition = "transform .24s cubic-bezier(.2,.8,.2,1)";
    li.style.transform = "none";
    li.classList.remove("drag");
    setTimeout(() => {
      li.style.transition = "";
      li.style.transform = "";
    }, 280);
  };
  g.addEventListener("pointermove", mv);
  g.addEventListener("pointerup", up);
  g.addEventListener("pointercancel", up);
});
$("tabs").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  filter = b.dataset.f;
  [...$("tabs").children].forEach((x) => x.classList.toggle("act", x === b));
  render();
};
$("clear").onclick = () => {
  const gone = tasks.filter((t) => t.done);
  if (!gone.length) return;
  const old = tasks;
  tasks = tasks.filter((t) => !t.done);
  save();
  render();
  toast(gone.length + " concluída(s) removida(s)", [
    {
      l: "Desfazer",
      f: () => {
        tasks = old;
        save();
        render();
      },
    },
  ]);
};

$("bulb").onclick = () => {
  const b = $("bulb");
  b.classList.remove("pull");
  void b.offsetWidth;
  b.classList.add("pull");
  meta.theme = b.classList.contains("on") ? "dark" : "light";
  save();
  applyTheme();
};
$("bell").onclick = async () => {
  if (notifyOn) {
    notifyOn = false;
    save();
    render();
    toast("Notificações desativadas");
    return;
  }
  let p = "denied";
  try {
    if (LN) {
      const r = await LN.requestPermissions();
      p = r.display;
      if (p === "granted") await ensureExact();
    } else if ("Notification" in window)
      p =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
  } catch (e) {}
  notifyOn = true;
  save();
  render();
  toast(
    p === "granted"
      ? "Notificações do celular ativadas"
      : "Sem permissão: os avisos aparecerão só dentro do app",
  );
};

/* edição */
$("eSubAdd").onclick = () => {
  const v = $("eSubIn").value.trim();
  if (!v) return;
  draft.subs.push({ t: v, done: false });
  $("eSubIn").value = "";
  drawSubs();
};
$("eSubIn").onkeydown = (e) => {
  if (e.key === "Enter") $("eSubAdd").click();
};
$("eSubs").onclick = (e) => {
  const c = e.target.closest("[data-si]"),
    r = e.target.closest("[data-sr]");
  if (c) draft.subs[+c.dataset.si].done = c.checked;
  if (r) draft.subs.splice(+r.dataset.sr, 1);
  drawSubs();
};
document.querySelector(".chips").onclick = (e) => {
  const b = e.target.closest("[data-sn]");
  if (!b) return;
  const m = b.dataset.sn === "day" ? "day" : +b.dataset.sn;
  $("eDue").value = snoozeTo(draft, m);
  toast("Lembrete adiado: salve para confirmar");
};
$("eCancel").onclick = () => {
  $("ov").hidden = true;
};
$("eSave").onclick = () => {
  const title = $("eTitle").value.trim();
  if (!title) {
    $("eTitle").focus();
    return;
  }
  const t = tasks.find((x) => x.id === draft.id);
  if (!t) {
    $("ov").hidden = true;
    return;
  }
  const due = $("eDue").value || null;
  if (due !== t.due) t.notified = false;
  Object.assign(t, {
    title,
    due,
    prio: +$("ePrio").value,
    cat: $("eCat").value,
    repeat: $("eRep").value,
    notes: $("eNotes").value.trim(),
    subs: draft.subs,
  });
  $("ov").hidden = true;
  save();
  render();
};
$("ov").onclick = (e) => {
  if (e.target === $("ov")) $("ov").hidden = true;
};

/* confirmação */
let pend = null;
function askDone(t) {
  pend = t;
  $("cTxt").textContent = t.title;
  $("cov").hidden = false;
}
$("cNo").onclick = () => {
  $("cov").hidden = true;
  pend = null;
};
$("cYes").onclick = () => {
  $("cov").hidden = true;
  if (pend) {
    const t = pend;
    pend = null;
    setDone(t, true);
  }
};
$("cov").onclick = (e) => {
  if (e.target === $("cov")) {
    $("cov").hidden = true;
    pend = null;
  }
};

/* backup */
function bView(v) {
  $("vCopy").style.display = v === "copy" ? "grid" : "none";
  $("vImp").style.display = v === "imp" ? "grid" : "none";
  [...$("bTabs").children].forEach((b) =>
    b.classList.toggle("act", b.dataset.v === v),
  );
}
$("bTabs").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) bView(b.dataset.v);
};
$("bBackup").onclick = () => {
  $("bTxt").value = JSON.stringify({ tasks, meta });
  $("bIn").value = "";
  bView("copy");
  $("bov").hidden = false;
};
$("bCopy").onclick = async () => {
  $("bTxt").select();
  try {
    await navigator.clipboard.writeText($("bTxt").value);
    toast("Backup copiado");
  } catch (e) {
    try {
      document.execCommand("copy");
      toast("Backup copiado");
    } catch (_) {
      toast("Selecione o texto e copie manualmente");
    }
  }
};
$("bImp").onclick = () => {
  try {
    const d = JSON.parse($("bIn").value);
    if (!d || !Array.isArray(d.tasks)) throw 0;
    tasks = d.tasks;
    if (d.meta && Array.isArray(d.meta.log)) meta.log = d.meta.log;
    tasks.forEach((t) => {
      t.id = t.id || uid();
      t.title = String(t.title || "Sem título");
      t.prio = PC[t.prio] ? t.prio : 2;
      t.cat = t.cat || "Geral";
      t.repeat = t.repeat || "";
      t.notes = t.notes || "";
      t.subs = Array.isArray(t.subs) ? t.subs : [];
    });
    save();
    render();
    $("bov").hidden = true;
    toast("Backup importado");
  } catch (e) {
    toast("Texto de backup inválido");
  }
};
$("bClose").onclick = () => {
  $("bov").hidden = true;
};
$("bov").onclick = (e) => {
  if (e.target === $("bov")) $("bov").hidden = true;
};

/* início */
$("prio").innerHTML = $("ePrio").innerHTML = opts(PR);
$("cat").innerHTML = $("eCat").innerHTML = catOpts();
$("rep").innerHTML = $("eRep").innerHTML = opts(REP);
$("fcat").innerHTML =
  '<option value="all">Todas as categorias</option>' + catOpts();
$("date").textContent = new Date().toLocaleDateString("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
setDefaultDue();
load();
if (LN) setupNative().then(syncNotifs);
applyTheme();
render();
check();
setInterval(check, 15000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) check();
});
