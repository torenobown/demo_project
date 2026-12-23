"use strict";

const normalize = (value) => value.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");

function installCatalog() {
  const grid = document.querySelector(".profile-grid");
  if (!grid) return;
  const form = document.querySelector(".catalog-sidebar .filters-form");
  const sort = document.querySelector('.sort-form select[name="sort"]');
  const total = document.querySelector("#results-title");
  const filterButton = document.querySelector(".show-filters");
  const cards = [...grid.children].map((element) => {
    const card = element.querySelector(".profile-card");
    return {element, name: normalize(card.querySelector("h3").textContent), ...JSON.parse(card.dataset.profile)};
  });
  const chips = document.createElement("ul");
  chips.className = "active-filters";
  chips.setAttribute("aria-label", "Активные фильтры");
  document.querySelector(".catalog-toolbar").after(chips);
  const empty = document.createElement("div");
  empty.className = "catalog-empty";
  empty.innerHTML = '<h3 class="display-heading">Анкеты не найдены</h3><button type="button" class="action primary">Сбросить фильтры</button>';
  grid.after(empty);
  const sheet = document.querySelector("dialog.filter-sheet") || document.createElement("dialog");
  sheet.className = "filter-sheet";
  sheet.setAttribute("aria-label", "Фильтры");
  sheet.innerHTML = '<div class="sheet-inner"><div class="sheet-head"><h2>Фильтры</h2><button type="button" class="icon-action" aria-label="Закрыть фильтры">×</button></div><div class="demo-filter-slot"></div></div>';
  if (!sheet.isConnected) document.body.append(sheet);
  const marker = document.createComment("filters");
  form.before(marker);
  filterButton.addEventListener("click", () => {
    sheet.querySelector(".demo-filter-slot").append(form);
    sheet.showModal();
    filterButton.setAttribute("aria-expanded", "true");
  });
  sheet.querySelector("button").addEventListener("click", () => sheet.close());
  sheet.addEventListener("close", () => {
    marker.after(form);
    filterButton.setAttribute("aria-expanded", "false");
    filterButton.focus();
  });
  form.addEventListener("change", (event) => {
    const group = event.target.closest(".district-group");
    if (!group) return;
    const parent = group.querySelector(".district-group-title input");
    const children = [...group.querySelectorAll(".district-option input")];
    if (!children.length) return;
    if (event.target === parent) children.forEach((input) => { input.checked = parent.checked; });
    updateGroup(parent, children);
  });

  function updateGroup(parent, children) {
    parent.checked = children.every((input) => input.checked);
    parent.indeterminate = !parent.checked && children.some((input) => input.checked);
  }

  function reset() {
    form.reset();
    form.querySelectorAll('[type="checkbox"]').forEach((input) => { input.indeterminate = false; });
    update();
  }

  function update() {
    const fields = new FormData(form);
    const q = normalize(String(fields.get("q") || ""));
    const districts = fields.getAll("district");
    const landmark = fields.get("landmark");
    const selected = (field) => form.elements[field].value ? form.elements[field].selectedOptions[0].textContent : "";
    const format = selected("format");
    const service = selected("service");
    const [from, to] = fields.get("age").split("-");
    const [min, max] = fields.get("price").split("-");
    const ordered = [...cards];
    if (sort.value === "age") ordered.sort((a, b) => a.age - b.age);
    if (sort.value === "priceAsc" || sort.value === "priceDesc") {
      ordered.sort((a, b) => a.price === null || b.price === null ? Number(a.price === null) - Number(b.price === null) :
        (a.price - b.price) * (sort.value === "priceAsc" ? 1 : -1));
    }
    let found = 0;
    for (const card of ordered) {
      const visible = (!q || card.name.includes(q)) && (!districts.length || districts.includes(card.district)) &&
        (!landmark || card.landmark === landmark) && (!format || card.formats.includes(format)) &&
        (!service || card.services.includes(service)) && (!from || card.age >= Number(from)) &&
        (!to || card.age <= Number(to)) && (!min || (card.price !== null && Math.ceil(card.price) >= Number(min))) &&
        (!max || (card.price !== null && card.price <= Number(max)));
      card.element.hidden = !visible;
      if (visible) found++;
      grid.append(card.element);
    }
    const ending = {one: "анкета", few: "анкеты", many: "анкет", other: "анкет"}[new Intl.PluralRules("ru").select(found)];
    total.textContent = `${found} ${ending}`;
    empty.hidden = found > 0;
    chips.replaceChildren();
    function chip(label, clear) {
      if (!label) return;
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "filter-chip";
      button.textContent = label + " ×";
      button.setAttribute("aria-label", "Снять фильтр «" + label + "»");
      button.addEventListener("click", () => { clear(); update(); });
      li.append(button);
      chips.append(li);
    }
    for (const district of districts) chip(district, () => {
      const input = [...form.querySelectorAll('[name="district"]')].find((item) => item.value === district);
      input.checked = false;
      input.dispatchEvent(new Event("change", {bubbles: true}));
    });
    for (const [field, label] of Object.entries({
      q: q && "Имя: " + fields.get("q"), landmark, format, service,
      age: selected("age"), price: selected("price"),
    })) chip(label, () => { form.elements[field].value = ""; });
    chips.hidden = !chips.childElementCount;
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    update();
    if (sheet.open) sheet.close();
  });
  sort.addEventListener("change", update);
  empty.querySelector("button").addEventListener("click", reset);
  update();
}

