(function () {
  "use strict";

  const money = (value) =>
    new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(Number(value) || 0);
  const today = () => new Date().toISOString().slice(0, 10);
  const uid = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[char]));

  const defaultStore = {
    company: {
      name: "STIVE'S CREATIVE STUDIO",
      tradeName: "STIVE'S",
      nit: "291924247",
      address: "Retalhuleu, Guatemala",
      phone: "59843101",
      email: "stives.creative.studio75@gmail.com",
      logo: "",
      quotePrefix: "COT",
      invoicePrefix: "REC",
      nextQuote: 1,
      nextInvoice: 1,
      taxRate: 0
    },
    clients: [],
    catalog: [],
    quotes: [],
    invoices: [],
    inventory: [],
    expenses: [],
    activity: []
  };

  let store = structuredClone(defaultStore);
  let currentView = "dashboard";
  let searchTerm = "";

  function logoSvg(size = 52) {
    const logo = store.company?.logo;
    if (logo) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Logo">
        <rect width="100" height="100" rx="18" fill="#ffffff"/>
        <image href="${logo}" x="6" y="6" width="88" height="88" preserveAspectRatio="xMidYMid meet"/>
      </svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="STIVE'S">
      <rect width="100" height="100" rx="18" fill="#091124"/>
      <text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" fill="#c81e2b" font-family="Manrope, Arial, sans-serif" font-size="56" font-weight="800">S</text>
    </svg>`;
  }

  function refreshBrandLogo() {
    const el = document.getElementById("sidebarLogo");
    if (!el) return;
    if (store.company?.logo) {
      el.innerHTML = logoSvg(44);
      el.style.background = "#ffffff";
      el.style.padding = "0";
    } else {
      el.textContent = "S";
      el.style.background = "";
    }
  }

  async function loadStore() {
    try {
      if (window.stivesDesktop?.getStore) {
        const saved = await window.stivesDesktop.getStore();
        if (saved) store = mergeStore(saved);
      } else {
        const saved = localStorage.getItem("stives-store");
        if (saved) store = mergeStore(JSON.parse(saved));
      }
    } catch (error) {
      console.error("Error cargando datos:", error);
    }
  }

  function mergeStore(saved) {
    const merged = structuredClone(defaultStore);
    Object.keys(merged).forEach((key) => {
      if (Array.isArray(merged[key]) && Array.isArray(saved[key])) merged[key] = saved[key];
      if (key === "company" && saved.company) merged.company = { ...merged.company, ...saved.company };
    });
    // Migrar productos/servicios antiguos si existen
    if (!merged.catalog.length && (Array.isArray(saved.products) || Array.isArray(saved.services))) {
      const legacy = [...(saved.products || []), ...(saved.services || [])];
      merged.catalog = legacy.map((it) => ({
        id: it.id || uid("cat"),
        name: it.name || "",
        code: it.sku || it.code || "",
        price: Number(it.price || 0),
        unit: it.unit || "unidad"
      }));
    }
    return merged;
  }

  async function saveStore() {
    if (window.stivesDesktop?.setStore) await window.stivesDesktop.setStore(store);
    else localStorage.setItem("stives-store", JSON.stringify(store));
  }

  function addActivity(text, type = "registro") {
    store.activity.unshift({ id: uid("act"), text, type, date: new Date().toISOString() });
    store.activity = store.activity.slice(0, 30);
  }

  const nav = [
    ["dashboard", "▦", "Panel principal"],
    ["quotes", "▤", "Cotizaciones"],
    ["invoices", "▧", "Facturación"],
    ["clients", "♙", "Clientes"],
    ["catalog", "◇", "Productos y Servicios"],
    ["inventory", "▥", "Inventario"],
    ["expenses", "↗", "Gastos"],
    ["finances", "◉", "Finanzas y Reportes"],
    ["settings", "⚙", "Configuración"]
  ];

  function setSidebarOpen(open) {
    document.getElementById("sidebar")?.classList.toggle("open", open);
    document.getElementById("sidebarOverlay")?.classList.toggle("open", open);
  }

  function init() {
    document.getElementById("mainNav").innerHTML = nav
      .map(([id, icon, label]) =>
        `<button class="nav-item${id === currentView ? " active" : ""}" data-view="${id}"><span class="nav-icon">${icon}</span><span>${label}</span></button>`
      )
      .join("");
    document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium" }).format(new Date());

    document.getElementById("mainNav").addEventListener("click", (event) => {
      const button = event.target.closest("[data-view]");
      if (!button) return;
      currentView = button.dataset.view;
      searchTerm = "";
      renderNav();
      render();
      setSidebarOpen(false);
    });

    document.getElementById("menuButton").addEventListener("click", () => {
      const isOpen = document.getElementById("sidebar").classList.contains("open");
      setSidebarOpen(!isOpen);
    });
    document.getElementById("sidebarOverlay")?.addEventListener("click", () => setSidebarOpen(false));

    refreshBrandLogo();
    render();
  }

  function renderNav() {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === currentView));
  }

  function pageTitle() {
    return nav.find((item) => item[0] === currentView)?.[2] || "Panel principal";
  }

  function render() {
    document.getElementById("pageTitle").textContent = pageTitle();
    document.getElementById("sectionEyebrow").textContent =
      currentView === "dashboard" ? "GESTIÓN EMPRESARIAL" : "STIVE'S CREATIVE STUDIO";
    const renderers = {
      dashboard: renderDashboard,
      quotes: renderQuotes,
      invoices: renderInvoices,
      clients: () => renderCrud("clients", "Clientes", ["name", "phone", "email", "address"], ["Nombre", "Teléfono", "Correo", "Dirección"]),
      catalog: () => renderCrud("catalog", "Productos y Servicios", ["name", "code", "price", "unit"], ["Nombre", "Código", "Precio", "Unidad"]),
      inventory: renderInventory,
      expenses: renderExpenses,
      finances: renderFinances,
      settings: renderSettings
    };
    renderers[currentView]();
  }

  function metric(title, value, icon, change, tone) {
    return `<div class="card metric"><div class="metric-top"><span>${title}</span><span class="metric-icon" style="${tone ? `background:${tone}1c;color:${tone}` : ""}">${icon}</span></div><div class="metric-value">${value}</div><div class="metric-change">${change}</div></div>`;
  }

  function sumInvoicePaid() {
    return store.invoices.filter((item) => item.status === "Pagada").reduce((total, item) => total + Number(item.total || 0), 0);
  }

  function renderDashboard() {
    const sales = sumInvoicePaid();
    const expenses = store.expenses.reduce((total, item) => total + Number(item.amount || 0), 0);
    const pending = store.invoices.filter((item) => item.status !== "Pagada").reduce((total, item) => total + Number(item.total || 0), 0);
    const recent = [...store.invoices].slice(-5).reverse();
    document.getElementById("app").innerHTML = `
      <div class="grid grid-4">
        ${metric("Ventas cobradas", money(sales), "↗", `${store.invoices.length} facturas`, "#091124")}
        ${metric("Ingresos pendientes", money(pending), "◷", "Por cobrar", "#d97706")}
        ${metric("Gastos registrados", money(expenses), "↘", `${store.expenses.length} movimientos`, "#1d4ed8")}
        ${metric("Ganancia estimada", money(sales - expenses), "◆", "Cobrado menos gastos", "#c81e2b")}
      </div>
      <div class="grid grid-3" style="margin-top:18px">
        <div class="card chart-card" style="grid-column:span 2">
          <div class="card-header"><h3>Movimiento mensual</h3><span class="badge blue">Este año</span></div>
          ${renderMiniChart()}
        </div>
        <div class="card">
          <div class="card-header"><h3>Actividad reciente</h3></div>
          <div class="card-body activity">${renderActivity()}</div>
        </div>
      </div>
      <div class="card" style="margin-top:18px">
        <div class="card-header"><h3>Facturación reciente</h3><button class="secondary-button" data-go="invoices">Ver todas</button></div>
        ${recent.length ? tableHtml(["Factura", "Cliente", "Fecha", "Total", "Estado"], recent.map((item) => [
          item.number, getDocClientName(item), item.date, money(item.total),
          `<span class="badge ${item.status === "Pagada" ? "green" : "orange"}">${item.status}</span>`
        ])) : `<div class="empty">Aún no hay facturas registradas.</div>`}
      </div>`;
    bindGo();
  }

  function monthlyData() {
    const values = new Array(12).fill(0);
    store.invoices.forEach((item) => {
      if (item.status === "Pagada" && item.date) values[new Date(item.date + "T12:00:00").getMonth()] += Number(item.total || 0);
    });
    return values;
  }

  function renderMiniChart() {
    const values = monthlyData();
    const max = Math.max(...values, 1);
    const labels = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    return `<div class="bar-chart">${values.map((value, index) => `<div class="bar-wrap"><div class="bar" style="height:${Math.max(3, value / max * 175)}px" title="${money(value)}"></div><span class="bar-label">${labels[index]}</span></div>`).join("")}</div>`;
  }

  function renderActivity() {
    if (!store.activity.length) return `<div class="empty" style="padding:20px">Sin actividad registrada.</div>`;
    return store.activity.slice(0, 6).map((item) => `
      <div class="activity-row"><div class="activity-dot">•</div><div class="activity-text"><strong>${escapeHtml(item.text)}</strong><span>${new Date(item.date).toLocaleString("es-GT")}</span></div></div>
    `).join("");
  }

  function tableHtml(headers, rows) {
    return `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  function bindGo() {
    document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => {
      currentView = button.dataset.go;
      renderNav();
      render();
    }));
  }

  function renderCrud(collection, title, fields, headers) {
    const items = store[collection].filter((item) => JSON.stringify(item).toLowerCase().includes(searchTerm.toLowerCase()));
    const singular = collection === "catalog" ? "Artículo" : title.slice(0, -1);
    document.getElementById("app").innerHTML = `
      <div class="toolbar">
        <input class="search-input" id="searchInput" placeholder="Buscar ${title.toLowerCase()}..." value="${escapeHtml(searchTerm)}">
        <button class="primary-button" id="addItem">＋ Nuevo ${singular}</button>
      </div>
      <div class="card">
        ${items.length ? `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}<th></th></tr></thead><tbody>${items.map((item) => `<tr>${fields.map((field) => `<td>${field === "price" || field === "cost" ? money(item[field]) : escapeHtml(item[field] ?? "")}</td>`).join("")}<td><div class="row-actions"><button class="small-action" data-edit="${item.id}">Editar</button><button class="small-action danger" data-delete="${item.id}">Eliminar</button></div></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No hay ${title.toLowerCase()} registrados.</div>`}
      </div>`;
    document.getElementById("searchInput").addEventListener("input", (event) => { searchTerm = event.target.value; renderCrud(collection, title, fields, headers); });
    document.getElementById("addItem").addEventListener("click", () => openCrudModal(collection, singular, fields, headers));
    document.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => openCrudModal(collection, singular, fields, headers, store[collection].find((item) => item.id === button.dataset.edit))));
    document.querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", () => deleteItem(collection, button.dataset.delete)));
  }

  function renderInventory() {
    const items = store.inventory.filter((item) => JSON.stringify(item).toLowerCase().includes(searchTerm.toLowerCase()));
    const fields = ["name", "category", "quantity", "unit", "cost"];
    const headers = ["Material", "Categoría", "Cantidad", "Unidad", "Costo"];
    document.getElementById("app").innerHTML = `
      <div class="toolbar">
        <input class="search-input" id="searchInput" placeholder="Buscar en inventario..." value="${escapeHtml(searchTerm)}">
        <button class="primary-button" id="addItem">＋ Nuevo Material</button>
        <button class="secondary-button" id="downloadInvTemplate">Descargar plantilla CSV</button>
        <label class="secondary-button" style="cursor:pointer">
          Importar CSV
          <input type="file" id="importInvCsv" accept=".csv,text/csv" hidden>
        </label>
        <button class="secondary-button" id="exportInvCsv">Exportar CSV</button>
      </div>
      <div class="card">
        ${items.length ? `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}<th></th></tr></thead><tbody>${items.map((item) => `<tr>${fields.map((field) => `<td>${field === "cost" ? money(item[field]) : escapeHtml(item[field] ?? "")}</td>`).join("")}<td><div class="row-actions"><button class="small-action" data-edit="${item.id}">Editar</button><button class="small-action danger" data-delete="${item.id}">Eliminar</button></div></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No hay materiales en inventario. Puedes agregar uno o importar una plantilla CSV.</div>`}
      </div>`;
    document.getElementById("searchInput").addEventListener("input", (event) => { searchTerm = event.target.value; renderInventory(); });
    document.getElementById("addItem").addEventListener("click", () => openCrudModal("inventory", "Material", fields, headers));
    document.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => openCrudModal("inventory", "Material", fields, headers, store.inventory.find((item) => item.id === button.dataset.edit))));
    document.querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", () => deleteItem("inventory", button.dataset.delete)));

    document.getElementById("downloadInvTemplate").addEventListener("click", () => {
      exportCsv(
        "plantilla-inventario.csv",
        ["name", "category", "quantity", "unit", "cost"],
        [["Papel couché 300g", "Impresión", 100, "pliego", 3.5]]
      );
    });

    document.getElementById("exportInvCsv").addEventListener("click", () => {
      exportCsv(
        "inventario-actual.csv",
        ["name", "category", "quantity", "unit", "cost"],
        store.inventory.map((i) => [i.name, i.category, i.quantity, i.unit, i.cost])
      );
    });

    document.getElementById("importInvCsv").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const rows = text.split(/\r?\n/).slice(1).filter((r) => r.trim());
      let added = 0;
      rows.forEach((line) => {
        const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
        const [name, category, quantity, unit, cost] = cols;
        if (name) {
          store.inventory.push({
            id: uid("inv"),
            name,
            category: category || "General",
            quantity: Number(quantity || 0),
            unit: unit || "unidad",
            cost: Number(cost || 0)
          });
          added += 1;
        }
      });
      if (added) {
        addActivity(`Importó ${added} materiales al inventario`);
        await saveStore();
        renderInventory();
        toast(`${added} artículos importados al inventario.`);
      } else {
        toast("No se encontraron filas válidas en el CSV.");
      }
    });
  }

  function openCrudModal(collection, singular, fields, headers, item = null) {
    const labels = Object.fromEntries(fields.map((field, index) => [field, headers[index]]));
    const types = { phone: "tel", email: "email", price: "number", cost: "number", stock: "number", quantity: "number" };
    modal(`${item ? "Editar" : "Nuevo"} ${singular}`, `
      <form id="crudForm"><div class="grid grid-2">
        ${fields.map((field) => `<div class="field"><label>${labels[field]}</label><input name="${field}" type="${types[field] || "text"}" step="${types[field] === "number" ? "0.01" : ""}" value="${escapeHtml(item?.[field] ?? "")}" ${field === "name" ? "required" : ""}></div>`).join("")}
      </div></form>`,
      `<button class="secondary-button" data-close-modal>Cancelar</button><button class="primary-button" id="saveCrud">Guardar</button>`
    );
    document.getElementById("saveCrud").addEventListener("click", async () => {
      const form = document.getElementById("crudForm");
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form).entries());
      fields.forEach((field) => { if (types[field] === "number") data[field] = Number(data[field] || 0); });
      if (item) Object.assign(item, data);
      else store[collection].push({ id: uid(collection.slice(0, 3)), ...data });
      addActivity(`${item ? "Actualizó" : "Registró"} ${singular.toLowerCase()}: ${data.name || ""}`);
      await saveStore();
      closeModal();
      render();
      toast("Cambios guardados.");
    });
  }

  async function deleteItem(collection, id) {
    if (!confirm("¿Eliminar este registro?")) return;
    const index = store[collection].findIndex((item) => item.id === id);
    if (index >= 0) store[collection].splice(index, 1);
    addActivity("Eliminó un registro");
    await saveStore();
    render();
    toast("Registro eliminado.");
  }

  function getClientName(id) {
    return store.clients.find((client) => client.id === id)?.name || "";
  }

  function getDocClientName(doc) {
    return getClientName(doc.clientId) || doc.clientName || "Consumidor / Venta rápida";
  }

  function filtered(items) {
    return items.filter((item) => JSON.stringify(item).toLowerCase().includes(searchTerm.toLowerCase()));
  }

  function whatsappUrl(doc, isQuote) {
    const phoneRaw = (store.clients.find((c) => c.id === doc.clientId)?.phone || doc.clientPhone || "").replace(/\D/g, "");
    const phone = phoneRaw.length === 8 ? `502${phoneRaw}` : phoneRaw;
    const name = getDocClientName(doc);
    const kind = isQuote ? "cotización" : "comprobante de venta";
    const msg = `Hola ${name}, te compartimos tu ${kind} No. ${doc.number} de ${store.company.name} por un total de ${money(doc.total)}.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  function renderQuotes() {
    const list = filtered(store.quotes);
    document.getElementById("app").innerHTML = `
      <div class="toolbar">
        <input class="search-input" id="searchInput" placeholder="Buscar cotizaciones..." value="${escapeHtml(searchTerm)}">
        <button class="primary-button" id="newQuote">＋ Nueva cotización</button>
        <button class="secondary-button" id="exportQuotes">Exportar CSV</button>
      </div>
      <div class="card">${list.length ? `<div class="table-wrap"><table><thead><tr><th>Documento</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>${list.map((item) => `<tr>
        <td><strong>${escapeHtml(item.number)}</strong></td>
        <td>${escapeHtml(getDocClientName(item))}</td>
        <td>${item.date}</td>
        <td>${money(item.total)}</td>
        <td><span class="badge ${item.status === "Aprobada" ? "green" : "orange"}">${item.status}</span></td>
        <td><div class="row-actions">
          ${item.status !== "Aprobada" ? `<button class="small-action accept" data-accept-quote="${item.id}">Aceptar y facturar</button>` : ""}
          <a class="small-action" href="${whatsappUrl(item, true)}" target="_blank" rel="noopener">WhatsApp</a>
          <button class="small-action" data-view-doc="${item.id}">Ver / PDF</button>
          <button class="small-action" data-edit-doc="${item.id}">Editar</button>
          <button class="small-action danger" data-delete-doc="${item.id}">Eliminar</button>
        </div></td>
      </tr>`).join("")}</tbody></table></div>` : `<div class="empty">No hay cotizaciones registradas.</div>`}</div>`;
    document.getElementById("searchInput").addEventListener("input", (event) => { searchTerm = event.target.value; renderQuotes(); });
    document.getElementById("newQuote").addEventListener("click", () => openDocumentModal("quotes"));
    document.getElementById("exportQuotes").addEventListener("click", () => exportCsv("cotizaciones.csv", ["Documento", "Cliente", "Fecha", "Total", "Estado"], store.quotes.map((item) => [item.number, getDocClientName(item), item.date, item.total, item.status])));
    document.querySelectorAll("[data-accept-quote]").forEach((button) => button.addEventListener("click", () => acceptQuote(button.dataset.acceptQuote)));
    bindDocumentActions("quotes");
  }

  async function acceptQuote(quoteId) {
    const q = store.quotes.find((item) => item.id === quoteId);
    if (!q) return;

    let clientId = q.clientId || "";
    if (!clientId && q.clientName?.trim()) {
      const existing = store.clients.find((c) => c.name.toLowerCase() === q.clientName.trim().toLowerCase());
      if (existing) {
        clientId = existing.id;
      } else {
        const newClient = {
          id: uid("cli"),
          name: q.clientName.trim(),
          phone: q.clientPhone || "",
          email: q.clientEmail || "",
          address: q.clientAddress || ""
        };
        store.clients.push(newClient);
        clientId = newClient.id;
      }
      q.clientId = clientId;
    }

    // Guardar artículos vendidos en Productos y Servicios si aún no existen
    (q.lines || []).forEach((line) => {
      if (!line.description) return;
      const exists = store.catalog.some((c) => c.name.toLowerCase() === line.description.toLowerCase());
      if (!exists) {
        store.catalog.push({
          id: uid("cat"),
          name: line.description,
          code: line.code || "",
          price: Number(line.price || 0),
          unit: "unidad"
        });
      }
    });

    q.status = "Aprobada";
    const invoiceNumber = `${store.company.invoicePrefix}-${String(store.company.nextInvoice).padStart(6, "0")}`;
    store.company.nextInvoice = Number(store.company.nextInvoice) + 1;

    store.invoices.push({
      id: uid("inv"),
      number: invoiceNumber,
      clientId,
      clientName: q.clientName || "",
      clientPhone: q.clientPhone || "",
      clientEmail: q.clientEmail || "",
      clientAddress: q.clientAddress || "",
      date: today(),
      time: new Date().toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" }),
      lines: structuredClone(q.lines || []),
      subtotal: Number(q.subtotal || 0),
      discount: Number(q.discount || 0),
      shipping: Number(q.shipping || 0),
      tax: Number(q.tax || 0),
      total: Number(q.total || 0),
      paymentMethod: q.paymentMethod || "EFECTIVO",
      status: "Pendiente",
      inventoryApplied: false,
      notes: q.notes || ""
    });

    addActivity(`Aceptó cotización ${q.number} y generó factura ${invoiceNumber}`);
    await saveStore();
    render();
    toast(`Factura ${invoiceNumber} creada y cliente registrado.`);
  }

  function renderInvoices() {
    const list = filtered(store.invoices);
    document.getElementById("app").innerHTML = `
      <div class="toolbar">
        <input class="search-input" id="searchInput" placeholder="Buscar facturas..." value="${escapeHtml(searchTerm)}">
        <button class="primary-button" id="newInvoice">＋ Nueva factura</button>
        <button class="secondary-button" id="exportInvoices">Exportar CSV</button>
      </div>
      <div class="card">${list.length ? `<div class="table-wrap"><table><thead><tr><th>Documento</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>${list.map((item) => `<tr>
        <td><strong>${escapeHtml(item.number)}</strong></td>
        <td>${escapeHtml(getDocClientName(item))}</td>
        <td>${item.date}</td>
        <td>${money(item.total)}</td>
        <td><span class="badge ${item.status === "Pagada" ? "green" : "orange"}">${item.status}</span></td>
        <td><div class="row-actions">
          ${item.status === "Pagada" && !item.inventoryApplied ? `<button class="small-action accept" data-apply-inv="${item.id}">Descontar inventario</button>` : ""}
          <a class="small-action" href="${whatsappUrl(item, false)}" target="_blank" rel="noopener">WhatsApp</a>
          <button class="small-action" data-view-doc="${item.id}">Ver / PDF</button>
          <button class="small-action" data-edit-doc="${item.id}">Editar</button>
          <button class="small-action danger" data-delete-doc="${item.id}">Eliminar</button>
        </div></td>
      </tr>`).join("")}</tbody></table></div>` : `<div class="empty">No hay facturas registradas.</div>`}</div>`;
    document.getElementById("searchInput").addEventListener("input", (event) => { searchTerm = event.target.value; renderInvoices(); });
    document.getElementById("newInvoice").addEventListener("click", () => openDocumentModal("invoices"));
    document.getElementById("exportInvoices").addEventListener("click", () => exportCsv("facturas.csv", ["Documento", "Cliente", "Fecha", "Total", "Estado"], store.invoices.map((item) => [item.number, getDocClientName(item), item.date, item.total, item.status])));
    document.querySelectorAll("[data-apply-inv]").forEach((button) => button.addEventListener("click", () => applyInvoiceToInventory(button.dataset.applyInv)));
    bindDocumentActions("invoices");
  }

  async function applyInvoiceToInventory(invoiceId) {
    const inv = store.invoices.find((item) => item.id === invoiceId);
    if (!inv || inv.inventoryApplied) return;
    let updated = 0;
    (inv.lines || []).forEach((line) => {
      const match = store.inventory.find((mat) => mat.name.toLowerCase() === String(line.description || "").toLowerCase());
      if (match) {
        match.quantity = Math.max(0, Number(match.quantity || 0) - Number(line.quantity || 0));
        updated += 1;
      }
    });
    inv.inventoryApplied = true;
    addActivity(`Actualizó inventario por factura ${inv.number} (${updated} coincidencia(s))`);
    await saveStore();
    renderInvoices();
    toast(updated ? `Inventario actualizado (${updated} material(es) descontados).` : "Marcado como revisado. Sin coincidencias exactas en inventario.");
  }

  function bindDocumentActions(collection) {
    document.querySelectorAll("[data-view-doc]").forEach((button) => button.addEventListener("click", () => printDocument(store[collection].find((item) => item.id === button.dataset.viewDoc), collection)));
    document.querySelectorAll("[data-edit-doc]").forEach((button) => button.addEventListener("click", () => openDocumentModal(collection, store[collection].find((item) => item.id === button.dataset.editDoc))));
    document.querySelectorAll("[data-delete-doc]").forEach((button) => button.addEventListener("click", () => deleteItem(collection, button.dataset.deleteDoc)));
  }

  function computeDocTotals(data) {
    const subtotal = data.lines.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.price || 0), 0);
    const discount = Number(data.discount || 0);
    const shipping = Number(data.shipping || 0);
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * (Number(store.company.taxRate) || 0) / 100;
    const total = taxable + shipping + tax;
    return { subtotal, discount, shipping, tax, total };
  }

  function openDocumentModal(collection, item = null) {
    const isQuote = collection === "quotes";
    const prefix = isQuote ? store.company.quotePrefix : store.company.invoicePrefix;
    const next = isQuote ? store.company.nextQuote : store.company.nextInvoice;
    const number = item?.number || `${prefix}-${String(next).padStart(6, "0")}`;
    const lines = item?.lines?.length ? item.lines : [{ code: "", description: "", quantity: 1, price: 0 }];

    modal(item ? "Editar documento" : (isQuote ? "Nueva cotización" : "Nueva factura"), `
      <form id="documentForm">
        <div class="grid grid-3">
          <div class="field"><label>Número</label><input name="number" value="${escapeHtml(number)}" required></div>
          <div class="field"><label>Cliente registrado (opcional)</label><select name="clientId" id="docClientSelect"><option value="">Escribir datos manualmente</option>${store.clients.map((client) => `<option value="${client.id}" ${item?.clientId === client.id ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}</select></div>
          <div class="field"><label>Fecha</label><input name="date" type="date" value="${item?.date || today()}" required></div>
        </div>
        <div class="grid grid-2">
          <div class="field"><label>Nombre del cliente</label><input name="clientName" value="${escapeHtml(item?.clientName || getClientName(item?.clientId) || "")}" placeholder="Ej. Juan Pérez"></div>
          <div class="field"><label>Teléfono / WhatsApp</label><input name="clientPhone" value="${escapeHtml(item?.clientPhone || "")}" placeholder="Ej. 55551234"></div>
          <div class="field"><label>Correo</label><input name="clientEmail" value="${escapeHtml(item?.clientEmail || "")}" placeholder="cliente@correo.com"></div>
          <div class="field"><label>Dirección</label><input name="clientAddress" value="${escapeHtml(item?.clientAddress || "")}" placeholder="Retalhuleu"></div>
        </div>
        <div class="field">
          <label>Detalle de productos y servicios</label>
          <div class="quote-lines" id="quoteLines">${lines.map((line) => documentLineHtml(line)).join("")}</div>
          <button type="button" class="secondary-button" id="addLine" style="margin-top:8px">＋ Agregar línea</button>
        </div>
        <div class="grid grid-4">
          <div class="field"><label>Descuento (Q)</label><input name="discount" type="number" min="0" step="0.01" value="${Number(item?.discount || 0)}"></div>
          <div class="field"><label>Costo de envío (Q)</label><input name="shipping" type="number" min="0" step="0.01" value="${Number(item?.shipping || 0)}"></div>
          <div class="field"><label>Método de pago</label><select name="paymentMethod">${["EFECTIVO", "DEPÓSITO / TRANSFERENCIA", "TARJETA", "ANTICIPO 50%"].map((m) => `<option ${item?.paymentMethod === m ? "selected" : ""}>${m}</option>`).join("")}</select></div>
          <div class="field"><label>Estado</label><select name="status">${(isQuote ? ["Borrador", "Enviada", "Aprobada", "Rechazada"] : ["Pendiente", "Pagada", "Anulada"]).map((status) => `<option ${item?.status === status ? "selected" : ""}>${status}</option>`).join("")}</select></div>
        </div>
        <div class="field"><label>Observaciones / Notas</label><textarea name="notes">${escapeHtml(item?.notes || "")}</textarea></div>
      </form>`,
      `<button class="secondary-button" data-close-modal>Cancelar</button><button class="secondary-button" id="previewDocument">Vista previa PDF</button><button class="primary-button" id="saveDocument">Guardar</button>`
    );

    document.getElementById("docClientSelect").addEventListener("change", (e) => {
      const cli = store.clients.find((c) => c.id === e.target.value);
      const form = document.getElementById("documentForm");
      if (cli) {
        form.clientName.value = cli.name || "";
        form.clientPhone.value = cli.phone || "";
        form.clientEmail.value = cli.email || "";
        form.clientAddress.value = cli.address || "";
      }
    });

    document.getElementById("addLine").addEventListener("click", () => {
      document.getElementById("quoteLines").insertAdjacentHTML("beforeend", documentLineHtml());
      bindRemoveLines();
    });
    bindRemoveLines();

    const collectForm = () => {
      const form = document.getElementById("documentForm");
      if (!form.reportValidity()) return null;
      const data = Object.fromEntries(new FormData(form).entries());
      data.lines = readLines();
      Object.assign(data, computeDocTotals(data));
      return data;
    };

    document.getElementById("saveDocument").addEventListener("click", async () => {
      const data = collectForm();
      if (!data) return;
      if (item) Object.assign(item, data);
      else {
        store[collection].push({ id: uid(isQuote ? "quote" : "inv"), time: new Date().toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" }), ...data });
        if (isQuote) store.company.nextQuote = Number(store.company.nextQuote) + 1;
        else store.company.nextInvoice = Number(store.company.nextInvoice) + 1;
      }
      addActivity(`${item ? "Actualizó" : "Creó"} ${isQuote ? "cotización" : "factura"} ${data.number}`);
      await saveStore();
      closeModal();
      render();
      toast("Documento guardado.");
    });

    document.getElementById("previewDocument").addEventListener("click", () => {
      const data = collectForm();
      if (!data) return;
      printDocument({ ...data, id: item?.id, time: item?.time || new Date().toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" }) }, collection);
    });
  }

  function documentLineHtml(line = { code: "", description: "", quantity: 1, price: 0 }) {
    return `<div class="quote-line">
      <div class="field"><label>Código</label><input class="line-code" value="${escapeHtml(line.code || "")}" placeholder="SKU-01"></div>
      <div class="field"><label>Descripción</label><input class="line-description" value="${escapeHtml(line.description || "")}" placeholder="Ej. Diseño de logotipo"></div>
      <div class="field"><label>Cant.</label><input class="line-quantity" type="number" min="0" step="0.01" value="${line.quantity ?? 1}"></div>
      <div class="field"><label>Precio</label><input class="line-price" type="number" min="0" step="0.01" value="${line.price ?? 0}"></div>
      <button type="button" class="danger-button remove-line" title="Eliminar">×</button>
    </div>`;
  }

  function bindRemoveLines() {
    document.querySelectorAll(".remove-line").forEach((button) => {
      button.onclick = () => {
        if (document.querySelectorAll(".quote-line").length > 1) button.closest(".quote-line").remove();
      };
    });
  }

  function readLines() {
    return Array.from(document.querySelectorAll(".quote-line")).map((row) => ({
      code: row.querySelector(".line-code").value.trim(),
      description: row.querySelector(".line-description").value.trim(),
      quantity: Number(row.querySelector(".line-quantity").value || 0),
      price: Number(row.querySelector(".line-price").value || 0)
    })).filter((line) => line.description);
  }

  function printDocument(doc, collection) {
    const isQuote = collection === "quotes";
    const client = store.clients.find((item) => item.id === doc.clientId);
    const clientName = client?.name || doc.clientName || "Consumidor / Venta rápida";
    const clientAddress = client?.address || doc.clientAddress || "";
    const clientPhone = client?.phone || doc.clientPhone || "";
    const clientEmail = client?.email || doc.clientEmail || "";

    const lines = doc.lines || [];
    const company = store.company || {};
    const subtotal = Number(doc.subtotal ?? lines.reduce((sum, l) => sum + Number(l.quantity || 0) * Number(l.price || 0), 0));
    const discount = Number(doc.discount || 0);
    const shipping = Number(doc.shipping || 0);
    const tax = Number(doc.tax || 0);
    const total = Number(doc.total ?? Math.max(0, subtotal - discount) + shipping + tax);
    const issueDate = doc.date ? `${escapeHtml(doc.date)}${doc.time ? `, ${escapeHtml(doc.time)}` : ""}` : escapeHtml(new Date().toLocaleString("es-GT"));
    const paymentMethod = doc.paymentMethod || (isQuote ? "Por confirmar (anticipo para iniciar)" : "EFECTIVO");

    const rowsHtml = lines.length
      ? lines.map((line, i) => {
          const qty = Number(line.quantity || 0);
          const price = Number(line.price || 0);
          const code = line.code || `ITEM-${String(i + 1).padStart(2, "0")}`;
          return `<tr style="background:${i % 2 === 0 ? "#ffffff" : "#f8fafc"};page-break-inside:avoid">
            <td style="border-bottom:1px solid #e2e8f0;padding:8px 10px;color:#475569;font-weight:700">${escapeHtml(code)}</td>
            <td style="border-bottom:1px solid #e2e8f0;padding:8px 10px">${escapeHtml(line.description)}</td>
            <td style="border-bottom:1px solid #e2e8f0;padding:8px 10px;text-align:center">${qty}</td>
            <td style="border-bottom:1px solid #e2e8f0;padding:8px 10px;text-align:right">${money(price)}</td>
            <td style="border-bottom:1px solid #e2e8f0;padding:8px 10px;text-align:right;font-weight:700">${money(qty * price)}</td>
          </tr>`;
        }).join("")
      : `<tr><td colspan="5" style="padding:16px;text-align:center;color:#64748b">Sin productos o servicios agregados.</td></tr>`;

    document.getElementById("printArea").innerHTML = `
      <div style="font-family:Manrope,'Segoe UI',sans-serif;color:#0f172a;max-width:780px;margin:0 auto;font-size:12px;line-height:1.45">
        <table style="width:100%;border-collapse:collapse;border-bottom:3px solid #c81e2b;margin-bottom:14px">
          <tr>
            <td style="padding:0 0 14px;vertical-align:middle">
              <table style="border-collapse:collapse">
                <tr>
                  <td style="padding-right:12px;vertical-align:middle">${logoSvg(56)}</td>
                  <td style="vertical-align:middle">
                    <div style="font-size:19px;font-weight:800;color:#091124;letter-spacing:0.5px">${escapeHtml(company.name || "STIVE'S CREATIVE STUDIO")}</div>
                    <div style="font-size:10.5px;color:#c81e2b;font-weight:800;letter-spacing:0.8px;margin-top:2px">DISEÑO · IMPRESIÓN · TECNOLOGÍA</div>
                    <div style="font-size:11px;color:#475569;margin-top:2px">${escapeHtml(company.address || "Guatemala")}${company.phone ? ` · Tel: ${escapeHtml(company.phone)}` : ""}</div>
                  </td>
                </tr>
              </table>
            </td>
            <td style="padding:0 0 14px;text-align:right;vertical-align:top;width:220px">
              <div style="background:#f8fafc;border:1px solid #cbd5e1;border-top:3px solid #091124;border-radius:8px;padding:9px 13px">
                <div style="font-size:9.5px;font-weight:800;letter-spacing:1.2px;color:#c81e2b">${isQuote ? "COTIZACIÓN" : "COMPROBANTE DE VENTA"}</div>
                <div style="font-size:15px;font-weight:800;color:#091124;margin-top:2px">No. ${escapeHtml(doc.number || "—")}</div>
                <div style="font-size:10.5px;color:#475569;margin-top:2px">Emisión: ${issueDate}</div>
                ${doc.status ? `<div style="font-size:10px;font-weight:800;color:#091124;margin-top:3px;text-transform:uppercase">Estado: ${escapeHtml(doc.status)}</div>` : ""}
              </div>
            </td>
          </tr>
        </table>

        <table style="width:100%;border-collapse:separate;border-spacing:12px 0;margin:0 -12px 14px">
          <tr>
            <td style="width:50%;vertical-align:top;border:1px solid #e2e8f0;border-radius:8px;padding:11px 13px;background:#ffffff">
              <div style="font-size:9.5px;font-weight:800;letter-spacing:1px;color:#091124;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:6px;text-transform:uppercase">Datos del Emisor</div>
              <div><strong>Nombre / Razón social:</strong> ${escapeHtml(company.name || "")}</div>
              <div><strong>NIT:</strong> ${escapeHtml(company.nit || "Pendiente")}</div>
              <div><strong>Dirección:</strong> ${escapeHtml(company.address || "Guatemala")}</div>
              ${company.email ? `<div><strong>Correo:</strong> ${escapeHtml(company.email)}</div>` : ""}
            </td>
            <td style="width:50%;vertical-align:top;border:1px solid #e2e8f0;border-radius:8px;padding:11px 13px;background:#f8fafc">
              <div style="font-size:9.5px;font-weight:800;letter-spacing:1px;color:#091124;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:6px;text-transform:uppercase">Datos del Cliente</div>
              <div><strong>Nombre:</strong> ${escapeHtml(clientName)}</div>
              ${clientAddress ? `<div><strong>Dirección:</strong> ${escapeHtml(clientAddress)}</div>` : ""}
              ${clientPhone ? `<div><strong>Teléfono:</strong> ${escapeHtml(clientPhone)}</div>` : ""}
              ${clientEmail ? `<div><strong>Correo:</strong> ${escapeHtml(clientEmail)}</div>` : ""}
            </td>
          </tr>
        </table>

        <div style="font-size:9.5px;font-weight:800;letter-spacing:1px;color:#091124;margin:10px 0 6px;text-transform:uppercase">Detalle de Productos / Servicios</div>
        <table style="border-collapse:collapse;width:100%;font-size:11px;border:1px solid #e2e8f0">
          <thead>
            <tr style="background:#091124;color:#fff">
              <th style="text-align:left;padding:8px 10px;width:95px">Código</th>
              <th style="text-align:left;padding:8px 10px">Descripción</th>
              <th style="text-align:center;padding:8px 10px;width:65px">Cant.</th>
              <th style="text-align:right;padding:8px 10px;width:105px">Precio Unit.</th>
              <th style="text-align:right;padding:8px 10px;width:110px">Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <table style="width:100%;border-collapse:separate;border-spacing:12px 0;margin:14px -12px 0;page-break-inside:avoid">
          <tr>
            <td style="width:58%;vertical-align:top">
              <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 13px;background:#f8fafc;margin-bottom:10px">
                <div style="font-size:9.5px;font-weight:800;letter-spacing:1px;color:#091124;margin-bottom:3px;text-transform:uppercase">Información de Pago</div>
                <div><strong>Método de pago:</strong> ${escapeHtml(paymentMethod)}</div>
              </div>
              <div style="border:1px solid #e2e8f0;border-left:3px solid #c81e2b;border-radius:8px;padding:10px 13px;background:#ffffff">
                <div style="font-size:9.5px;font-weight:800;letter-spacing:1px;color:#091124;margin-bottom:3px;text-transform:uppercase">Observaciones</div>
                <div style="color:#334155">${escapeHtml(doc.notes || "Sin observaciones")}</div>
              </div>
            </td>
            <td style="width:42%;vertical-align:top">
              <div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden">
                <div style="background:#091124;color:#fff;padding:7px 12px;font-size:9.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase">Verificación</div>
                <div style="padding:10px 12px;background:#fff">
                  <table style="width:100%;border-collapse:collapse;font-size:11.5px">
                    <tr><td style="padding:4px 0;color:#475569">Subtotal:</td><td style="padding:4px 0;text-align:right"><strong>${money(subtotal)}</strong></td></tr>
                    <tr><td style="padding:4px 0;color:#475569">Descuento:</td><td style="padding:4px 0;text-align:right"><strong>- ${money(discount)}</strong></td></tr>
                    <tr><td style="padding:4px 0;color:#475569">Envío:</td><td style="padding:4px 0;text-align:right"><strong>${money(shipping)}</strong></td></tr>
                    ${tax ? `<tr><td style="padding:4px 0;color:#475569">Impuesto:</td><td style="padding:4px 0;text-align:right"><strong>${money(tax)}</strong></td></tr>` : ""}
                    <tr>
                      <td style="padding:9px 0 2px;border-top:2px solid #c81e2b;font-size:14px;color:#091124"><strong>TOTAL A PAGAR:</strong></td>
                      <td style="padding:9px 0 2px;border-top:2px solid #c81e2b;text-align:right;font-size:14px;color:#091124"><strong>${money(total)}</strong></td>
                    </tr>
                  </table>
                </div>
              </div>
            </td>
          </tr>
        </table>

        <table style="width:100%;border-collapse:collapse;border-top:1px solid #e2e8f0;margin-top:24px;padding-top:10px;font-size:10px;color:#64748b">
          <tr>
            <td style="padding-top:10px">
              <strong style="color:#091124">Gracias por su preferencia.</strong><br>
              ${isQuote ? "Cotización preliminar sujeta a confirmación final." : "Comprobante interno de venta · No sustituye un DTE FEL certificado ante SAT."}
            </td>
            <td style="padding-top:10px;text-align:right;font-weight:700;color:#475569;vertical-align:top">Página 1 de 1</td>
          </tr>
        </table>
      </div>
    `;
    window.print();
  }

  function renderExpenses() {
    const list = filtered(store.expenses);
    document.getElementById("app").innerHTML = `
      <div class="toolbar">
        <input class="search-input" id="searchInput" placeholder="Buscar gastos..." value="${escapeHtml(searchTerm)}">
        <button class="primary-button" id="newExpense">＋ Registrar gasto</button>
      </div>
      <div class="card">${list.length ? `<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th>Proveedor</th><th>Monto</th><th></th></tr></thead><tbody>${list.map((item) => `<tr><td>${item.date}</td><td>${escapeHtml(item.description)}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.provider)}</td><td class="amount-negative">${money(item.amount)}</td><td><div class="row-actions"><button class="small-action" data-edit-expense="${item.id}">Editar</button><button class="small-action danger" data-delete-expense="${item.id}">Eliminar</button></div></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No hay gastos registrados.</div>`}</div>`;
    document.getElementById("searchInput").addEventListener("input", (event) => { searchTerm = event.target.value; renderExpenses(); });
    document.getElementById("newExpense").addEventListener("click", () => openExpenseModal());
    document.querySelectorAll("[data-edit-expense]").forEach((button) => button.addEventListener("click", () => openExpenseModal(store.expenses.find((item) => item.id === button.dataset.editExpense))));
    document.querySelectorAll("[data-delete-expense]").forEach((button) => button.addEventListener("click", () => deleteItem("expenses", button.dataset.deleteExpense)));
  }

  function openExpenseModal(item = null) {
    modal(item ? "Editar gasto" : "Registrar gasto", `
      <form id="expenseForm">
        <div class="grid grid-2">
          <div class="field"><label>Fecha</label><input name="date" type="date" value="${item?.date || today()}" required></div>
          <div class="field"><label>Monto</label><input name="amount" type="number" min="0" step="0.01" value="${item?.amount || ""}" required></div>
          <div class="field"><label>Concepto</label><input name="description" value="${escapeHtml(item?.description || "")}" required></div>
          <div class="field"><label>Categoría</label><select name="category">${["Operativo", "Impresión", "Insumos", "Servicios", "Administrativo", "Otros"].map((value) => `<option ${item?.category === value ? "selected" : ""}>${value}</option>`).join("")}</select></div>
          <div class="field"><label>Proveedor</label><input name="provider" value="${escapeHtml(item?.provider || "")}"></div>
        </div>
      </form>`,
      `<button class="secondary-button" data-close-modal>Cancelar</button><button class="primary-button" id="saveExpense">Guardar</button>`
    );
    document.getElementById("saveExpense").addEventListener("click", async () => {
      const form = document.getElementById("expenseForm");
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form).entries());
      data.amount = Number(data.amount);
      if (item) Object.assign(item, data);
      else store.expenses.push({ id: uid("expense"), ...data });
      addActivity(`${item ? "Actualizó" : "Registró"} gasto: ${data.description}`);
      await saveStore();
      closeModal();
      render();
      toast("Gasto guardado.");
    });
  }

  function renderFinances() {
    const paid = sumInvoicePaid();
    const pending = store.invoices.filter((item) => item.status !== "Pagada").reduce((total, item) => total + Number(item.total || 0), 0);
    const expenses = store.expenses.reduce((total, item) => total + Number(item.amount || 0), 0);
    document.getElementById("app").innerHTML = `
      <div class="toolbar">
        <button class="primary-button" id="exportInvoicesCsv">Exportar facturas CSV</button>
        <button class="secondary-button" id="exportExpensesCsv">Exportar gastos CSV</button>
      </div>
      <div class="grid grid-3">
        ${metric("Ingresos cobrados", money(paid), "↗", `${store.invoices.filter((i) => i.status === "Pagada").length} pagadas`, "#091124")}
        ${metric("Por cobrar", money(pending), "◷", "Saldo pendiente", "#d97706")}
        ${metric("Utilidad estimada", money(paid - expenses), "◆", "Después de gastos", "#c81e2b")}
      </div>
      <div class="grid grid-2" style="margin-top:18px">
        <div class="card"><div class="card-header"><h3>Flujo de caja</h3></div><div class="card-body">${financeRows([
          ["Ingresos cobrados", paid, "positive"],
          ["Gastos operativos", expenses, "negative"],
          ["Saldo disponible", paid - expenses, paid - expenses >= 0 ? "positive" : "negative"]
        ])}</div></div>
        <div class="card"><div class="card-header"><h3>Cuentas por cobrar</h3></div><div class="card-body">${store.invoices.filter((item) => item.status !== "Pagada").slice(0, 8).map((item) => `
          <div class="activity-row"><div class="activity-dot">Q</div><div class="activity-text"><strong>${escapeHtml(item.number)} · ${escapeHtml(getDocClientName(item))}</strong><span>${item.date}</span></div><strong>${money(item.total)}</strong></div>`).join("") || `<div class="empty" style="padding:20px">No existen cuentas pendientes.</div>`}</div></div>
      </div>`;
    document.getElementById("exportInvoicesCsv").addEventListener("click", () => exportCsv("reporte-facturas.csv", ["Numero", "Cliente", "Fecha", "Total", "Estado"], store.invoices.map((i) => [i.number, getDocClientName(i), i.date, i.total, i.status])));
    document.getElementById("exportExpensesCsv").addEventListener("click", () => exportCsv("reporte-gastos.csv", ["Fecha", "Concepto", "Categoria", "Proveedor", "Monto"], store.expenses.map((e) => [e.date, e.description, e.category, e.provider, e.amount])));
  }

  function financeRows(rows) {
    return rows.map(([label, value, kind]) => `
      <div class="activity-row">
        <div class="activity-text"><strong>${escapeHtml(label)}</strong></div>
        <strong class="${kind === "positive" ? "amount-positive" : "amount-negative"}">${money(value)}</strong>
      </div>
    `).join("");
  }

  function renderSettings() {
    const c = store.company;
    document.getElementById("app").innerHTML = `
      <form id="settingsForm" class="card card-body settings-grid">
        <div style="grid-column:1/-1" class="logo-preview">
          <div class="logo-preview-box" id="logoPreviewBox">${logoSvg(64)}</div>
          <div style="flex:1">
            <strong style="font-size:13px;display:block;color:var(--nav)">Logo del Estudio (PNG en SVG)</strong>
            <span style="font-size:11px;color:var(--muted);display:block;margin:2px 0 8px">Se usa en el menú lateral, cotizaciones y facturas PDF.</span>
            <label class="secondary-button" style="cursor:pointer">
              Subir logo PNG
              <input type="file" id="logoUpload" accept="image/png,image/svg+xml,image/jpeg" hidden>
            </label>
            ${c.logo ? `<button type="button" class="danger-button" id="removeLogoBtn" style="margin-left:6px">Quitar</button>` : ""}
          </div>
        </div>
        <div class="field"><label>Nombre de la empresa</label><input name="name" value="${escapeHtml(c.name)}" required></div>
        <div class="field"><label>NIT</label><input name="nit" value="${escapeHtml(c.nit)}"></div>
        <div class="field"><label>Dirección</label><input name="address" value="${escapeHtml(c.address)}"></div>
        <div class="field"><label>Teléfono</label><input name="phone" value="${escapeHtml(c.phone)}"></div>
        <div class="field"><label>Correo</label><input name="email" value="${escapeHtml(c.email)}"></div>
        <div class="field"><label>Impuesto (%)</label><input name="taxRate" type="number" min="0" step="0.01" value="${Number(c.taxRate || 0)}"></div>
        <div class="field"><label>Prefijo cotizaciones</label><input name="quotePrefix" value="${escapeHtml(c.quotePrefix)}"></div>
        <div class="field"><label>Prefijo comprobantes</label><input name="invoicePrefix" value="${escapeHtml(c.invoicePrefix)}"></div>
        <div class="field"><label>Siguiente cotización</label><input name="nextQuote" type="number" min="1" value="${Number(c.nextQuote || 1)}"></div>
        <div class="field"><label>Siguiente comprobante</label><input name="nextInvoice" type="number" min="1" value="${Number(c.nextInvoice || 1)}"></div>
        <div style="grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap">
          <button type="submit" class="primary-button">Guardar configuración</button>
          <button type="button" class="secondary-button" id="backupBtn">Respaldar JSON</button>
          <button type="button" class="secondary-button" id="restoreBtn">Restaurar JSON</button>
        </div>
      </form>`;

    document.getElementById("logoUpload").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        store.company.logo = String(reader.result || "");
        await saveStore();
        refreshBrandLogo();
        renderSettings();
        toast("Logo actualizado.");
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("removeLogoBtn")?.addEventListener("click", async () => {
      store.company.logo = "";
      await saveStore();
      refreshBrandLogo();
      renderSettings();
      toast("Logo restaurado al monograma por defecto.");
    });

    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      data.taxRate = Number(data.taxRate || 0);
      data.nextQuote = Number(data.nextQuote || 1);
      data.nextInvoice = Number(data.nextInvoice || 1);
      store.company = { ...store.company, ...data };
      await saveStore();
      refreshBrandLogo();
      toast("Configuración guardada.");
    });

    document.getElementById("backupBtn").addEventListener("click", async () => {
      if (window.stivesDesktop?.backup) {
        const ok = await window.stivesDesktop.backup(store);
        if (ok) toast("Respaldo guardado.");
      } else {
        const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `stives-backup-${today()}.json`;
        a.click();
        toast("Respaldo descargado.");
      }
    });

    document.getElementById("restoreBtn").addEventListener("click", async () => {
      if (!window.stivesDesktop?.restore) return toast("Disponible en la app de escritorio.");
      const restored = await window.stivesDesktop.restore();
      if (restored) {
        store = mergeStore(restored);
        await saveStore();
        refreshBrandLogo();
        render();
        toast("Respaldo restaurado.");
      }
    });
  }

  async function exportCsv(name, headers, rows) {
    const escapeCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [headers.join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\n");
    if (window.stivesDesktop?.exportCsv) {
      const ok = await window.stivesDesktop.exportCsv(name, csv);
      if (ok) toast("CSV exportado.");
    } else {
      const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      toast("CSV descargado.");
    }
  }

  function modal(title, bodyHtml, footerHtml) {
    document.getElementById("modalRoot").innerHTML = `
      <div class="modal-backdrop" id="modalBackdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <div class="modal-header"><h2>${escapeHtml(title)}</h2><button class="modal-close" data-close-modal>✕</button></div>
          <div class="modal-body">${bodyHtml}</div>
          <div class="modal-footer">${footerHtml}</div>
        </div>
      </div>`;
    document.querySelectorAll("[data-close-modal]").forEach((btn) => btn.addEventListener("click", closeModal));
    document.getElementById("modalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "modalBackdrop") closeModal();
    });
  }

  function closeModal() {
    document.getElementById("modalRoot").innerHTML = "";
  }

  function toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    document.getElementById("toastRoot").appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  loadStore().finally(init);
})();