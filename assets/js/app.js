/* Progress — interactions, project brief and gentle motion */
(() => {
  "use strict";

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------------
     Small shared helpers
     --------------------------------------------------------------- */
  let toastTimer;
  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2800);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      /* fall through to the legacy fallback */
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.insetBlockStart = "-1000px";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
    area.remove();
    return ok;
  }

  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------------------------------------------------------------
     Header, scroll progress, back to top
     --------------------------------------------------------------- */
  const header = $("#site-header");
  const progressBar = $(".page-progress span");
  const backToTop = $(".back-to-top");
  let scrollTicking = false;

  function readScroll() {
    const y = window.scrollY || window.pageYOffset;
    header?.classList.toggle("is-scrolled", y > 24);
    backToTop?.classList.toggle("is-visible", y > 700);
    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.width = `${ratio * 100}%`;
    }
    scrollTicking = false;
  }
  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(readScroll);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  readScroll();

  backToTop?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });

  /* ---------------------------------------------------------------
     Mobile navigation
     --------------------------------------------------------------- */
  const menuToggle = $(".menu-toggle");
  const nav = $("#main-nav");

  function setMenu(open) {
    if (!menuToggle || !nav) return;
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "إغلاق القائمة" : "فتح القائمة");
    nav.classList.toggle("is-open", open);
  }

  menuToggle?.addEventListener("click", () => {
    setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
  });

  $$("a", nav).forEach((link) => link.addEventListener("click", () => setMenu(false)));
  document.addEventListener("click", (event) => {
    if (!nav?.classList.contains("is-open")) return;
    if (nav.contains(event.target) || menuToggle?.contains(event.target)) return;
    setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav?.classList.contains("is-open")) {
      setMenu(false);
      menuToggle?.focus();
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1000) setMenu(false);
  });

  /* ---------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------- */
  const revealItems = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -45px" });
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  /* ---------------------------------------------------------------
     Gentle pointer glow in the hero
     --------------------------------------------------------------- */
  const hero = $(".hero");
  const heroGlow = $(".hero-glow");
  if (hero && heroGlow && !reduceMotion && window.matchMedia("(pointer: fine)").matches) {
    let raf = 0;
    hero.addEventListener("pointermove", (event) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        hero.style.setProperty("--mx", `${x}px`);
        hero.style.setProperty("--my", `${y}px`);
        heroGlow.style.transform = `translate(${(x - rect.width * 0.78) * 0.05}px, ${(y - 80) * 0.07}px)`;
        raf = 0;
      });
    }, { passive: true });
  }

  /* ---------------------------------------------------------------
     Project brief dialog
     --------------------------------------------------------------- */
  const dialog = $("#brief-dialog");
  const form = $("#brief-form");
  const successPanel = $(".brief-success");
  const stepLabel = $("#brief-step-label");
  const progressSteps = $$(".brief-progress span");
  const prevButton = $("[data-brief-prev]", form);
  const nextButton = $("[data-brief-next]", form);
  const submitButton = $('button[type="submit"]', form);
  const statusLine = $(".brief-status", form);
  const closeButtons = $$("[data-close-brief]");
  const fieldsets = $$(".brief-step", form);
  const TOTAL_STEPS = 3;
  let currentStep = 1;
  let summaryText = "";
  let isSending = false;

  const arabicDigits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  const toArabicNumber = (value) => String(value).replace(/\d/g, (digit) => arabicDigits[Number(digit)]);

  const firstFieldFor = (step) => {
    if (step === 1) return $('input[name="projectType"]', form);
    if (step === 2) return $('textarea[name="idea"]', form);
    return $('input[name="name"]', form);
  };

  function clearError(name) {
    const error = $(`[data-error-for="${name}"]`, form);
    if (error) error.textContent = "";
  }
  function setError(name, message) {
    const error = $(`[data-error-for="${name}"]`, form);
    if (error) error.textContent = message;
  }
  function clearAllErrors() {
    $$(".brief-error", form).forEach((error) => { error.textContent = ""; });
  }

  function setStep(step) {
    currentStep = step;
    fieldsets.forEach((fieldset) => {
      fieldset.hidden = Number(fieldset.dataset.step) !== step;
    });
    if (stepLabel) stepLabel.textContent = `الخطوة ${toArabicNumber(step)} من ${toArabicNumber(TOTAL_STEPS)}`;
    progressSteps.forEach((bar, index) => {
      bar.classList.toggle("is-current", index + 1 === step);
      bar.classList.toggle("is-done", index + 1 < step);
    });
    if (prevButton) prevButton.hidden = step === 1;
    if (nextButton) nextButton.hidden = step === TOTAL_STEPS;
    if (submitButton) submitButton.hidden = step !== TOTAL_STEPS;
    if (statusLine) {
      statusLine.textContent = "";
      statusLine.classList.remove("is-ok");
    }
    clearAllErrors();
    if (dialog?.open) {
      window.setTimeout(() => {
        const preferred = step === 1
          ? ($('input[name="projectType"]:checked', form) || firstFieldFor(1))
          : firstFieldFor(step);
        preferred?.focus({ preventScroll: true });
        const main = $(".brief-main", dialog);
        if (main) main.scrollTop = 0;
      }, 30);
    }
  }

  function resetBrief() {
    form?.reset();
    clearAllErrors();
    if (statusLine) {
      statusLine.textContent = "";
      statusLine.classList.remove("is-ok");
    }
    if (form) form.hidden = false;
    if (successPanel) successPanel.hidden = true;
    summaryText = "";
    isSending = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.innerHTML = 'ابعت الفكرة <svg class="icon icon-flip" aria-hidden="true"><use href="#i-arrow"></use></svg>';
    }
    setStep(1);
  }

  function validateStep(step) {
    let valid = true;
    const data = new FormData(form);

    if (step === 1) {
      if (!data.get("projectType")) {
        setError("projectType", "اختار نوع المشروع الأقرب ليك.");
        valid = false;
      } else {
        clearError("projectType");
      }
    }

    if (step === 2) {
      const idea = String(data.get("idea") || "").trim();
      if (idea.length < 5) {
        setError("idea", "اكتب سطرين بسيطين عن الفكرة عشان نفهمها صح.");
        valid = false;
      } else {
        clearError("idea");
      }
    }

    if (step === 3) {
      const name = String(data.get("name") || "").trim();
      const email = String(data.get("email") || "").trim();
      const consent = data.get("consent");
      if (name.length < 2) {
        setError("name", "قولنا اسمك.");
        valid = false;
      } else {
        clearError("name");
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        setError("email", "اكتب إيميل صحيح عشان نقدر نرد عليك.");
        valid = false;
      } else {
        clearError("email");
      }
      if (!consent) {
        setError("consent", "محتاجين موافقتك عشان نقدر نتواصل معاك.");
        valid = false;
      } else {
        clearError("consent");
      }
    }

    if (!valid) {
      if (step === 1) firstFieldFor(1)?.focus();
      if (step === 2) firstFieldFor(2)?.focus();
      if (step === 3) {
        if (!String(data.get("name") || "").trim()) firstFieldFor(3)?.focus();
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(data.get("email") || "").trim())) $('input[name="email"]', form)?.focus();
        else $('input[name="consent"]', form)?.focus();
      }
    }
    return valid;
  }

  function nextStep() {
    if (!validateStep(currentStep) || currentStep >= TOTAL_STEPS) return;
    setStep(currentStep + 1);
  }
  function previousStep() {
    if (currentStep <= 1) return;
    setStep(currentStep - 1);
  }

  function buildSummary() {
    const data = new FormData(form);
    const lines = [
      "ملخص فكرة مشروع — Progress",
      "",
      `الاسم: ${String(data.get("name") || "").trim()}`,
      `الإيميل: ${String(data.get("email") || "").trim()}`,
      data.get("phone") ? `الواتساب: ${String(data.get("phone")).trim()}` : null,
      data.get("company") ? `الشركة / المشروع: ${String(data.get("company")).trim()}` : null,
      `نوع المشروع: ${data.get("projectType") || ""}`,
      `الفكرة: ${String(data.get("idea") || "").trim()}`,
      data.get("budget") ? `الميزانية التقديرية: ${data.get("budget")}` : null,
      data.get("timeline") ? `التوقيت: ${data.get("timeline")}` : null,
      "",
      "— تم تجهيز الملخص من موقع Progress"
    ];
    return lines.filter(Boolean).join("\n");
  }

  function showSuccess() {
    summaryText = buildSummary();
    if (form) form.hidden = true;
    if (successPanel) successPanel.hidden = false;
    const main = $(".brief-main", dialog);
    if (main) main.scrollTop = 0;
    const successButton = successPanel ? $("button.btn", successPanel) : null;
    successButton?.focus({ preventScroll: true });
  }

  async function submitBrief() {
    if (isSending) return;
    if (!validateStep(3)) return;

    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      company: String(data.get("company") || "").trim(),
      project_type: String(data.get("projectType") || ""),
      idea: String(data.get("idea") || "").trim(),
      budget: String(data.get("budget") || ""),
      timeline: String(data.get("timeline") || ""),
      _subject: `فكرة مشروع جديدة — ${data.get("projectType") || "Progress"}`,
      _template: "table",
      _captcha: "false",
      _honey: String(data.get("_honey") || ""),
      _cc: "moelbanna22@gmail.com",
      _replyto: String(data.get("email") || "").trim()
    };

    const endpoint = form.dataset.endpoint;
    if (!endpoint) {
      showSuccess();
      return;
    }

    isSending = true;
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "بنجهّز الفكرة…";
    }
    if (statusLine) {
      statusLine.textContent = "ثواني… بنبعت الفكرة.";
      statusLine.classList.remove("is-ok");
    }

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || (result && String(result.success).toLowerCase() === "false")) {
        throw new Error("request failed");
      }
      showSuccess();
    } catch (error) {
      if (statusLine) {
        statusLine.textContent = "مقدرناش نبعت الفكرة دلوقتي. جرّب تاني بعد شوية.";
        statusLine.classList.remove("is-ok");
      }
    } finally {
      isSending = false;
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = 'ابعت الفكرة <svg class="icon icon-flip" aria-hidden="true"><use href="#i-arrow"></use></svg>';
      }
    }
  }

  function openBrief(preset = "") {
    if (!dialog) return;
    setMenu(false);
    if (successPanel && !successPanel.hidden) resetBrief();
    if (preset) {
      const value =
        preset.includes("متأكد") ? "مش متأكد" :
        preset.includes("موقع") ? "موقع إلكتروني" :
        preset.includes("متجر") ? "تطبيق ويب" :
        preset.includes("هوية") ? "هوية ومحتوى" :
        preset.includes("تسويق") ? "تسويق رقمي" :
        preset.includes("تطبيق") ? "تطبيق جوال" : "";
      if (value) {
        const option = $$('input[name="projectType"]', form).find((input) => input.value === value);
        if (option) option.checked = true;
      }
    }
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      document.body.classList.add("is-locked");
    }
    if (currentStep === 1) {
      window.setTimeout(() => {
        const preferred = $('input[name="projectType"]:checked', form) || firstFieldFor(1);
        preferred?.focus({ preventScroll: true });
      }, 60);
    }
  }

  $$("[data-open-brief]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      openBrief(button.dataset.preset || "");
    });
  });

  closeButtons.forEach((button) => button.addEventListener("click", () => dialog?.close()));

  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog?.addEventListener("close", () => {
    document.body.classList.remove("is-locked");
  });
  dialog?.addEventListener("cancel", () => {
    document.body.classList.remove("is-locked");
  });

  nextButton?.addEventListener("click", nextStep);
  prevButton?.addEventListener("click", previousStep);
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (currentStep < TOTAL_STEPS) {
      nextStep();
    } else {
      submitBrief();
    }
  });

  form?.addEventListener("input", (event) => {
    const name = event.target?.name;
    if (name) clearError(name);
    if (event.target?.type === "radio" && name === "projectType") clearError("projectType");
  });
  form?.addEventListener("change", (event) => {
    const name = event.target?.name;
    if (name) clearError(name);
  });

  $("#copy-brief-summary")?.addEventListener("click", async () => {
    const text = summaryText || (form ? buildSummary() : "");
    if (!text) return;
    const ok = await copyText(text);
    showToast(ok ? "تم نسخ ملخص الفكرة ✓" : "مقدرناش ننسخ تلقائيًا. جرّب تحدد النص وتنسخه.");
  });

  /* Keep keyboard focus inside the dialog and honor Escape */
  dialog?.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = $$(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      dialog
    ).filter((element) => element.offsetParent !== null && !element.hidden);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* ---------------------------------------------------------------
     FAQ — one open item at a time where details[name] is unsupported
     --------------------------------------------------------------- */
  const faqItems = $$(".faq-item");
  faqItems.forEach((item) => {
    item.addEventListener("toggle", () => {
      if (item.open) faqItems.forEach((other) => { if (other !== item) other.open = false; });
    });
  });
})();
