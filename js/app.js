"use strict";
/* Gestão de Armários — versão estática para GitHub Pages.
   Sem dados reais: começa com demonstração identificada.
   Os dados do usuário ficam no localStorage deste navegador. */

const STORE_KEY = "gestao-armarios-v1";
const STATUSES = ["Disponível", "Em uso", "Bloqueado", "Manutenção"];
const MOV_TYPES = ["Entrega de armário", "Devolução de armário", "Transferência de armário",
  "Troca de responsável", "Bloqueio", "Desbloqueio", "Manutenção", "Confirmação de uso"];
const FIELDS = ["identificacao", "local", "nome", "email", "telefone", "matricula", "empresa",
  "status", "dataEntrega", "proximaConfirmacao", "predio", "andar", "setor", "tipo", "observacoes"];
const EXPORT_COLS = [["NÚMERO ARMÁRIO", "identificacao"], ["LOCAL", "local"], ["NOME", "nome"],
  ["E-MAIL", "email"], ["TELEFONE", "telefone"], ["MATRÍCULA", "matricula"], ["EMPRESA", "empresa"],
  ["Status", "status"], ["Data Entrega chaves", "dataEntrega"],
  ["Proxima Confirmação de Uso", "proximaConfirmacao"], ["Prédio", "predio"], ["Andar", "andar"],
  ["Setor", "setor"], ["Tipo", "tipo"], ["Observações", "observacoes"]];
const PAGES = [["dashboard", "Dashboard", "Visão geral da operação", "▦"],
  ["armarios", "Armários", "Cadastrar, editar e consultar", "▤"],
  ["colaboradores", "Colaboradores", "Vínculos, duplicidades e lista de espera", "♙"],
  ["movimentacoes", "Movimentações", "Histórico operacional", "⇄"],
  ["consulta", "Consulta geral", "Pesquisa, filtros e exportação", "⌕"],
  ["importacao", "Importar / Exportar", "Integração com Excel e JSON", "⇧"],
  ["backup", "Backup", "Proteção contra perda de dados", "◫"]];

/* ---------- demonstração (fictícia, identificada) ---------- */
function demoData() {
  const base = [
    ["101", "Entrada", "Colaboradora Exemplo A", "exemplo.a@empresa.exemplo", "", "0001", "Empresa Exemplo", "Em uso", "2026-01-05", "2026-07-05"],
    ["102", "Entrada", "Colaborador Exemplo B", "exemplo.b@empresa.exemplo", "", "0002", "Empresa Exemplo", "Em uso", "2026-02-10", "2026-08-10"],
    ["103", "Fundos", "", "", "", "", "", "Disponível", "", ""],
    ["104", "Fundos", "Colaboradora Exemplo C", "exemplo.c@empresa.exemplo", "", "0003", "Terceirizada Exemplo", "Em uso", "2025-11-20", "2026-05-20"],
    ["105", "Entrada", "", "", "", "", "", "Manutenção", "", ""],
    ["106", "Fundos", "", "", "", "", "", "Disponível", "", ""],
  ];
  return {
    demo: true,
    armarios: base.map((r, i) => ({
      id: i + 1, identificacao: r[0], local: r[1], nome: r[2], email: r[3], telefone: r[4],
      matricula: r[5], empresa: r[6], status: r[7], dataEntrega: r[8], proximaConfirmacao: r[9],
      predio: "", andar: "", setor: "", tipo: "", observacoes: "Registro de demonstração",
    })),
    movimentacoes: [],
    listaEspera: [{ id: 1, nome: "Pessoa Exemplo na Espera", email: "", telefone: "", matricula: "0004",
      empresa: "Empresa Exemplo", fila: 1, observacao: "Demonstração" }],
  };
}

/* ---------- estado ---------- */
let state = load();
let page = "dashboard";
let consultaPreset = "";
const filters = { q: "", local: "", status: "", empresa: "", situacao: "", sort: "identificacao", colabQ: "", colabF: "", movQ: "" };

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.armarios)) {
        parsed.movimentacoes = Array.isArray(parsed.movimentacoes) ? parsed.movimentacoes : [];
        parsed.listaEspera = Array.isArray(parsed.listaEspera) ? parsed.listaEspera : [];
        return parsed;
      }
    }
  } catch (e) { /* localStorage indisponível: segue com demonstração em memória */ }
  return demoData();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* sem persistência */ }
  document.getElementById("demoBanner").hidden = !state.demo;
}
const nextId = (rows) => rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;

/* ---------- utilidades ---------- */
const $ = (sel, el) => (el || document).querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const today = () => new Date().toISOString().slice(0, 10);
function plusMonths(iso, months) {
  const d = new Date(iso + "T00:00:00"); d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}
const fmtDate = (s) => {
  if (!s) return "—";
  const d = new Date(s + "T00:00:00");
  return isNaN(d) ? s : d.toLocaleDateString("pt-BR");
};
const fmtDateTime = (s) => new Date(s).toLocaleString("pt-BR");
function daysUntil(s) {
  if (!s) return null;
  const d = new Date(s + "T00:00:00");
  if (isNaN(d)) return null;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  return Math.round((d - now) / 86400000);
}
const isOverdue = (a) => a.status === "Em uso" && (daysUntil(a.proximaConfirmacao) ?? 1) < 0;
const isDueSoon = (a) => { const d = daysUntil(a.proximaConfirmacao); return a.status === "Em uso" && d !== null && d >= 0 && d <= 30; };
const isPending = (a) => !a.local || !a.status || (a.status === "Em uso" && (!a.matricula || !a.email));
const emailOk = (s) => !s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const uniq = (vals) => [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

function toast(msg, error) {
  const box = document.getElementById("toast");
  const div = document.createElement("div");
  if (error) div.className = "err";
  div.textContent = msg;
  box.appendChild(div);
  setTimeout(() => div.remove(), 4500);
}
function download(data, name, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function statusPill(status) {
  const cls = status === "Disponível" ? "green" : status === "Bloqueado" ? "red"
    : status === "Manutenção" ? "amber" : "teal";
  return `<span class="pill ${cls}">${esc(status)}</span>`;
}
function confirmCell(a) {
  if (!a.proximaConfirmacao) return '<span class="muted">—</span>';
  const d = daysUntil(a.proximaConfirmacao);
  const cls = isOverdue(a) ? "overdue" : isDueSoon(a) ? "due" : "";
  let extra = "";
  if (a.status === "Em uso" && d !== null && d < 0) extra = `<span class="sub">vencida há ${-d} dia${-d === 1 ? "" : "s"}</span>`;
  else if (isDueSoon(a)) extra = `<span class="sub">em ${d} dia${d === 1 ? "" : "s"}</span>`;
  return `<span class="${cls}">${fmtDate(a.proximaConfirmacao)}${extra}</span>`;
}
function sortRows(rows, sort) {
  return [...rows].sort((x, y) => {
    if (sort === "proximaConfirmacao")
      return (x.proximaConfirmacao || "9999").localeCompare(y.proximaConfirmacao || "9999");
    return String(x[sort] ?? "").localeCompare(String(y[sort] ?? ""), "pt-BR", { numeric: true });
  });
}
function countBy(rows, key, limit) {
  const map = new Map();
  rows.forEach((a) => { const v = a[key] || "Não informado"; map.set(v, (map.get(v) || 0) + 1); });
  return [...map.entries()].sort((x, y) => y[1] - x[1]).slice(0, limit || 8);
}

/* ---------- modal ---------- */
const modal = document.getElementById("modal");
function openModal(title, html) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = html;
  if (!modal.open) modal.showModal();
}
function closeModal() { if (modal.open) modal.close(); }
document.getElementById("modalClose").addEventListener("click", closeModal);
modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

function field(label, inner, full) {
  return `<label class="field${full ? " full" : ""}"><span>${label}</span>${inner}</label>`;
}
const input = (name, value, attrs) =>
  `<input name="${name}" value="${esc(value)}" ${attrs || ""}>`;
function select(name, options, value, attrs) {
  return `<select name="${name}" ${attrs || ""}>${options.map((o) => {
    const [v, l] = Array.isArray(o) ? o : [o, o];
    return `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(l)}</option>`;
  }).join("")}</select>`;
}
function formData(form) {
  const out = {};
  new FormData(form).forEach((v, k) => { out[k] = String(v).trim(); });
  return out;
}
function showFormError(form, msg) {
  let box = $(".error", form);
  if (!box) {
    box = document.createElement("p");
    box.className = "error full"; box.setAttribute("role", "alert");
    form.querySelector(".form-grid").appendChild(box);
  }
  box.textContent = msg;
}