for (const carousel of document.querySelectorAll(".card-carousel")) {
  const photos = [...carousel.querySelector(".demo-slides").content.querySelectorAll("img")];
  if (photos.length < 2) continue;
  const image = carousel.querySelector(".profile-card-image img");
  const segments = [...carousel.querySelectorAll(".carousel-progress-segment")];
  const cover = Math.max(0, segments.findIndex((element) => element.hasAttribute("data-current")));
  photos.splice(cover, 0, photos.shift());
  let active = cover;
  function show(index) {
    active = (index + photos.length) % photos.length;
    image.src = photos[active].src;
    segments.forEach((element, position) => element.toggleAttribute("data-current", position === active));
    carousel.querySelector('[role="status"]').textContent = `Фото ${active + 1} из ${photos.length}`;
  }
  let start = null;
  let swiped = false;
  const frame = carousel.querySelector(".profile-card-image");
  frame.addEventListener("pointerdown", (event) => {
    swiped = false;
    start = event.pointerType === "touch" && event.isPrimary ? event : null;
  });
  frame.addEventListener("pointercancel", () => { start = null; });
  frame.addEventListener("pointerup", (event) => {
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy)) return;
    swiped = true;
    show(active + (dx < 0 ? 1 : -1));
  });
  frame.addEventListener("click", (event) => {
    if (swiped) event.preventDefault();
    swiped = false;
  });
  carousel.querySelector(".carousel-prev").addEventListener("click", () => show(active - 1));
  carousel.querySelector(".carousel-next").addEventListener("click", () => show(active + 1));
  carousel.querySelector(".profile-card-image").addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || event.buttons) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const index = Math.min(photos.length - 1, Math.max(0, Math.floor((event.clientX - bounds.left) / bounds.width * photos.length)));
    if (index !== active) show(index);
  });
  carousel.querySelector("a").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    show(active + (event.key === "ArrowRight" ? 1 : -1));
  });
}

const gallery = document.querySelector(".profile-gallery");
if (gallery) {
  const triggers = [...gallery.querySelectorAll("button:has(img)")];
  const dialog = document.createElement("dialog");
  dialog.className = "demo-lightbox";
  dialog.setAttribute("aria-label", "Галерея");
  dialog.innerHTML = '<div class="demo-lightbox-bar"><span aria-live="polite"></span><button type="button" data-close aria-label="Закрыть галерею">×</button></div><img alt=""><button type="button" data-prev aria-label="Предыдущее фото">‹</button><button type="button" data-next aria-label="Следующее фото">›</button>';
  document.body.append(dialog);
  let index = 0;
  function show(position) {
    index = (position + triggers.length) % triggers.length;
    const image = dialog.querySelector("img");
    image.src = triggers[index].querySelector("img").src;
    image.alt = (document.querySelector("h1")?.textContent || "Анкета") + ", фото " + (index + 1);
    dialog.querySelector("span").textContent = `${index + 1} / ${triggers.length}`;
  }
  triggers.forEach((button, position) => button.addEventListener("click", () => {
    show(position);
    dialog.showModal();
    dialog.querySelector("[data-close]").focus();
  }));
  dialog.querySelector("[data-prev]").addEventListener("click", () => show(index - 1));
  dialog.querySelector("[data-next]").addEventListener("click", () => show(index + 1));
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  });
  let start;
  dialog.addEventListener("pointerdown", (event) => { if (event.pointerType === "touch") start = event.clientX; });
  dialog.addEventListener("pointerup", (event) => {
    if (start !== undefined && Math.abs(event.clientX - start) > 40) show(index + (event.clientX < start ? 1 : -1));
    start = undefined;
  });
  if (triggers.length <= 1) dialog.querySelectorAll("[data-prev], [data-next]").forEach((button) => { button.hidden = true; });
}

document.querySelector(".contact-number")?.addEventListener("click", async () => {
  const number = document.querySelector('.contact-panel a[href^="tel:"]').getAttribute("href").slice(4);
  let message = "Номер скопирован";
  try { await navigator.clipboard.writeText(number); }
  catch { message = "Номер для копирования: " + number; }
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.append(toast);
  setTimeout(() => toast.remove(), 2200);
});

installCatalog();

const requestDialog = document.querySelector("#demo-callback");
if (requestDialog) {
  document.querySelector(".demo-request").addEventListener("click", () => requestDialog.showModal());
  requestDialog.addEventListener("click", (event) => {
    if (event.target !== requestDialog) return;
    const rect = requestDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) requestDialog.close();
  });
}
