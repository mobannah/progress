(() => {
  "use strict";

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const SERVICES = [
    { id: "checkup", name: "كشف وتشخيص", desc: "فحص شامل + خطة علاج", price: "٢٥٠", duration: "٢٠ دقيقة" },
    { id: "cleaning", name: "تنظيف وتلميع", desc: "إزالة الجير وتلميع المينا", price: "٦٠٠", duration: "٤٥ دقيقة" },
    { id: "filling", name: "حشو تجميلي", desc: "حشو بنفس لون السن", price: "٨٠٠", duration: "جلسة واحدة" },
    { id: "whitening", name: "تبييض بالليزر", desc: "تبييض احترافي في جلسة", price: "٢٥٠٠", duration: "٦٠ دقيقة" },
    { id: "ortho", name: "استشارة تقويم", desc: "تقييم شامل + خطة علاج", price: "٣٠٠", duration: "٣٠ دقيقة" },
    { id: "implant", name: "استشارة زراعة", desc: "أشعة وتقييم للزراعة", price: "٤٠٠", duration: "٣٠ دقيقة" }
  ];

  const INITIAL_BOOKING = {
    service: "تنظيف وتلميع",
    date: "السبت ٢٠ ديسمبر",
    day: "السبت",
    num: "٢٠",
    month: "ديسمبر",
    time: "١٢:٠٠ م"
  };

  const state = {
    view: "home",
    service: null,
    date: null,
    time: null,
    bookings: [{ ...INITIAL_BOOKING }]
  };

  const views = $$(".app-view");
  const appBody = $("#app-body");
  const appNav = $("#app-nav");
  const announcer = $("#screen-announcer");
  const confirmButton = $("#confirm-booking");
  const homeServices = $("#home-services");
  const allServices = $("#all-services");

  const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#ico-${name}"></use></svg>`;

  function announce(message) {
    if (!announcer) return;
    announcer.textContent = "";
    window.setTimeout(() => { announcer.textContent = message; }, 30);
  }

  function serviceMarkup(service) {
    return `
      <button class="service-item" type="button" data-service="${service.id}">
        <span class="service-ico">${icon("spark")}</span>
        <span class="service-meta">
          <strong>${service.name}</strong>
          <small>${service.duration} · ${service.desc}</small>
        </span>
        <span class="service-price">${service.price} <small>جنيه</small></span>
      </button>`;
  }

  function renderServices() {
    if (homeServices) homeServices.innerHTML = SERVICES.slice(0, 2).map(serviceMarkup).join("");
    if (allServices) allServices.innerHTML = SERVICES.map(serviceMarkup).join("");
  }

  function renderNext() {
    const next = state.bookings[0];
    if (!next) return;
    $("#next-service").textContent = next.service;
    $("#next-date").textContent = `${next.day} · ${next.time}`;
  }

  function renderMine() {
    const wrapper = $("#my-visits");
    if (!wrapper) return;
    if (!state.bookings.length) {
      wrapper.innerHTML = '<div class="empty-mine">لسه مفيش مواعيد. اختار خدمة وابدأ الحجز.</div>';
      return;
    }
    wrapper.innerHTML = state.bookings.map((booking, index) => `
      <article class="visit-card">
        <span class="visit-date"><small>${booking.day}</small><strong>${booking.num}</strong><small>${booking.month}</small></span>
        <div class="visit-info">
          <strong>${booking.service}</strong>
          <small>د. مريم حسن · ${booking.time}</small>
        </div>
        <span class="visit-pill">${index === 0 ? "الجاي" : "مؤكد"}</span>
      </article>
    `).join("");
  }

  function showView(name) {
    const valid = views.some((view) => view.dataset.view === name);
    if (!valid) return;
    state.view = name;
    views.forEach((view) => {
      const active = view.dataset.view === name;
      view.classList.toggle("is-active", active);
      view.setAttribute("aria-hidden", String(!active));
    });
    appNav.hidden = name === "schedule" || name === "success";
    $$("button[data-go]", appNav).forEach((button) => {
      const active = button.dataset.go === name;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (appBody) appBody.scrollTop = 0;

    const activeView = views.find((view) => view.dataset.view === name);
    const heading = activeView ? $("h3, h2", activeView) : null;
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      window.setTimeout(() => heading.focus({ preventScroll: true }), 40);
      announce(heading.textContent);
    }
  }

  function updateScheduleUI() {
    const selectedDate = state.date;
    const selectedTime = state.time;
    $$(".date-chip").forEach((chip) => {
      const on = chip.dataset.date === selectedDate;
      chip.classList.toggle("is-selected", on);
      chip.setAttribute("aria-pressed", String(on));
    });
    $$(".time-chip").forEach((chip) => {
      const on = chip.dataset.time === selectedTime;
      chip.classList.toggle("is-selected", on);
      chip.setAttribute("aria-pressed", String(on));
    });
    if (confirmButton) confirmButton.disabled = !(selectedDate && selectedTime);
  }

  function chooseService(serviceId) {
    const service = SERVICES.find((item) => item.id === serviceId);
    if (!service) return;
    state.service = service;
    state.date = null;
    state.time = null;
    $("#chosen-name").textContent = service.name;
    $("#chosen-meta").textContent = `${service.duration} · ${service.price} جنيه`;
    updateScheduleUI();
    showView("schedule");
  }

  function confirmBooking() {
    const service = state.service;
    if (!service || !state.date || !state.time) return;
    const parts = state.date.split(" ");
    const booking = {
      service: service.name,
      date: state.date,
      day: parts[0] || "",
      num: parts[1] || "",
      month: parts.slice(2).join(" "),
      time: state.time
    };
    state.bookings.unshift(booking);
    renderNext();
    renderMine();
    $("#ticket-service").textContent = booking.service;
    $("#ticket-date").textContent = `${booking.day} ${booking.num} ${booking.month}`;
    $("#ticket-time").textContent = booking.time;
    showView("success");
  }

  function resetDemo() {
    state.service = null;
    state.date = null;
    state.time = null;
    state.bookings = [{ ...INITIAL_BOOKING }];
    renderNext();
    renderMine();
    updateScheduleUI();
    renderServices();
    showView("home");
    announce("تمت إعادة التجربة من البداية");
  }

  renderServices();
  renderMine();
  renderNext();
  updateScheduleUI();

  appBody?.addEventListener("click", (event) => {
    const serviceButton = event.target.closest(".service-item[data-service]");
    if (serviceButton) {
      chooseService(serviceButton.dataset.service);
      return;
    }
    const go = event.target.closest("[data-go]");
    if (go) {
      const target = go.dataset.go;
      if (target === "home") state.service = null;
      if (target === "services") state.service = null;
      showView(target);
    }
  });

  appNav?.addEventListener("click", (event) => {
    const go = event.target.closest("[data-go]");
    if (!go) return;
    if (go.dataset.go === "services" || go.dataset.go === "home") state.service = null;
    showView(go.dataset.go);
  });

  $("#date-row")?.addEventListener("click", (event) => {
    const chip = event.target.closest(".date-chip[data-date]");
    if (!chip) return;
    state.date = chip.dataset.date;
    updateScheduleUI();
  });

  $("#time-grid")?.addEventListener("click", (event) => {
    const chip = event.target.closest(".time-chip[data-time]");
    if (!chip) return;
    state.time = chip.dataset.time;
    updateScheduleUI();
  });

  confirmButton?.addEventListener("click", confirmBooking);
  $("#reset-demo")?.addEventListener("click", resetDemo);

  const year = $("#demo-year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* Initial state is visible before JS; keep ARIA in sync after hydration. */
  views.forEach((view) => {
    view.setAttribute("aria-hidden", String(view.dataset.view !== "home"));
  });
})();