/* ---------- navegação ---------- */
function renderMenu() {
  const overdue = state.armarios.filter(isOverdue).length;
  document.getElementById("menu").innerHTML = PAGES.map(([p, label, , icon]) =>
    `<button type="button" data-page="${p}" class="${page === p ? "active" : ""}" ${page === p ? 'aria-current="page"' : ""}>
       <span aria-hidden="true">${icon}</span><span>${label}</span>
       ${p === "dashboard" && overdue ? `<span class="badge" aria-label="${overdue} confirmações vencidas">${overdue}</span>` : ""}
     </button>`).join("");
  document.querySelectorAll("#menu button").forEach((b) =>
    b.addEventListener("click", () => go(b.dataset.page)));
}
function go(p, preset) {
  page = p;
  consultaPreset = preset || "";
  if (p === "consulta") {
    filters.status = preset === "em-uso" ? "Em uso" : preset === "disponiveis" ? "Disponível" : "";
    filters.situacao = ["vencidas", "pendencias", "sem-responsavel", "bloqueio-manutencao"].includes(preset) ? preset : "";
    filters.q = ""; filters.local = ""; filters.empresa = "";
  }
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("scrim").hidden = true;
  window.scrollTo({ top: 0 });
  render();
}
document.getElementById("menuToggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("scrim").hidden = false;
});
document.getElementById("scrim").addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("scrim").hidden = true;
});
document.getElementById("newLockerBtn").addEventListener("click", () => armarioForm(null));

function render() {
  const meta = PAGES.find(([p]) => p === page) || PAGES[0];
  document.getElementById("pageTitle").textContent = meta[1];
  document.getElementById("pageSub").textContent = meta[2];
  document.getElementById("demoBanner").hidden = !state.demo;
  renderMenu();
  const views = { dashboard: viewDashboard, armarios: viewArmarios, colaboradores: viewColaboradores,
    movimentacoes: viewMovimentacoes, consulta: viewConsulta, importacao: viewImportacao, backup: viewBackup };
  document.getElementById("content").innerHTML = views[page]();
  bind[page]();
}

