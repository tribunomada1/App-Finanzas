"use strict";

/* ---------- Datos ---------- */
const CLAVE = "mis-finanzas:movimientos:v1";
const FUENTES = ["Salario", "Nómada", "Extras"];
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const $ = id => document.getElementById(id);
const fmt = n => "$" + Math.round(n).toLocaleString("es-CO");
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const z = n => String(n).padStart(2, "0");
const nombreMes = k => { const [y, m] = k.split("-"); return MESES[+m - 1] + " " + y; };
const ahoraLocal = () => { const d = new Date(); return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };

let movs = cargar();
let mesActual = ahoraLocal().slice(0, 7);
let tipoHoja = "gasto";
let abierto = null;   // id del movimiento con el botón Borrar visible

function cargar() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; }
}
function guardarTodo() {
  try { localStorage.setItem(CLAVE, JSON.stringify(movs)); }
  catch { aviso("No se pudo guardar. Descarga un respaldo."); }
}
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const normFuente = s => {
  const k = (s || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return ({ salario: "Salario", trabajo: "Salario", nomada: "Nómada", proyecto: "Nómada", extras: "Extras", extra: "Extras" })[k] || (s || "").trim() || null;
};

/* ---------- Importar el archivo de los atajos (finanzas.csv) ---------- */
function monto(s) {
  s = String(s || "").replace(/[^\d.,\-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = parseFloat(s); return isNaN(n) ? null : Math.abs(n);
}
const MES_CORTO = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
function fechaISO(s) {
  const ok = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31) ? `${y}-${z(m)}-${z(d)}` : null;
  let r;
  if ((r = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/))) return ok(r[1], +r[2], +r[3]);
  if ((r = s.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) return ok(r[3].length == 2 ? "20" + r[3] : r[3], +r[2], +r[1]);
  if ((r = s.toLowerCase().match(/(\d{1,2})\s*(?:de\s+)?([a-záéíóú]{3})[a-záéíóú.]*\s*(?:de\s+|,\s*)?(\d{4})/))) {
    const m = MES_CORTO.indexOf(r[2].replace("é", "e").replace("set", "sep")) + 1;
    return m ? ok(r[3], m, +r[1]) : null;
  }
  return null;
}
function parsear(txt) {
  const out = [];
  for (const linea of txt.replace(/^﻿/, "").split(/\r\n|\r|\n/)) {
    if (!linea.trim()) continue;
    const p = linea.split(linea.includes(";") ? ";" : ",").map(x => x.trim());
    if (p.length < 3) continue;
    const m = monto(p[2]); if (m === null) continue;
    const f = fechaISO(p[0]); if (!f) continue;
    const gasto = /gast|egres/i.test(p[1]) || p[2].startsWith("-");
    const hm = p[0].match(/(\d{1,2}):(\d{2})/);
    const fecha = f + " " + (hm ? z(hm[1]) + ":" + hm[2] : "00:00");
    out.push(gasto
      ? { fecha, gasto: true, monto: m, concepto: (p[3] || "sin concepto").toLowerCase(), fuente: normFuente(p.slice(4).filter(Boolean).pop()) }
      : { fecha, gasto: false, monto: m, concepto: "", fuente: normFuente(p[3]) || "Otros" });
  }
  return out;
}
const firma = d => [d.fecha, d.gasto ? "G" : "I", d.monto, d.concepto, d.fuente].join("|");

/* ---------- Pintar ---------- */
function pintar() {
  const meses = [...new Set([...movs.map(d => d.fecha.slice(0, 7)), ahoraLocal().slice(0, 7)])].sort();
  if (!meses.includes(mesActual)) mesActual = meses[meses.length - 1];
  const i = meses.indexOf(mesActual);
  $("mesNombre").textContent = nombreMes(mesActual);
  $("mesPrev").disabled = i <= 0;
  $("mesNext").disabled = i >= meses.length - 1;
  $("mesPrev").onclick = () => { mesActual = meses[i - 1]; abierto = null; pintar(); };
  $("mesNext").onclick = () => { mesActual = meses[i + 1]; abierto = null; pintar(); };

  const sel = movs.filter(d => d.fecha.startsWith(mesActual)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ing = sel.filter(d => !d.gasto).reduce((a, d) => a + d.monto, 0);
  const gas = sel.filter(d => d.gasto).reduce((a, d) => a + d.monto, 0);
  const saldo = ing - gas;
  $("saldo").textContent = (saldo < 0 ? "−" : "") + fmt(Math.abs(saldo));
  $("saldo").className = "big num" + (saldo < 0 ? " out" : "");
  $("ing").textContent = fmt(ing);
  $("gas").textContent = fmt(gas);

  // Por fuente: lo que entró, lo que se gastó de ella y lo que queda
  const pf = Object.fromEntries(FUENTES.map(f => [f, { v: 0, g: 0 }]));
  let sinFuente = 0;
  for (const d of sel) {
    if (d.gasto && !d.fuente) { sinFuente += d.monto; continue; }
    const k = d.fuente || "Otros";
    pf[k] ??= { v: 0, g: 0 };
    pf[k][d.gasto ? "g" : "v"] += d.monto;
  }
  $("fuentes").innerHTML = Object.entries(pf).map(([k, { v, g }]) => {
    const q = v - g, pct = v ? Math.min(100, g / v * 100) : (g ? 100 : 0);
    return `<div class="row">
      <span class="cat"><b>${esc(k)}</b></span>
      <span class="num ${q < 0 ? "out" : ""}">Queda ${q < 0 ? "−" : ""}${fmt(Math.abs(q))}</span>
      <span class="muted sm num full">Entró <span class="in">${fmt(v)}</span> · Gastado <span class="out">${fmt(g)}</span>${v ? ` (${Math.round(g / v * 100)}%)` : ""}</span>
      <div class="track"><i style="width:${pct}%"></i></div></div>`;
  }).join("") + (sinFuente ? `<p class="muted sm vacio">Gastos sin fuente: <span class="num out">${fmt(sinFuente)}</span></p>` : "");

  // Gastos por concepto
  const pc = {};
  sel.filter(d => d.gasto).forEach(d => pc[d.concepto] = (pc[d.concepto] || 0) + d.monto);
  const cs = Object.entries(pc).sort((a, b) => b[1] - a[1]);
  $("conceptos").innerHTML = cs.length ? cs.map(([c, v]) => `<div class="row">
      <span class="cat">${esc(c)}</span>
      <span class="num out">${fmt(v)} <span class="muted sm">${Math.round(v / gas * 100)}%</span></span>
      <div class="track"><i style="width:${v / cs[0][1] * 100}%"></i></div></div>`).join("")
    : `<p class="vacio">Sin gastos este mes.</p>`;

  // Mes a mes (últimos 12)
  const pm = {};
  movs.forEach(d => { const k = d.fecha.slice(0, 7); pm[k] ??= { i: 0, g: 0 }; pm[k][d.gasto ? "g" : "i"] += d.monto; });
  const ks = Object.keys(pm).sort().reverse().slice(0, 12);
  const max = Math.max(1, ...ks.map(k => pm[k].i + pm[k].g));
  $("meses").innerHTML = ks.length ? ks.map(k => { const { i, g } = pm[k]; return `<div class="row">
      <span style="text-transform:capitalize">${nombreMes(k)}</span>
      <span class="num sm"><span class="in">+${fmt(i)}</span> · <span class="out">−${fmt(g)}</span></span>
      <div class="track"><i class="g" style="width:${i / max * 100}%"></i><i style="width:${g / max * 100}%"></i></div></div>`; }).join("")
    : `<p class="vacio">Todavía no hay movimientos.</p>`;

  // Movimientos
  $("movs").innerHTML = sel.length ? sel.map(d => {
    const [f, h] = d.fecha.split(" ");
    const [y, m, dd] = f.split("-");
    const titulo = d.gasto ? d.concepto : d.fuente;
    const sub = d.gasto ? (d.fuente ? "de " + d.fuente : "sin fuente") : "ingreso";
    return `<li>
      <button class="mov" data-id="${d.id}" aria-expanded="${abierto === d.id}">
        <span class="cat">${esc(titulo)}</span>
        <span class="num ${d.gasto ? "out" : "in"}">${d.gasto ? "−" : "+"}${fmt(d.monto)}</span>
        <span class="muted sm meta">${+dd} ${MES_CORTO[+m - 1]} · ${h} · ${esc(sub)}</span>
      </button>
      ${abierto === d.id ? `<div class="borrar-row"><button class="btn-borrar" data-borrar="${d.id}">Borrar</button><button class="btn-no" data-no>Cancelar</button></div>` : ""}
    </li>`;
  }).join("") : `<li class="vacio" style="border:0">Registra tu primer movimiento con los botones de abajo.</li>`;
}

$("movs").addEventListener("click", e => {
  const b = e.target.closest("[data-borrar]");
  if (b) {
    const idx = movs.findIndex(d => d.id === b.dataset.borrar);
    if (idx < 0) return;
    const [quitado] = movs.splice(idx, 1);
    abierto = null; guardarTodo(); pintar();
    aviso("Movimiento borrado", "Deshacer", () => { movs.push(quitado); guardarTodo(); pintar(); });
    return;
  }
  if (e.target.closest("[data-no]")) { abierto = null; pintar(); return; }
  const m = e.target.closest(".mov");
  if (m) { abierto = abierto === m.dataset.id ? null : m.dataset.id; pintar(); }
});

/* ---------- Hoja de registro ---------- */
const hoja = $("hoja");

function abrirHoja(tipo) {
  tipoHoja = tipo;
  const g = tipo === "gasto";
  $("hojaTitulo").textContent = g ? "Nuevo gasto" : "Nuevo ingreso";
  $("lblMonto").textContent = g ? "¿Cuánto gastaste?" : "¿Cuánto recibiste?";
  $("lblFuente").textContent = g ? "¿De dónde salió?" : "¿De dónde vino?";
  $("guardar").textContent = g ? "Guardar gasto" : "Guardar ingreso";
  $("guardar").classList.toggle("es-gasto", g);
  $("bloqueConcepto").hidden = !g;
  $("monto").value = "";
  $("concepto").value = "";
  $("fecha").value = ahoraLocal();
  $("fechaResumen").textContent = "ahora";
  hoja.querySelector("details").open = false;

  let ultima = null;
  try { ultima = localStorage.getItem("mis-finanzas:fuente:" + tipo); } catch {}
  const radio = hoja.querySelector(`input[name=fuente][value="${ultima || "Salario"}"]`);
  if (radio) radio.checked = true;

  // Conceptos más usados para tocar en vez de escribir
  const cuenta = {};
  movs.filter(d => d.gasto).forEach(d => cuenta[d.concepto] = (cuenta[d.concepto] || 0) + 1);
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  $("sugerencias").innerHTML = top.map(c => `<option value="${esc(c)}">`).join("");
  $("chipsConcepto").innerHTML = top.slice(0, 6).map(c => `<button type="button" class="chip">${esc(c)}</button>`).join("");

  if (!hoja.open) hoja.showModal();
  setTimeout(() => $("monto").focus(), 50);
}

$("chipsConcepto").addEventListener("click", e => {
  const c = e.target.closest(".chip"); if (c) { $("concepto").value = c.textContent; $("concepto").focus(); }
});
$("monto").addEventListener("input", e => {
  const dig = e.target.value.replace(/\D/g, "").replace(/^0+/, "");
  e.target.value = dig ? (+dig).toLocaleString("es-CO") : "";
});
$("fecha").addEventListener("change", e => {
  $("fechaResumen").textContent = e.target.value ? e.target.value.replace("T", " ") : "ahora";
});

$("form").addEventListener("submit", e => {
  e.preventDefault();
  const valor = +$("monto").value.replace(/\D/g, "");
  if (!valor) { $("monto").focus(); aviso("Escribe el monto"); return; }
  const g = tipoHoja === "gasto";
  const fuente = hoja.querySelector("input[name=fuente]:checked").value;
  const fecha = ($("fecha").value || ahoraLocal()).replace("T", " ");
  movs.push({ id: nuevoId(), origen: "app", fecha, gasto: g, monto: valor, concepto: g ? ($("concepto").value.trim().toLowerCase() || "gasto general") : "", fuente });
  try { localStorage.setItem("mis-finanzas:fuente:" + tipoHoja, fuente); } catch {}
  guardarTodo();
  mesActual = fecha.slice(0, 7);
  hoja.close();
  pintar();
  aviso(g ? "✅ Gasto registrado" : "✅ Ingreso registrado");
});

$("cerrar").addEventListener("click", () => hoja.close());
hoja.addEventListener("click", e => { if (e.target === hoja) hoja.close(); });
hoja.addEventListener("close", () => { if (location.hash) history.replaceState(null, "", location.pathname + location.search); });
$("btnGasto").addEventListener("click", () => abrirHoja("gasto"));
$("btnIngreso").addEventListener("click", () => abrirHoja("ingreso"));

/* ---------- Respaldo e importación ---------- */
$("btnExport").addEventListener("click", async () => {
  const lineas = [...movs].sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(d => [d.fecha, d.gasto ? "Gasto" : "Ingreso", d.monto, d.gasto ? d.concepto : d.fuente, d.gasto ? (d.fuente || "") : ""].join(";"));
  const nombre = `finanzas-respaldo-${ahoraLocal().slice(0, 10)}.csv`;
  const archivo = new File([lineas.join("\n") + "\n"], nombre, { type: "text/csv" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      await navigator.share({ files: [archivo], title: "Respaldo Mis Finanzas" });
      return;
    }
  } catch (err) { if (err.name === "AbortError") return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(archivo); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

// El archivo de los atajos es la fuente de verdad para lo que viene de ahí:
// cada vez que se carga, reemplaza lo importado antes (así también se reflejan los borrados con BORRAR).
// Lo que se registró dentro de la app se conserva.
$("fileImport").addEventListener("change", e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const delArchivo = parsear(String(r.result));
    if (!delArchivo.length) { aviso("No encontré movimientos en ese archivo"); return; }
    const firmas = new Set(delArchivo.map(firma));
    movs = movs.filter(d => d.origen === "app" || (d.origen !== "archivo" && !firmas.has(firma(d))));
    for (const d of delArchivo) movs.push({ id: nuevoId(), origen: "archivo", ...d });
    guardarTodo(); abierto = null; pintar();
    aviso(`Actualizado: ${delArchivo.length} movimientos del archivo`);
  };
  r.readAsText(f);
  e.target.value = "";
});

/* ---------- Avisos ---------- */
let tAviso;
function aviso(msg, accion, fn) {
  $("toastMsg").textContent = msg;
  const b = $("toastAccion");
  b.hidden = !accion;
  if (accion) { b.textContent = accion; b.onclick = () => { fn(); $("toast").hidden = true; }; }
  $("toast").hidden = false;
  clearTimeout(tAviso);
  tAviso = setTimeout(() => $("toast").hidden = true, accion ? 5000 : 2200);
}

/* ---------- Atajos de entrada: .../#gasto y .../#ingreso ---------- */
function revisarHash() {
  const h = location.hash.slice(1).toLowerCase();
  if (h === "gasto" || h === "ingreso") abrirHoja(h);
}
window.addEventListener("hashchange", revisarHash);

/* ---------- Color de la app ---------- */
(() => {
  let c = "verde";
  try { c = localStorage.getItem("mis-finanzas:color") || "verde"; } catch {}
  const r = document.querySelector(`#colores input[value="${c}"]`); if (r) r.checked = true;
  $("colores").addEventListener("change", e => {
    const v = e.target.value;
    if (v === "verde") delete document.documentElement.dataset.color; else document.documentElement.dataset.color = v;
    try { localStorage.setItem("mis-finanzas:color", v); } catch {}
    aviso("Color cambiado a " + e.target.closest("label").textContent.trim());
  });
})();

/* ---------- Arranque ---------- */
pintar();
revisarHash();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