/* ---------- componentes ---------- */
function bars(title, entries, color) {
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return `<article class="panel"><h2>${esc(title)}</h2>${entries.length ? entries.map(([label, v]) =>
    `<div class="bar-row"><div class="lbl"><span>${esc(label)}</span><b>${v}</b></div>
     <div class="bar"><i style="width:${(v / max) * 100}%;background:${color || "#007e74"}"></i></div></div>`).join("")
    : '<p class="muted">Sem dados.</p>'}</article>`;
}
function armarioRowsHtml(rows, showDelete) {
  if (!rows.length) return '<p class="empty">Nenhum registro encontrado com esses filtros.</p>';
  const actions = (a) => `<div class="actions">
    <button class="btn secondary small" data-move="${a.id}">⇄ Movimentar</button>
    <button class="btn secondary small" data-edit="${a.id}">✎ Editar</button>
    ${showDelete ? `<button class="btn danger small" data-del="${a.id}" aria-label="Excluir armário ${esc(a.identificacao)}">🗑</button>` : ""}
  </div>`;
  const table = `<div class="table-wrap"><table><thead><tr>
    <th>Armário</th><th>Local</th><th>Responsável</th><th>Matrícula</th><th>Empresa</th>
    <th>Status</th><th>Confirmação</th><th>Ações</th></tr></thead><tbody>
    ${rows.map((a) => `<tr>
      <td><b style="font-size:16px">${esc(a.identificacao)}</b></td>
      <td>${esc(a.local || "—")}</td>
      <td>${a.nome ? esc(a.nome) : '<span class="muted">Sem responsável</span>'}
        ${a.email ? `<span class="sub">${esc(a.email)}</span>` : ""}</td>
      <td>${esc(a.matricula || "—")}</td><td>${esc(a.empresa || "—")}</td>
      <td>${statusPill(a.status)}</td><td>${confirmCell(a)}</td><td>${actions(a)}</td></tr>`).join("")}
    </tbody></table></div>`;
  const cards = `<div class="cards-mobile">${rows.map((a) => `<article class="m-card">
    <div class="head"><div><b style="font-size:18px">Armário ${esc(a.identificacao)}</b>
      <span class="sub muted" style="display:block">${esc(a.local || "Local não informado")}</span></div>
      ${statusPill(a.status)}</div>
    <dl><div><dt>Responsável</dt><dd>${esc(a.nome || "—")}</dd></div>
      <div><dt>Matrícula</dt><dd>${esc(a.matricula || "—")}</dd></div>
      <div><dt>Empresa</dt><dd>${esc(a.empresa || "—")}</dd></div>
      <div><dt>Confirmação</dt><dd>${confirmCell(a)}</dd></div></dl>
    ${actions(a)}</article>`).join("")}</div>`;
  return table + cards;
}
function bindRowActions(root) {
  root.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () =>
    armarioForm(state.armarios.find((a) => a.id === Number(b.dataset.edit)))));
  root.querySelectorAll("[data-move]").forEach((b) => b.addEventListener("click", () =>
    movementForm(Number(b.dataset.move))));
  root.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
    const a = state.armarios.find((x) => x.id === Number(b.dataset.del));
    if (!a) return;
    if (state.movimentacoes.some((m) => m.armarioId === a.id)) {
      toast("Este armário possui movimentações e não pode ser excluído. Use bloqueio ou manutenção.", true);
      return;
    }
    openModal("Excluir armário", `<p>Excluir o armário <b>${esc(a.identificacao)}</b> (${esc(a.local)})?
      Essa ação não pode ser desfeita.</p>
      <div class="modal-foot"><button class="btn secondary" id="cancelBtn">Cancelar</button>
      <button class="btn danger" id="confirmBtn">Excluir</button></div>`);
    $("#cancelBtn").addEventListener("click", closeModal);
    $("#confirmBtn").addEventListener("click", () => {
      state.armarios = state.armarios.filter((x) => x.id !== a.id);
      state.demo = false; save(); closeModal(); render(); toast("Armário excluído.");
    });
  }));
}
function filterToolbar(extra) {
  const locais = uniq(state.armarios.map((a) => a.local));
  return `<div class="toolbar">
    <input class="grow" type="search" id="f-q" aria-label="Pesquisar"
      placeholder="Pesquisar identificação, nome, matrícula ou empresa" value="${esc(filters.q)}">
    <select id="f-local" aria-label="Filtrar por local">
      <option value="">Todos os locais</option>
      ${locais.map((l) => `<option${l === filters.local ? " selected" : ""}>${esc(l)}</option>`).join("")}
    </select>
    <select id="f-status" aria-label="Filtrar por status">
      <option value="">Todos os status</option>
      ${STATUSES.map((s) => `<option${s === filters.status ? " selected" : ""}>${s}</option>`).join("")}
    </select>${extra || ""}</div>`;
}
function bindFilterToolbar(onChange) {
  const q = $("#f-q");
  if (q) q.addEventListener("input", () => { filters.q = q.value; onChange(); });
  const local = $("#f-local");
  if (local) local.addEventListener("change", () => { filters.local = local.value; render(); });
  const status = $("#f-status");
  if (status) status.addEventListener("change", () => { filters.status = status.value; render(); });
}
const matchQ = (a, q) => !q || norm([a.identificacao, a.nome, a.matricula, a.empresa, a.email, a.telefone].join(" ")).includes(norm(q));

/* ---------- dashboard ---------- */
function viewDashboard() {
  const a = state.armarios;
  const total = a.length;
  const ocup = a.filter((x) => x.status === "Em uso").length;
  const disp = a.filter((x) => x.status === "Disponível").length;
  const bloq = a.filter((x) => x.status === "Bloqueado").length;
  const manut = a.filter((x) => x.status === "Manutenção").length;
  const sem = a.filter((x) => !x.nome).length;
  const pend = a.filter(isPending).length;
  const cols = new Set(a.filter((x) => x.nome).map((x) => norm(x.matricula || x.email || x.nome))).size;
  const pct = total ? Math.round((ocup / total) * 100) : 0;
  const overdue = a.filter(isOverdue).sort((x, y) => x.proximaConfirmacao.localeCompare(y.proximaConfirmacao));
  const dueSoon = a.filter(isDueSoon).sort((x, y) => x.proximaConfirmacao.localeCompare(y.proximaConfirmacao));

  const alerts = (overdue.length || dueSoon.length) ? `<section class="alerts" aria-label="Alertas de confirmação de uso">
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px">
      <h2>🔔 Confirmação de uso</h2>
      ${overdue.length ? `<span class="pill red">${overdue.length} vencida${overdue.length === 1 ? "" : "s"}</span>` : ""}
      ${dueSoon.length ? `<span class="pill amber">${dueSoon.length} vence${dueSoon.length === 1 ? "" : "m"} em até 30 dias</span>` : ""}
      <button class="btn secondary small" id="seeOverdue" style="margin-left:auto">Ver todas</button>
    </div>
    ${[...overdue, ...dueSoon].slice(0, 6).map((x) => `<div class="alert-row">
      <b>Armário ${esc(x.identificacao)}</b><span class="muted">${esc(x.local)}</span>
      <span style="flex:1;min-width:160px">${esc(x.nome)}</span>${confirmCell(x)}
      <button class="btn primary small" data-confirm="${x.id}">✓ Confirmar uso</button>
      <button class="btn secondary small" data-edit="${x.id}">✎</button></div>`).join("")}
  </section>` : "";

  const cards = [
    ["Total de armários", total, "Base atual", "▤", "armarios", ""],
    ["Ocupados", ocup, "Em uso", "🔒", "consulta", "em-uso"],
    ["Disponíveis", disp, "Prontos para entrega", "✓", "consulta", "disponiveis"],
    ["Bloqueio / manutenção", bloq + manut, `${bloq} bloqueado(s) · ${manut} em manutenção`, "🔔", "consulta", "bloqueio-manutencao"],
    ["Taxa de ocupação", pct + "%", `${ocup} de ${total} armários`, "▦", "", ""],
    ["Colaboradores", cols, "Responsáveis únicos", "♙", "colaboradores", ""],
    ["Sem responsável", sem, "Armários sem vínculo", "+", "consulta", "sem-responsavel"],
    ["Informações pendentes", pend, "Sem local/status ou sem matrícula/e-mail", "◫", "consulta", "pendencias"],
  ];
  const kpis = `<section class="grid kpis" aria-label="Indicadores">${cards.map(([label, value, hint, icon, target, preset], i) => {
    const alert = i === 7 && pend > 0;
    const inner = `<span class="top"><small>${label}</small>
      <span class="chip${alert ? " alert" : ""}">${icon}</span></span>
      <strong class="${alert ? "alert" : ""}">${value}</strong><span class="hint">${hint}</span>`;
    return target
      ? `<button type="button" class="panel kpi" data-go="${target}" data-preset="${preset}">${inner}</button>`
      : `<div class="panel kpi">${inner}</div>`;
  }).join("")}</section>`;

  const segments = [["Em uso", ocup, "#007e74"], ["Disponível", disp, "#35b558"],
    ["Bloqueado", bloq, "#bd3838"], ["Manutenção", manut, "#e39a2d"]];
  const R = 70, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = segments.map(([label, v, color]) => {
    const frac = total ? v / total : 0;
    const arc = `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${color}" stroke-width="26"
      stroke-dasharray="${frac * C} ${C}" stroke-dashoffset="${-offset * C}"/>`;
    offset += frac;
    return arc;
  }).join("");
  const donut = `<article class="panel"><h2>Ocupação dos armários</h2><div class="donut-wrap">
    <div class="donut"><svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="Ocupação de ${pct}%">
      <circle cx="90" cy="90" r="${R}" fill="none" stroke="#e7efed" stroke-width="26"/>${arcs}</svg>
      <div class="center"><div><strong>${pct}%</strong><span>ocupação</span></div></div></div>
    <div class="legend"><ul>${segments.map(([label, v, color]) =>
      `<li><span class="sw" style="background:${color}"></span>${label}
       <span class="v">${v}</span><span class="p">${total ? Math.round((v / total) * 100) : 0}%</span></li>`).join("")}
      <li style="border-top:1px solid var(--line);padding-top:10px"><span class="sw"></span><b>Total</b>
       <span class="v">${total}</span><span class="p"></span></li></ul></div></div></article>`;

  const lastMovs = `<article class="panel"><h2>Últimas movimentações</h2>
    ${state.movimentacoes.length ? state.movimentacoes.slice(0, 5).map((m) =>
      `<p style="margin:0 0 12px"><b>${esc(m.tipo)}</b> · Armário ${esc(m.armario)}
       <span class="sub muted" style="display:block">${fmtDateTime(m.data)} · ${esc(m.novo || m.anterior || "—")}</span></p>`).join("")
      : '<p class="muted">Nenhuma movimentação registrada ainda. Entregas, devoluções e confirmações aparecem aqui.</p>'}
    <button class="btn secondary small" data-go="movimentacoes">Ver histórico completo</button></article>`;

  return `<div class="grid">${alerts}${kpis}
    <section class="grid cols-2">${donut}${bars("Distribuição por local", countBy(a, "local"))}</section>
    <section class="grid cols-3">
      ${bars("Por empresa", countBy(a, "empresa"), "#00a08f")}
      ${bars("Confirmações de uso", [["Vencidas", overdue.length], ["Vencem em até 30 dias", dueSoon.length],
        ["Em dia", a.filter((x) => x.status === "Em uso" && (daysUntil(x.proximaConfirmacao) ?? -1) > 30).length],
        ["Sem data (em uso)", a.filter((x) => x.status === "Em uso" && !x.proximaConfirmacao).length]], "#ad6900")}
      ${lastMovs}
    </section></div>`;
}

/* ---------- armários / consulta ---------- */
function filteredArmarios(withSituacao) {
  return sortRows(state.armarios.filter((a) => {
    if (!matchQ(a, filters.q)) return false;
    if (filters.local && a.local !== filters.local) return false;
    if (filters.status && a.status !== filters.status) return false;
    if (withSituacao) {
      if (filters.empresa && a.empresa !== filters.empresa) return false;
      const s = filters.situacao;
      if (s === "vencidas" && !isOverdue(a)) return false;
      if (s === "vencem-30" && !isDueSoon(a)) return false;
      if (s === "pendencias" && !isPending(a)) return false;
      if (s === "sem-responsavel" && a.nome) return false;
      if (s === "bloqueio-manutencao" && !["Bloqueado", "Manutenção"].includes(a.status)) return false;
    }
    return true;
  }), withSituacao && filters.situacao.startsWith("venc") ? "proximaConfirmacao" : filters.sort);
}
function viewArmarios() {
  const rows = filteredArmarios(false);
  return `<section class="panel">${filterToolbar(`<select id="f-sort" aria-label="Ordenar por">
      ${[["identificacao", "Ordenar: armário"], ["local", "Ordenar: local"], ["nome", "Ordenar: responsável"],
        ["empresa", "Ordenar: empresa"], ["proximaConfirmacao", "Ordenar: confirmação"]]
        .map(([v, l]) => `<option value="${v}"${v === filters.sort ? " selected" : ""}>${l}</option>`).join("")}
    </select>`)}
    <p class="muted" style="margin:0 0 12px"><b style="color:var(--text)">${rows.length}</b> armário(s)</p>
    <div id="rows">${armarioRowsHtml(rows, true)}</div></section>`;
}
function viewConsulta() {
  const rows = filteredArmarios(true);
  const empresas = uniq(state.armarios.map((a) => a.empresa));
  return `<section class="panel">${filterToolbar(`
      <select id="f-empresa" aria-label="Filtrar por empresa"><option value="">Todas as empresas</option>
        ${empresas.map((e) => `<option${e === filters.empresa ? " selected" : ""}>${esc(e)}</option>`).join("")}</select>
      <select id="f-situacao" aria-label="Filtrar por situação">
        ${[["", "Todas as situações"], ["vencidas", "Confirmação vencida"], ["vencem-30", "Confirmação em até 30 dias"],
          ["pendencias", "Informações pendentes"], ["sem-responsavel", "Sem responsável"],
          ["bloqueio-manutencao", "Bloqueado / manutenção"]]
          .map(([v, l]) => `<option value="${v}"${v === filters.situacao ? " selected" : ""}>${l}</option>`).join("")}
      </select>`)}
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:16px">
      <span class="muted"><b style="color:var(--text)">${rows.length}</b> armário(s) no resultado</span>
      <span style="margin-left:auto;display:flex;gap:8px">
        <button class="btn secondary small" id="expXlsx" ${rows.length ? "" : "disabled"}>⬇ Exportar Excel</button>
        <button class="btn secondary small" id="expCsv" ${rows.length ? "" : "disabled"}>⬇ CSV</button>
      </span></div>
    <div id="rows">${armarioRowsHtml(rows, false)}</div></section>`;
}

/* ---------- colaboradores + lista de espera ---------- */
function colaboradoresList() {
  const map = new Map();
  state.armarios.filter((a) => a.nome).forEach((a) => {
    const k = norm(a.matricula || a.email || a.nome);
    map.set(k, [...(map.get(k) || []), a]);
  });
  return [...map.values()].map((xs) => ({ ...xs[0], armarios: xs }))
    .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
}
function viewColaboradores() {
  const list = colaboradoresList();
  const rows = list.filter((x) =>
    (!filters.colabQ || norm(`${x.nome} ${x.matricula} ${x.empresa}`).includes(norm(filters.colabQ))) &&
    (!filters.colabF || (filters.colabF === "multi" ? x.armarios.length > 1 : !x.matricula)));
  const multi = list.filter((x) => x.armarios.length > 1).length;
  const disponiveis = state.armarios.filter((a) => a.status === "Disponível").length;
  const table = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Nome</th><th>Matrícula</th>
    <th>Empresa</th><th>Contato</th><th>Armário(s)</th><th>Situação</th></tr></thead><tbody>
    ${rows.map((x) => `<tr><td style="font-weight:600">${esc(x.nome)}</td><td>${esc(x.matricula || "—")}</td>
      <td>${esc(x.empresa || "—")}</td>
      <td>${esc(x.email || "—")}${x.telefone ? `<span class="sub">${esc(x.telefone)}</span>` : ""}</td>
      <td>${x.armarios.map((a) => `${esc(a.identificacao)} (${esc(a.local)})`).join(", ")}</td>
      <td>${x.armarios.length > 1 ? `<span class="pill red">${x.armarios.length} armários</span>`
        : '<span class="pill green">Vinculado</span>'}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="cards-mobile">${rows.map((x) => `<article class="m-card">
      <div class="head"><b>${esc(x.nome)}</b>
      ${x.armarios.length > 1 ? `<span class="pill red">${x.armarios.length} armários</span>` : ""}</div>
      <p class="muted" style="margin:6px 0">${esc(x.matricula || "Sem matrícula")} · ${esc(x.empresa || "Empresa não informada")}</p>
      <p style="margin:0">Armário(s): ${x.armarios.map((a) => `${esc(a.identificacao)} (${esc(a.local)})`).join(", ")}</p>
    </article>`).join("")}</div>`
    : '<p class="empty">Nenhum colaborador encontrado.</p>';

  const espera = state.listaEspera.length ? state.listaEspera.map((p) => `<div class="alert-row" style="border-color:#edf2f1">
      <span class="avatar" style="background:var(--accent-tint);color:var(--accent);box-shadow:none">${p.fila}</span>
      <div style="flex:1;min-width:180px"><b>${esc(p.nome)}</b>
        <span class="sub muted" style="display:block">${esc([p.matricula, p.empresa, p.email, p.telefone].filter(Boolean).join(" · ") || "Sem contato informado")}${p.observacao ? " — " + esc(p.observacao) : ""}</span></div>
      <button class="btn primary small" data-promote="${p.id}" ${disponiveis ? "" : "disabled"}>Entregar armário</button>
      <button class="btn secondary small" data-espera-edit="${p.id}">✎</button>
      <button class="btn danger small" data-espera-del="${p.id}" aria-label="Remover ${esc(p.nome)} da lista de espera">🗑</button>
    </div>`).join("")
    : '<p class="empty">Ninguém aguardando armário no momento.</p>';

  return `<div class="grid">
    <section class="panel"><div class="toolbar">
      <input class="grow" type="search" id="c-q" aria-label="Pesquisar colaborador"
        placeholder="Pesquisar nome, matrícula ou empresa" value="${esc(filters.colabQ)}">
      <select id="c-f" aria-label="Filtrar colaboradores">
        <option value="">Todos (${list.length})</option>
        <option value="multi"${filters.colabF === "multi" ? " selected" : ""}>Mais de um armário (${multi})</option>
        <option value="sem"${filters.colabF === "sem" ? " selected" : ""}>Sem matrícula</option>
      </select>
      <button class="btn primary" id="newColab">+ Colaborador</button></div>
      <div id="colabRows">${table}</div></section>
    <section class="panel" aria-label="Lista de espera">
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:8px">
        <h2 style="margin:0">Lista de espera</h2>
        <span class="pill teal">${state.listaEspera.length} pessoa(s)</span>
        <span class="muted">${disponiveis} armário(s) disponível(is) agora</span>
        <button class="btn secondary small" id="newEspera" style="margin-left:auto">+ Adicionar à espera</button>
      </div>${espera}</section></div>`;
}

/* ---------- movimentações ---------- */
function viewMovimentacoes() {
  const rows = state.movimentacoes.filter((m) => !filters.movQ ||
    norm([m.tipo, m.armario, m.anterior, m.novo, m.matricula, m.justificativa].join(" ")).includes(norm(filters.movQ)));
  const body = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Tipo</th>
    <th>Armário</th><th>Anterior → Novo</th><th>Justificativa</th></tr></thead><tbody>
    ${rows.map((m) => `<tr><td style="white-space:nowrap">${fmtDateTime(m.data)}</td>
      <td><b>${esc(m.tipo)}</b></td><td>${esc(m.armario)}</td>
      <td>${esc(m.anterior || "—")} → ${esc(m.novo || "—")}
        ${m.matricula ? `<span class="sub">Matrícula ${esc(m.matricula)}</span>` : ""}</td>
      <td>${esc(m.justificativa || "—")}${m.observacoes ? `<span class="sub">${esc(m.observacoes)}</span>` : ""}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="cards-mobile">${rows.map((m) => `<article class="m-card">
      <b>${esc(m.tipo)}</b> · Armário ${esc(m.armario)}
      <p class="muted" style="margin:6px 0">${fmtDateTime(m.data)}</p>
      <p style="margin:0">${esc(m.anterior || "—")} → ${esc(m.novo || "—")}</p>
      <p class="muted" style="margin:6px 0 0">${esc(m.justificativa || "")}</p></article>`).join("")}</div>`
    : '<p class="empty">Nenhuma movimentação registrada ainda.</p>';
  return `<section class="panel"><div class="toolbar">
      <input class="grow" type="search" id="m-q" aria-label="Pesquisar movimentação"
        placeholder="Pesquisar tipo, armário, nome ou justificativa" value="${esc(filters.movQ)}">
      <button class="btn primary" id="newMov">+ Nova movimentação</button></div>
    <div id="movRows">${body}</div></section>`;
}
function registerMovement(tipo, armario, dados, justificativa, observacoes) {
  const anterior = armario.nome;
  if (tipo === "Entrega de armário") {
    if (armario.status !== "Disponível") throw new Error(`Somente armário disponível pode ser entregue. Este está "${armario.status}".`);
    if (!dados.nome) throw new Error("Informe o novo responsável para a entrega.");
    Object.assign(armario, { status: "Em uso", nome: dados.nome, matricula: dados.matricula || "",
      email: dados.email || "", telefone: dados.telefone || "", empresa: dados.empresa || "",
      dataEntrega: today(), proximaConfirmacao: plusMonths(today(), 6) });
  } else if (tipo === "Devolução de armário") {
    Object.assign(armario, { status: "Disponível", nome: "", email: "", telefone: "", matricula: "",
      empresa: "", dataEntrega: "", proximaConfirmacao: "" });
  } else if (tipo === "Transferência de armário" || tipo === "Troca de responsável") {
    if (!dados.nome) throw new Error("Informe o novo responsável.");
    Object.assign(armario, { status: "Em uso", nome: dados.nome,
      matricula: dados.matricula || armario.matricula, email: dados.email || armario.email,
      telefone: dados.telefone || armario.telefone, empresa: dados.empresa || armario.empresa,
      dataEntrega: today(), proximaConfirmacao: plusMonths(today(), 6) });
  } else if (tipo === "Bloqueio") armario.status = "Bloqueado";
  else if (tipo === "Desbloqueio") armario.status = armario.nome ? "Em uso" : "Disponível";
  else if (tipo === "Manutenção") armario.status = "Manutenção";
  else if (tipo === "Confirmação de uso") {
    if (armario.status !== "Em uso") throw new Error("Confirmação de uso vale apenas para armário em uso.");
    armario.proximaConfirmacao = plusMonths(today(), 6);
  }
  if (observacoes) armario.observacoes = observacoes;
  state.movimentacoes.unshift({ id: nextId(state.movimentacoes), data: new Date().toISOString(), tipo,
    armarioId: armario.id, armario: armario.identificacao, anterior, novo: armario.nome,
    matricula: armario.matricula, usuario: "Administrador", justificativa, observacoes: observacoes || "" });
  state.demo = false;
  save();
}

/* ---------- formulários ---------- */
function validateArmario(a, ignoreId) {
  if (!a.identificacao) throw new Error("Identificação é obrigatória.");
  if (!a.local) throw new Error("Local é obrigatório.");
  if (!emailOk(a.email)) throw new Error("E-mail inválido. Confira o endereço informado.");
  if (a.status === "Em uso" && !a.nome) throw new Error("Armário em uso exige responsável. Informe o nome do colaborador.");
  const dup = state.armarios.find((x) => x.id !== ignoreId && norm(x.identificacao) === norm(a.identificacao));
  if (dup) throw new Error(`Já existe armário com a identificação ${a.identificacao}.`);
}
function armarioForm(a) {
  const v = a || Object.fromEntries(FIELDS.map((f) => [f, f === "status" ? "Disponível" : ""]));
  const locais = uniq(state.armarios.map((x) => x.local));
  openModal(a ? `Editar armário ${a.identificacao}` : "Novo armário", `
    <form id="armarioForm"><div class="form-grid">
      ${field("Identificação *", input("identificacao", v.identificacao, "required maxlength=60"))}
      ${field("Local *", `<input name="local" value="${esc(v.local)}" required maxlength="120" list="locais">
        <datalist id="locais">${locais.map((l) => `<option value="${esc(l)}">`).join("")}</datalist>`)}
      ${field("Responsável", input("nome", v.nome, "maxlength=200"))}
      ${field("Matrícula", input("matricula", v.matricula, "maxlength=60"))}
      ${field("E-mail", input("email", v.email, 'type="email" maxlength=200'))}
      ${field("Telefone", input("telefone", v.telefone, "maxlength=60"))}
      ${field("Empresa", input("empresa", v.empresa, "maxlength=120"))}
      ${field("Status", select("status", STATUSES, v.status))}
      ${field("Data de entrega", input("dataEntrega", v.dataEntrega, 'type="date"'))}
      ${field("Próxima confirmação de uso", input("proximaConfirmacao", v.proximaConfirmacao, 'type="date"'))}
      ${field("Prédio", input("predio", v.predio, "maxlength=120"))}
      ${field("Andar", input("andar", v.andar, "maxlength=60"))}
      ${field("Setor", input("setor", v.setor, "maxlength=120"))}
      ${field("Tipo", input("tipo", v.tipo, "maxlength=80"))}
      ${field("Observações", `<textarea name="observacoes" rows="3" maxlength="1000">${esc(v.observacoes)}</textarea>`, true)}
    </div>
    <div class="modal-foot"><button type="button" class="btn secondary" id="cancelBtn">Cancelar</button>
    <button type="submit" class="btn primary">Salvar</button></div></form>`);
  $("#cancelBtn").addEventListener("click", closeModal);
  $("#armarioForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const data = formData(e.target);
    try {
      validateArmario(data, a ? a.id : null);
      if (a) Object.assign(a, data);
      else state.armarios.push({ id: nextId(state.armarios), ...data });
      state.demo = false; save(); closeModal(); render();
      toast(a ? "Armário atualizado." : "Armário cadastrado.");
    } catch (err) { showFormError(e.target, err.message); }
  });
}
function movementForm(armarioId) {
  const options = sortRows(state.armarios, "identificacao")
    .map((a) => [String(a.id), `${a.identificacao} · ${a.local} · ${a.status}${a.nome ? " · " + a.nome : ""}`]);
  openModal("Nova movimentação", `
    <form id="movForm"><div class="form-grid">
      ${field("Tipo de movimentação", select("tipo", MOV_TYPES, "Entrega de armário"))}
      ${field("Armário", select("armarioId", options, String(armarioId || (options[0] || [""])[0])))}
      ${field("Novo responsável", input("nome", "", "maxlength=200"))}
      ${field("Matrícula", input("matricula", "", "maxlength=60"))}
      ${field("E-mail", input("email", "", 'type="email" maxlength=200'))}
      ${field("Telefone", input("telefone", "", "maxlength=60"))}
      ${field("Empresa", input("empresa", "", "maxlength=120"))}
      <span></span>
      ${field("Justificativa *", input("justificativa", "", "required maxlength=500"), true)}
      ${field("Observações", `<textarea name="observacoes" rows="3" maxlength="1000"></textarea>`, true)}
    </div>
    <p class="note" style="margin-top:14px">Entrega, transferência e troca de responsável pedem o novo
      responsável. A confirmação de uso reagenda a próxima para daqui a 6 meses.</p>
    <div class="modal-foot"><button type="button" class="btn secondary" id="cancelBtn">Cancelar</button>
    <button type="submit" class="btn primary">Registrar</button></div></form>`);
  $("#cancelBtn").addEventListener("click", closeModal);
  $("#movForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const armario = state.armarios.find((x) => x.id === Number(d.armarioId));
    try {
      if (!armario) throw new Error("Armário não encontrado.");
      if (!emailOk(d.email)) throw new Error("E-mail inválido. Confira o endereço informado.");
      if (!d.justificativa) throw new Error("Justificativa é obrigatória.");
      registerMovement(d.tipo, armario, d, d.justificativa, d.observacoes);
      closeModal(); render(); toast("Movimentação registrada.");
    } catch (err) { showFormError(e.target, err.message); }
  });
}
function esperaForm(p) {
  const v = p || { nome: "", email: "", telefone: "", matricula: "", empresa: "",
    fila: state.listaEspera.length + 1, observacao: "" };
  openModal(p ? "Editar lista de espera" : "Adicionar à lista de espera", `
    <form id="esperaForm"><div class="form-grid">
      ${field("Nome *", input("nome", v.nome, "required maxlength=200"))}
      ${field("Posição na fila", input("fila", v.fila, 'type="number" min="1" max="999" required'))}
      ${field("Matrícula", input("matricula", v.matricula, "maxlength=60"))}
      ${field("Empresa", input("empresa", v.empresa, "maxlength=120"))}
      ${field("E-mail", input("email", v.email, 'type="email" maxlength=200'))}
      ${field("Telefone", input("telefone", v.telefone, "maxlength=60"))}
      ${field("Observação", input("observacao", v.observacao, "maxlength=500"), true)}
    </div>
    <div class="modal-foot"><button type="button" class="btn secondary" id="cancelBtn">Cancelar</button>
    <button type="submit" class="btn primary">Salvar</button></div></form>`);
  $("#cancelBtn").addEventListener("click", closeModal);
  $("#esperaForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const d = formData(e.target);
    try {
      if (!d.nome) throw new Error("Nome é obrigatório.");
      if (!emailOk(d.email)) throw new Error("E-mail inválido. Confira o endereço informado.");
      d.fila = Math.max(1, Math.min(999, Number(d.fila) || 1));
      if (p) Object.assign(p, d);
      else state.listaEspera.push({ id: nextId(state.listaEspera), ...d });
      state.listaEspera.sort((x, y) => x.fila - y.fila || x.id - y.id);
      state.demo = false; save(); closeModal(); render(); toast("Lista de espera atualizada.");
    } catch (err) { showFormError(e.target, err.message); }
  });
}
function promoteForm(p) {
  const disponiveis = sortRows(state.armarios.filter((a) => a.status === "Disponível"), "identificacao");
  openModal(`Entregar armário para ${p.nome}`, `
    <form id="promoteForm"><div class="form-grid">
      ${field("Armário disponível", select("armarioId",
        disponiveis.map((a) => [String(a.id), `${a.identificacao} · ${a.local}`]),
        String((disponiveis[0] || {}).id || "")), true)}
    </div>
    <p class="note" style="margin-top:14px">A entrega registra a movimentação, agenda a confirmação
      de uso para daqui a 6 meses e retira a pessoa da lista de espera.</p>
    <div class="modal-foot"><button type="button" class="btn secondary" id="cancelBtn">Cancelar</button>
    <button type="submit" class="btn primary" ${disponiveis.length ? "" : "disabled"}>Entregar</button></div></form>`);
  $("#cancelBtn").addEventListener("click", closeModal);
  $("#promoteForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const armario = state.armarios.find((x) => x.id === Number(formData(e.target).armarioId));
    try {
      registerMovement("Entrega de armário", armario, p, "Atendimento pela lista de espera", p.observacao);
      state.listaEspera = state.listaEspera.filter((x) => x.id !== p.id);
      save(); closeModal(); render(); toast("Armário entregue e pessoa retirada da lista de espera.");
    } catch (err) { showFormError(e.target, err.message); }
  });
}
function colabForm() {
  const disponiveis = sortRows(state.armarios.filter((a) => a.status === "Disponível"), "identificacao");
  openModal("Novo colaborador", `
    <form id="colabForm"><div class="form-grid">
      ${field("Nome *", input("nome", "", "required maxlength=200"))}
      ${field("Matrícula", input("matricula", "", "maxlength=60"))}
      ${field("E-mail", input("email", "", 'type="email" maxlength=200'))}
      ${field("Telefone", input("telefone", "", "maxlength=60"))}
      ${field("Empresa", input("empresa", "", "maxlength=120"))}
      ${field("Armário disponível", select("armarioId",
        disponiveis.map((a) => [String(a.id), `${a.identificacao} · ${a.local}`]),
        String((disponiveis[0] || {}).id || "")))}
    </div>
    <p class="note" style="margin-top:14px">O colaborador entra vinculado ao armário escolhido,
      com entrega registrada nas movimentações. Sem armário disponível, use a lista de espera.</p>
    <div class="modal-foot"><button type="button" class="btn secondary" id="cancelBtn">Cancelar</button>
    <button type="submit" class="btn primary" ${disponiveis.length ? "" : "disabled"}>Salvar</button></div></form>`);
  $("#cancelBtn").addEventListener("click", closeModal);
  $("#colabForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const armario = state.armarios.find((x) => x.id === Number(d.armarioId));
    try {
      if (!d.nome) throw new Error("Nome é obrigatório.");
      if (!emailOk(d.email)) throw new Error("E-mail inválido. Confira o endereço informado.");
      registerMovement("Entrega de armário", armario, d, "Cadastro de colaborador", "");
      closeModal(); render(); toast("Colaborador vinculado ao armário.");
    } catch (err) { showFormError(e.target, err.message); }
  });
}

/* ---------- importação / exportação ---------- */
const exportRows = (rows) => rows.map((a) =>
  Object.fromEntries(EXPORT_COLS.map(([label, k]) => [label, a[k] || ""])));
function exportXlsx(rows, withMovs) {
  if (typeof XLSX === "undefined") { toast("Biblioteca de Excel não carregou. Verifique a internet ou exporte em CSV.", true); return; }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exportRows(rows)), "Base dos Armários");
  if (withMovs) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(state.movimentacoes.map((m) => ({
      Data: fmtDateTime(m.data), Tipo: m.tipo, Armário: m.armario, Anterior: m.anterior, Novo: m.novo,
      Matrícula: m.matricula, Operador: m.usuario, Justificativa: m.justificativa, Observações: m.observacoes,
    }))), "Movimentações");
  }
  XLSX.writeFile(wb, "Gestao_Armarios_Atualizada.xlsx");
}
function exportCsv(rows) {
  const cols = EXPORT_COLS.map(([label]) => label);
  const data = exportRows(rows);
  const csv = [cols.join(";"),
    ...data.map((r) => cols.map((c) => `"${String(r[c] ?? "").replaceAll('"', '""')}"`).join(";"))].join("\n");
  download("\ufeff" + csv, "Gestao_Armarios.csv", "text/csv;charset=utf-8");
}
const COLUMN_ALIASES = {
  identificacao: ["numero armario", "identificacao", "armario", "numero"],
  local: ["local"], nome: ["nome", "responsavel", "colaborador"],
  email: ["e-mail", "email"], telefone: ["telefone", "celular"],
  matricula: ["matricula"], empresa: ["empresa"], status: ["status", "situacao"],
  dataEntrega: ["data entrega chaves", "data entrega", "data de entrega"],
  proximaConfirmacao: ["proxima confirmacao de uso", "proxima confirmacao", "confirmacao de uso"],
  predio: ["predio"], andar: ["andar"], setor: ["setor"], tipo: ["tipo"],
  observacoes: ["observacoes", "observacao"],
};
function normalizeDate(v) {
  if (v === null || v === undefined || v === "") return "";
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return s;
}
function rowToArmario(row) {
  const byNorm = {};
  Object.entries(row).forEach(([k, v]) => { byNorm[norm(k)] = v; });
  const out = Object.fromEntries(FIELDS.map((f) => [f, ""]));
  Object.entries(COLUMN_ALIASES).forEach(([fieldName, aliases]) => {
    const hit = aliases.map((a) => byNorm[a]).find((v) => v !== undefined && v !== null && v !== "");
    if (hit !== undefined) out[fieldName] = String(hit).trim();
  });
  out.dataEntrega = normalizeDate(out.dataEntrega);
  out.proximaConfirmacao = normalizeDate(out.proximaConfirmacao);
  const status = STATUSES.find((s) => norm(s) === norm(out.status));
  out.status = status || (out.nome ? "Em uso" : "Disponível");
  return out;
}
function parseCsv(text) {
  const lines = text.replace(/^\ufeff/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ";" : ",";
  const split = (line) => {
    const cells = []; let cur = ""; let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') quoted = false;
        else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === sep) { cells.push(cur); cur = ""; }
      else cur += c;
    }
    cells.push(cur);
    return cells;
  };
  const head = split(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = split(line);
    return Object.fromEntries(head.map((h, i) => [h.trim(), (cells[i] || "").trim()]));
  });
}
let importPreview = null;
async function readImportFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith(".json")) {
    const parsed = JSON.parse(await file.text());
    if (!parsed || !Array.isArray(parsed.armarios)) throw new Error("JSON sem a lista de armários esperada.");
    return { kind: "backup", data: parsed };
  }
  if (name.endsWith(".csv")) return { kind: "rows", rows: parseCsv(await file.text()).map(rowToArmario) };
  if (typeof XLSX === "undefined") throw new Error("Biblioteca de Excel não carregou. Verifique a internet e tente de novo.");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  return { kind: "rows", rows: rows.map(rowToArmario) };
}
function viewImportacao() {
  const preview = importPreview ? (() => {
    const existing = new Set(state.armarios.map((a) => norm(a.identificacao)));
    const seen = new Set(); let dups = 0, invalid = 0, dupFile = 0;
    importPreview.rows.forEach((r) => {
      if (!r.identificacao || !r.local || !emailOk(r.email) || (r.status === "Em uso" && !r.nome)) invalid++;
      else if (seen.has(norm(r.identificacao))) dupFile++;
      else if (existing.has(norm(r.identificacao))) dups++;
      seen.add(norm(r.identificacao));
    });
    return `<div class="note" style="margin-top:16px">
      <b>Prévia da importação</b> — ${importPreview.rows.length} linha(s) lida(s):
      ${importPreview.rows.length - dups - invalid - dupFile} nova(s), ${dups} já existente(s),
      ${dupFile} duplicada(s) no arquivo, ${invalid} inválida(s).
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="btn primary small" id="impNew">Importar somente novos</button>
        <button class="btn secondary small" id="impUpdate">Importar e atualizar existentes</button>
        <button class="btn secondary small" id="impCancel">Cancelar</button>
      </div></div>`;
  })() : "";
  return `<div class="grid cols-2">
    <section class="panel"><h2>⇧ Importar planilha ou backup</h2>
      <div class="drop">
        <p style="font-size:32px;margin:0">▦</p>
        <p>Selecione um arquivo <b>Excel (.xlsx/.xls)</b>, <b>CSV</b> ou <b>backup JSON</b>.<br>
        <span class="muted">A base é carregada só neste navegador — nada é enviado para o GitHub.</span></p>
        <button class="btn primary" id="pickFile">Selecionar arquivo</button>
        <input type="file" id="fileInput" accept=".xlsx,.xls,.csv,.json" hidden aria-label="Arquivo para importar">
      </div>${preview}
      <p class="muted" style="font-size:14px">Colunas reconhecidas: ${EXPORT_COLS.map(([l]) => esc(l)).join(", ")}.</p>
    </section>
    <section class="panel"><h2>⬇ Exportar dados</h2>
      <p class="muted">${state.armarios.length} armário(s) e ${state.movimentacoes.length} movimentação(ões) na base atual.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn primary" id="expAllXlsx">Exportar Excel</button>
        <button class="btn secondary" id="expAllCsv">Exportar CSV</button>
        <button class="btn secondary" id="expTemplate">Baixar modelo de planilha</button>
      </div>
      <div class="note" style="margin-top:16px">O Excel exportado usa as mesmas colunas da planilha
        original e pode ser reimportado aqui. Guarde os arquivos exportados em local seguro:
        eles contêm dados pessoais dos colaboradores.</div>
    </section></div>`;
}
function applyImport(mode) {
  if (!importPreview) return;
  const byKey = new Map(state.armarios.map((a) => [norm(a.identificacao), a]));
  let inserted = 0, updated = 0, skipped = 0;
  importPreview.rows.forEach((row) => {
    try { validateArmario(row, (byKey.get(norm(row.identificacao)) || {}).id ?? null); }
    catch (e) {
      const existing = byKey.get(norm(row.identificacao));
      if (!(existing && mode === "atualizar" && row.identificacao && row.local)) { skipped++; return; }
    }
    const existing = byKey.get(norm(row.identificacao));
    if (existing) {
      if (mode === "atualizar") { Object.assign(existing, row); updated++; }
      else skipped++;
    } else {
      const created = { id: nextId(state.armarios), ...row };
      state.armarios.push(created);
      byKey.set(norm(row.identificacao), created);
      inserted++;
    }
  });
  importPreview = null;
  state.demo = false; save(); render();
  toast(`Importação concluída: ${inserted} novo(s), ${updated} atualizado(s), ${skipped} ignorado(s).`);
}

/* ---------- backup ---------- */
function viewBackup() {
  return `<div class="grid cols-2">
    <section class="panel"><h2>⬇ Backup completo</h2>
      <p class="muted">Salve armários, movimentações e lista de espera em um arquivo JSON.
        Guarde o arquivo em local seguro: ele contém dados pessoais dos colaboradores.</p>
      <button class="btn primary" id="doBackup">Baixar backup</button></section>
    <section class="panel"><h2>⇧ Restaurar backup</h2>
      <p class="muted">A restauração substitui toda a base atual pelo conteúdo do arquivo.
        Faça um backup antes, por segurança.</p>
      <button class="btn secondary" id="pickRestore">Selecionar backup JSON</button>
      <input type="file" id="restoreInput" accept=".json,application/json" hidden aria-label="Arquivo de backup JSON">
    </section>
    <section class="panel"><h2>↺ Começar do zero / demonstração</h2>
      <p class="muted">Apague a base deste navegador para começar vazia, ou volte aos dados
        de demonstração identificados.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn danger" id="clearBase">Apagar base e começar vazia</button>
        <button class="btn secondary" id="restoreDemo">Restaurar demonstração</button>
      </div></section>
    <section class="github-card"><h2>Versão para GitHub (GitHub Pages)</h2>
      <p>Este site é estático (HTML, CSS e JS) e pode ser publicado no GitHub Pages.
        Ele <b>não contém a base real nem dados pessoais</b> — apenas a demonstração identificada.
        Depois de publicar, cada pessoa importa sua planilha Excel ou backup JSON e os dados
        ficam salvos localmente no navegador (localStorage).</p>
      <p class="warn">Atenção: nunca envie ao repositório o backup JSON nem a planilha com nome,
        e-mail e telefone dos colaboradores — eles contêm dados pessoais.</p>
    </section></div>`;
}
function confirmAction(title, text, label, action) {
  openModal(title, `<p>${text}</p><div class="modal-foot">
    <button class="btn secondary" id="cancelBtn">Cancelar</button>
    <button class="btn danger" id="confirmBtn">${label}</button></div>`);
  $("#cancelBtn").addEventListener("click", closeModal);
  $("#confirmBtn").addEventListener("click", () => { action(); closeModal(); render(); });
}
function restoreBackupData(parsed) {
  const armarios = parsed.armarios.map((a, i) => {
    const out = { id: i + 1 };
    FIELDS.forEach((f) => { out[f] = String(a[f] ?? ""); });
    if (!STATUSES.includes(out.status)) out.status = out.nome ? "Em uso" : "Disponível";
    return out;
  });
  const seen = new Set();
  armarios.forEach((a) => {
    if (!a.identificacao || !a.local) throw new Error("Backup com armário sem identificação ou local.");
    if (seen.has(norm(a.identificacao))) throw new Error(`Backup com identificação duplicada: ${a.identificacao}.`);
    seen.add(norm(a.identificacao));
  });
  state = {
    demo: false,
    armarios,
    movimentacoes: (Array.isArray(parsed.movimentacoes) ? parsed.movimentacoes : []).map((m, i) => ({
      id: i + 1, data: m.data || new Date().toISOString(), tipo: String(m.tipo || ""),
      armarioId: Number(m.armarioId) || 0, armario: String(m.armario || ""),
      anterior: String(m.anterior || ""), novo: String(m.novo || ""), matricula: String(m.matricula || ""),
      usuario: String(m.usuario || "Administrador"), justificativa: String(m.justificativa || ""),
      observacoes: String(m.observacoes || ""),
    })).sort((x, y) => String(y.data).localeCompare(String(x.data))),
    listaEspera: (Array.isArray(parsed.listaEspera) ? parsed.listaEspera : []).map((p, i) => ({
      id: i + 1, nome: String(p.nome || ""), email: String(p.email || ""), telefone: String(p.telefone || ""),
      matricula: String(p.matricula || ""), empresa: String(p.empresa || ""),
      fila: Number(p.fila) || i + 1, observacao: String(p.observacao || ""),
    })).filter((p) => p.nome),
  };
  save();
}

/* ---------- ligações por página ---------- */
const bind = {
  dashboard() {
    document.querySelectorAll("[data-go]").forEach((b) =>
      b.addEventListener("click", () => go(b.dataset.go, b.dataset.preset)));
    const see = $("#seeOverdue");
    if (see) see.addEventListener("click", () => go("consulta", "vencidas"));
    document.querySelectorAll("[data-confirm]").forEach((b) => b.addEventListener("click", () => {
      const a = state.armarios.find((x) => x.id === Number(b.dataset.confirm));
      try {
        registerMovement("Confirmação de uso", a, {}, "Confirmação de uso registrada no painel", "");
        render(); toast("Uso confirmado. Próxima confirmação reagendada para daqui a 6 meses.");
      } catch (e) { toast(e.message, true); }
    }));
    bindRowActions(document.getElementById("content"));
  },
  armarios() {
    bindFilterToolbar(() => { $("#rows").innerHTML = armarioRowsHtml(filteredArmarios(false), true); bindRowActions($("#rows")); });
    const sort = $("#f-sort");
    if (sort) sort.addEventListener("change", () => { filters.sort = sort.value; render(); });
    bindRowActions(document.getElementById("content"));
  },
  consulta() {
    bindFilterToolbar(() => render());
    const emp = $("#f-empresa");
    if (emp) emp.addEventListener("change", () => { filters.empresa = emp.value; render(); });
    const sit = $("#f-situacao");
    if (sit) sit.addEventListener("change", () => { filters.situacao = sit.value; render(); });
    const x = $("#expXlsx");
    if (x) x.addEventListener("click", () => { exportXlsx(filteredArmarios(true), false); toast("Excel do resultado exportado."); });
    const c = $("#expCsv");
    if (c) c.addEventListener("click", () => { exportCsv(filteredArmarios(true)); toast("CSV do resultado exportado."); });
    bindRowActions(document.getElementById("content"));
  },
  colaboradores() {
    const q = $("#c-q");
    q.addEventListener("input", () => {
      filters.colabQ = q.value;
      const pos = q.selectionStart;
      render();
      const again = $("#c-q"); again.focus(); again.setSelectionRange(pos, pos);
    });
    $("#c-f").addEventListener("change", (e) => { filters.colabF = e.target.value; render(); });
    $("#newColab").addEventListener("click", colabForm);
    $("#newEspera").addEventListener("click", () => esperaForm(null));
    document.querySelectorAll("[data-promote]").forEach((b) => b.addEventListener("click", () =>
      promoteForm(state.listaEspera.find((p) => p.id === Number(b.dataset.promote)))));
    document.querySelectorAll("[data-espera-edit]").forEach((b) => b.addEventListener("click", () =>
      esperaForm(state.listaEspera.find((p) => p.id === Number(b.dataset.esperaEdit)))));
    document.querySelectorAll("[data-espera-del]").forEach((b) => b.addEventListener("click", () => {
      state.listaEspera = state.listaEspera.filter((p) => p.id !== Number(b.dataset.esperaDel));
      state.demo = false; save(); render(); toast("Removido da lista de espera.");
    }));
  },
  movimentacoes() {
    const q = $("#m-q");
    q.addEventListener("input", () => {
      filters.movQ = q.value;
      const pos = q.selectionStart;
      render();
      const again = $("#m-q"); again.focus(); again.setSelectionRange(pos, pos);
    });
    $("#newMov").addEventListener("click", () => movementForm(null));
  },
  importacao() {
    const fileInput = $("#fileInput");
    $("#pickFile").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files[0];
      if (!file) return;
      try {
        const result = await readImportFile(file);
        if (result.kind === "backup") {
          confirmAction("Restaurar backup",
            `Substituir toda a base atual por este backup (${result.data.armarios.length} armário(s))? As alterações atuais serão perdidas.`,
            "Restaurar", () => { restoreBackupData(result.data); toast("Backup restaurado."); });
        } else {
          importPreview = result;
          render();
        }
      } catch (e) { toast(e.message || "Arquivo inválido.", true); }
      fileInput.value = "";
    });
    const impNew = $("#impNew");
    if (impNew) impNew.addEventListener("click", () => applyImport("novos"));
    const impUpdate = $("#impUpdate");
    if (impUpdate) impUpdate.addEventListener("click", () => applyImport("atualizar"));
    const impCancel = $("#impCancel");
    if (impCancel) impCancel.addEventListener("click", () => { importPreview = null; render(); });
    $("#expAllXlsx").addEventListener("click", () => { exportXlsx(state.armarios, true); toast("Excel exportado."); });
    $("#expAllCsv").addEventListener("click", () => { exportCsv(state.armarios); toast("CSV exportado."); });
    $("#expTemplate").addEventListener("click", () => {
      const cols = EXPORT_COLS.map(([l]) => l);
      download("\ufeff" + cols.join(";") + "\n", "Modelo_Gestao_Armarios.csv", "text/csv;charset=utf-8");
      toast("Modelo de planilha baixado (CSV).");
    });
  },
  backup() {
    $("#doBackup").addEventListener("click", () => {
      download(JSON.stringify({ armarios: state.armarios, movimentacoes: state.movimentacoes,
        listaEspera: state.listaEspera }, null, 2),
        `backup-gestao-armarios-${today()}.json`, "application/json");
      toast("Backup baixado. Guarde em local seguro.");
    });
    const restoreInput = $("#restoreInput");
    $("#pickRestore").addEventListener("click", () => restoreInput.click());
    restoreInput.addEventListener("change", async () => {
      const file = restoreInput.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || !Array.isArray(parsed.armarios)) throw new Error("Arquivo de backup inválido.");
        confirmAction("Restaurar backup",
          `Substituir toda a base atual por este backup (${parsed.armarios.length} armário(s))? As alterações atuais serão perdidas.`,
          "Restaurar", () => { restoreBackupData(parsed); toast("Backup restaurado."); });
      } catch (e) { toast(e.message || "Arquivo de backup inválido.", true); }
      restoreInput.value = "";
    });
    $("#clearBase").addEventListener("click", () =>
      confirmAction("Apagar base", "Apagar todos os armários, movimentações e a lista de espera deste navegador?",
        "Apagar tudo", () => {
          state = { demo: false, armarios: [], movimentacoes: [], listaEspera: [] };
          save(); toast("Base apagada. Importe sua planilha para começar.");
        }));
    $("#restoreDemo").addEventListener("click", () =>
      confirmAction("Restaurar demonstração", "Substituir a base atual pelos dados de demonstração?",
        "Restaurar", () => { state = demoData(); save(); toast("Demonstração restaurada."); }));
  },
};

save();
render();
