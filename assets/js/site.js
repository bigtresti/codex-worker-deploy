document.addEventListener("DOMContentLoaded", () => {
  const isMobileViewport = window.matchMedia("(max-width: 719px)").matches;
  const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isMobileContext = isMobileViewport || isMobileDevice;

  const menuToggle = document.querySelector("[data-menu-toggle]");
  const nav = document.querySelector("[data-nav]");

  if (menuToggle && nav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = nav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  document.querySelectorAll(".faq-item").forEach((item) => {
    const button = item.querySelector("button");
    if (!button) return;
    button.addEventListener("click", () => {
      const isOpen = item.classList.toggle("is-open");
      button.setAttribute("aria-expanded", String(isOpen));
    });
  });

  const forecastGrids = Array.from(
    new Set(
      Array.from(document.querySelectorAll("[data-forecast-card]"))
        .map((card) => card.closest(".mini-blog-grid"))
        .filter(Boolean)
    )
  );

  const getForecastCards = (grid) =>
    Array.from(grid.querySelectorAll("[data-forecast-card]"));

  const getOrderedForecastCards = (grid) =>
    getForecastCards(grid).sort(
      (left, right) =>
        Number(left.getAttribute("data-forecast-original-index") || "0") -
        Number(right.getAttribute("data-forecast-original-index") || "0")
    );

  const removeForecastPlaceholders = (grid) => {
    grid.querySelectorAll("[data-forecast-placeholder]").forEach((node) => node.remove());
  };

  const createForecastPlaceholder = () => {
    const placeholder = document.createElement("div");
    placeholder.className = "forecast-card-placeholder";
    placeholder.setAttribute("data-forecast-placeholder", "");
    placeholder.setAttribute("aria-hidden", "true");
    return placeholder;
  };

  const setForecastCardState = (card, isOpen) => {
    const button = card.querySelector("[data-forecast-toggle]");
    const panel = card.querySelector("[data-forecast-panel]");
    card.classList.toggle("is-open", isOpen);
    if (button) {
      button.classList.toggle("is-open", isOpen);
      button.setAttribute("aria-expanded", String(isOpen));
      button.setAttribute("aria-label", isOpen ? "Свернуть прогноз" : "Показать прогноз");
    }
    if (panel) {
      panel.setAttribute("aria-hidden", String(!isOpen));
    }
  };

  const restoreForecastOrder = (grid) => {
    removeForecastPlaceholders(grid);
    getOrderedForecastCards(grid).forEach((card) => grid.appendChild(card));
  };

  const getForecastColumnCount = (grid) => {
    const template = window.getComputedStyle(grid).gridTemplateColumns;
    if (!template || template === "none") return 1;
    return template.split(" ").filter(Boolean).length || 1;
  };

  const animateForecastLayout = (grid, mutate) => {
    const cards = getForecastCards(grid);
    const first = new Map(cards.map((card) => [card, card.getBoundingClientRect()]));
    mutate();
    const last = new Map(cards.map((card) => [card, card.getBoundingClientRect()]));

    cards.forEach((card) => {
      const before = first.get(card);
      const after = last.get(card);
      if (!before || !after) return;

      const deltaX = before.left - after.left;
      const deltaY = before.top - after.top;
      if (Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5) return;

      card.animate(
        [
          { transform: `translate(${deltaX}px, ${deltaY}px)` },
          { transform: "translate(0, 0)" },
        ],
        {
          duration: 340,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }
      );
    });
  };

  const layoutForecastCards = (grid, targetCard = null) => {
    removeForecastPlaceholders(grid);

    const orderedCards = getOrderedForecastCards(grid);
    if (!targetCard) {
      orderedCards.forEach((card) => grid.appendChild(card));
      return;
    }

    const columns = getForecastColumnCount(grid);
    const currentIndex = orderedCards.indexOf(targetCard);
    if (currentIndex < 0 || columns <= 1) {
      orderedCards.forEach((card) => grid.appendChild(card));
      return;
    }

    const rowStartIndex = Math.floor(currentIndex / columns) * columns;
    const rowCards = orderedCards.slice(rowStartIndex, rowStartIndex + columns);
    const rowColumnIndex = currentIndex - rowStartIndex;
    const cardsBeforeRow = orderedCards.slice(0, rowStartIndex);
    const cardsAfterRow = orderedCards.slice(rowStartIndex + columns);
    const deferredRowCards = rowCards.filter((card) => card !== targetCard);

    cardsBeforeRow.forEach((card) => grid.appendChild(card));

    for (let index = 0; index < rowColumnIndex; index += 1) {
      grid.appendChild(createForecastPlaceholder());
    }

    grid.appendChild(targetCard);

    for (let index = rowColumnIndex + 1; index < columns; index += 1) {
      grid.appendChild(createForecastPlaceholder());
    }

    deferredRowCards.forEach((card) => grid.appendChild(card));
    cardsAfterRow.forEach((card) => grid.appendChild(card));
  };

  const syncOpenForecastCard = (grid, targetCard = null) => {
    animateForecastLayout(grid, () => {
      layoutForecastCards(grid, null);
      getForecastCards(grid).forEach((card) => {
        setForecastCardState(card, false);
      });

      if (!targetCard) return;

      layoutForecastCards(grid, targetCard);
      setForecastCardState(targetCard, true);
    });
  };

  forecastGrids.forEach((grid) => {
    getForecastCards(grid).forEach((card) => {
      const button = card.querySelector("[data-forecast-toggle]");
      if (!button) return;

      button.addEventListener("click", () => {
        const isOpen = card.classList.contains("is-open");
        syncOpenForecastCard(grid, isOpen ? null : card);
      });
    });
  });

  let forecastResizeFrame = null;
  window.addEventListener("resize", () => {
    if (forecastResizeFrame) {
      window.cancelAnimationFrame(forecastResizeFrame);
    }

    forecastResizeFrame = window.requestAnimationFrame(() => {
      forecastResizeFrame = null;
      forecastGrids.forEach((grid) => {
        const openCard = grid.querySelector("[data-forecast-card].is-open");
        if (openCard) {
          syncOpenForecastCard(grid, openCard);
        } else {
          restoreForecastOrder(grid);
        }
      });
    });
  });

  document.querySelectorAll("[data-current-year]").forEach((node) => {
    node.textContent = new Date().getFullYear();
  });

  const analyzeBlogImagePadding = (img) => {
    const figure = img.closest(".mini-blog-image");
    if (!figure || !img.naturalWidth || !img.naturalHeight) return;

    try {
      const sampleSize = 96;
      const canvas = document.createElement("canvas");
      canvas.width = sampleSize;
      canvas.height = sampleSize;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
      const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
      const rows = [];

      for (let y = 0; y < sampleSize; y += 1) {
        const luminances = [];

        for (let x = 0; x < sampleSize; x += 1) {
          const offset = (y * sampleSize + x) * 4;
          const r = data[offset];
          const g = data[offset + 1];
          const b = data[offset + 2];
          const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          luminances.push(luminance);
        }

        const mean = luminances.reduce((sum, value) => sum + value, 0) / luminances.length;
        const variance =
          luminances.reduce((sum, value) => sum + (value - mean) ** 2, 0) / luminances.length;

        rows.push({ mean, variance });
      }

      const middleRows = rows.slice(Math.floor(sampleSize * 0.38), Math.floor(sampleSize * 0.62));
      const middleMean =
        middleRows.reduce((sum, row) => sum + row.mean, 0) / Math.max(1, middleRows.length);

      let bottomPadRows = 0;
      let previousMean = null;

      for (let y = sampleSize - 1; y >= Math.floor(sampleSize * 0.45); y -= 1) {
        const row = rows[y];
        const isUniformLightBand =
          row.mean > middleMean + 18 &&
          row.mean > 146 &&
          row.variance < 520 &&
          (previousMean === null || Math.abs(row.mean - previousMean) < 16);

        if (!isUniformLightBand) {
          if (bottomPadRows > 0) break;
          continue;
        }

        bottomPadRows += 1;
        previousMean = row.mean;
      }

      const padRatio = bottomPadRows / sampleSize;
      if (padRatio < 0.06) return;

      const scale = Math.min(1.22, 1 + padRatio * 0.9);
      const shift = Math.min(11, Math.max(3, padRatio * 46));

      figure.classList.add("image-has-bottom-pad");
      figure.style.setProperty("--blog-image-scale", scale.toFixed(3));
      figure.style.setProperty("--blog-image-shift", `-${shift.toFixed(2)}%`);
    } catch (error) {
      // If canvas sampling fails, keep the original image untouched.
    }
  };

  document.querySelectorAll(".mini-blog-image img").forEach((img) => {
    const runAnalysis = () => analyzeBlogImagePadding(img);
    if (img.complete) {
      runAnalysis();
    } else {
      img.addEventListener("load", runAnalysis, { once: true });
    }
  });

  document.querySelectorAll("[data-press-swap]").forEach((figure) => {
    const img = figure.querySelector("img");
    const hotspot = figure.querySelector(".hero-photo-hotspot");
    const defaultSrc = figure.getAttribute("data-default-src");
    const pressedSrc = figure.getAttribute("data-pressed-src");
    if (!img || !hotspot || !defaultSrc || !pressedSrc) return;

    const preload = new Image();
    preload.src = pressedSrc;

    let isPressed = false;

    const showPressed = () => {
      img.src = pressedSrc;
    };

    const showDefault = () => {
      img.src = defaultSrc;
    };

    const release = () => {
      if (!isPressed) return;
      isPressed = false;
      showDefault();
    };

    hotspot.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      isPressed = true;
      showPressed();
      hotspot.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });

    hotspot.addEventListener("pointerup", release);
    hotspot.addEventListener("pointercancel", release);
    hotspot.addEventListener("lostpointercapture", release);
    hotspot.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") {
        release();
      }
    });
    hotspot.addEventListener("blur", release);
    window.addEventListener("pointerup", release);
  });

  const revealNodes = Array.from(
    document.querySelectorAll(
      ".section-head, .section-head-visual, .section-illustration, .grid-2 > .card, .grid-3 > .card, .grid-4 > .card, .service-featured, .service-group-block, .service-illustration-card, .faq-item, .cta-banner, .article-teaser, .page-hero-grid > *, .steps > .step, .testimonial-card"
    )
  );

  revealNodes.forEach((node, index) => {
    node.setAttribute("data-reveal", "");
    node.style.setProperty("--reveal-delay", `${(index % 6) * 55}ms`);
  });

  document.querySelectorAll(".section-illustration").forEach((node, index) => {
    const shift = index % 2 === 0 ? "42px" : "-42px";
    const rotate = index % 2 === 0 ? "74deg" : "-74deg";
    node.style.setProperty("--mobile-illustration-shift", shift);
    node.style.setProperty("--mobile-illustration-rotate", rotate);
  });

  const mobileRevealOnly = isMobileViewport;

  if (mobileRevealOnly && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
    );

    revealNodes.forEach((node) => revealObserver.observe(node));
  } else {
    revealNodes.forEach((node) => node.classList.add("is-visible"));
  }

  document.querySelectorAll("[data-carousel]").forEach((carousel) => {
    const track = carousel.querySelector("[data-carousel-track]");
    if (!track) return;

    const originalCards = Array.from(track.children);
    if (!originalCards.length) return;

    const backdrop = document.createElement("div");
    backdrop.className = "carousel-backdrop";
    const backdropTrack = document.createElement("div");
    backdropTrack.className = "carousel-backdrop-track";
    backdrop.appendChild(backdropTrack);
    carousel.prepend(backdrop);

    for (let i = 0; i < 20; i += 1) {
      const backCard = document.createElement("div");
      backCard.className = "carousel-backdrop-card";
      backCard.innerHTML = '<img src="assets/img/back_design.jpg" alt="" aria-hidden="true">';
      backdropTrack.appendChild(backCard);
    }

    originalCards.forEach((card) => {
      if (card.querySelector(".testimonial-stars")) return;
      const stars = document.createElement("div");
      stars.className = "testimonial-stars";
      stars.setAttribute("aria-label", "5 из 5");
      stars.innerHTML =
        "<span>&#9733;</span><span>&#9733;</span><span>&#9733;</span><span>&#9733;</span><span>&#9733;</span>";
      card.prepend(stars);
    });

    for (let i = originalCards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [originalCards[i], originalCards[j]] = [originalCards[j], originalCards[i]];
    }

    let autoFrame = null;
    let timeCursor = 0;
    let lastTick = performance.now();
    let motionFactor = 1;
    let targetMotionFactor = 1;
    let bounceMax = 0;
    const legDuration = 64000;

    const measure = () => {
      bounceMax = Math.max(0, track.scrollWidth - track.clientWidth);
      track.scrollLeft = Math.max(0, Math.min(bounceMax, track.scrollLeft));
    };

    const updateBackdrop = () => {
      const ratio = bounceMax > 0 ? track.scrollLeft / bounceMax : 0;
      const travel = Math.max(0, backdropTrack.scrollWidth - carousel.clientWidth);
      const reverseRatio = 1 - Math.pow(ratio, 1.08);
      backdropTrack.style.transform = `translate3d(${-travel * reverseRatio}px, 0, 0)`;
    };

    const tick = (now) => {
      const delta = now - lastTick;
      lastTick = now;
      motionFactor += (targetMotionFactor - motionFactor) * 0.035;
      if (Math.abs(motionFactor - targetMotionFactor) < 0.001) {
        motionFactor = targetMotionFactor;
      }
      timeCursor += delta * motionFactor;
      const fullCycle = legDuration * 2;
      const cycleProgress = ((timeCursor % fullCycle) + fullCycle) % fullCycle;
      const normalized = cycleProgress / fullCycle;
      const easedRatio = 0.5 - 0.5 * Math.cos(normalized * Math.PI * 2);
      track.scrollLeft = bounceMax * easedRatio;
      updateBackdrop();
      autoFrame = window.requestAnimationFrame(tick);
    };

    measure();
    autoFrame = window.requestAnimationFrame((now) => {
      lastTick = now;
      tick(now);
    });

    const pause = () => {
      targetMotionFactor = 0;
    };

    const resume = () => {
      targetMotionFactor = 1;
    };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", resume);

    window.addEventListener("resize", () => {
      measure();
      updateBackdrop();
    });

    window.addEventListener("beforeunload", () => {
      if (autoFrame) {
        window.cancelAnimationFrame(autoFrame);
      }
    });
  });

  const toTelegramDeepLink = (rawUrl) => {
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      if (parsed.hostname !== "t.me" && parsed.hostname !== "telegram.me") return null;
      const domain = parsed.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
      if (!domain) return null;
      const text = parsed.searchParams.get("text");
      let deepLink = `tg://resolve?domain=${encodeURIComponent(domain)}`;
      if (text) {
        deepLink += `&text=${encodeURIComponent(text)}`;
      }
      return deepLink;
    } catch (error) {
      return null;
    }
  };

  document.querySelectorAll('a[href^="https://t.me/"], a[href^="http://t.me/"], a[href^="https://telegram.me/"]').forEach((link) => {
    const deepLink = toTelegramDeepLink(link.href);
    if (!deepLink || !isMobileContext) return;
    link.dataset.telegramWebHref = link.href;
    link.href = deepLink;
    link.removeAttribute("target");
    link.removeAttribute("rel");
  });

  const requestModal = document.querySelector("[data-request-modal]");
  const requestForm = requestModal?.querySelector("[data-request-form]");
  const requestStatus = requestModal?.querySelector("[data-request-status]");
  const requestSuccess = requestModal?.querySelector("[data-request-success]");
  const requestSubmit = requestModal?.querySelector("[data-request-submit]");
  const requestContactField = requestForm?.elements?.contact;
  const requestNameField = requestForm?.elements?.name;
  const requestQuestionField = requestForm?.elements?.question;
  const requestAutoGrowFields = Array.from(
    requestForm?.querySelectorAll("textarea[data-autogrow]") || []
  );
  let requestActiveTrigger = null;

  const syncAutoGrowField = (field) => {
    if (!(field instanceof HTMLTextAreaElement)) return;
    field.style.height = "0px";
    field.style.height = `${field.scrollHeight}px`;
  };

  requestAutoGrowFields.forEach((field) => {
    syncAutoGrowField(field);
    field.addEventListener("input", () => {
      syncAutoGrowField(field);
    });
  });

  const setRequestStatus = (message = "", tone = "") => {
    if (!requestStatus) return;
    requestStatus.textContent = message;
    requestStatus.classList.remove("is-error", "is-success");
    if (tone) {
      requestStatus.classList.add(tone);
    }
  };

  const setRequestSuccessState = (enabled) => {
    if (!requestModal) return;
    requestModal.classList.toggle("is-success-state", Boolean(enabled));
    if (requestSuccess) {
      requestSuccess.setAttribute("aria-hidden", enabled ? "false" : "true");
    }
  };

  const openRequestModal = (trigger = null) => {
    if (!requestModal) return;
    requestActiveTrigger = trigger;
    setRequestSuccessState(false);
    requestModal.classList.add("is-open");
    requestModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    setRequestStatus("");
    requestAutoGrowFields.forEach((field) => {
      syncAutoGrowField(field);
    });
    window.setTimeout(() => {
      requestContactField?.focus();
    }, 30);
  };

  const closeRequestModal = () => {
    if (!requestModal) return;
    requestModal.classList.remove("is-open");
    requestModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    setRequestSuccessState(false);
    setRequestStatus("");
    if (requestActiveTrigger) {
      requestActiveTrigger.focus();
      requestActiveTrigger = null;
    }
  };

  document.querySelectorAll("[data-request-open]").forEach((button) => {
    button.addEventListener("click", () => {
      openRequestModal(button);
    });
  });

  requestModal?.querySelectorAll("[data-request-close]").forEach((button) => {
    button.addEventListener("click", () => {
      closeRequestModal();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && requestModal?.classList.contains("is-open")) {
      closeRequestModal();
    }
  });

  requestForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const contact = String(requestContactField?.value || "").trim();
    const name = String(requestNameField?.value || "").trim();
    const question = String(requestQuestionField?.value || "").trim();

    if (!contact || !name || !question) {
      setRequestStatus("Пожалуйста, заполните все три поля.", "is-error");
      return;
    }

    if (requestSubmit) {
      requestSubmit.disabled = true;
      requestSubmit.textContent = "Отправляем...";
    }
    setRequestSuccessState(false);
    setRequestStatus("Отправляем заявку...");

    try {
      const response = await fetch("/api/contact-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contact,
          name,
          question,
          sourcePage: window.location.href,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || "Не удалось отправить заявку.");
      }

      requestForm.reset();
      requestAutoGrowFields.forEach((field) => {
        syncAutoGrowField(field);
      });
      setRequestStatus("");
      setRequestSuccessState(true);
      window.setTimeout(() => {
        closeRequestModal();
      }, 2500);
    } catch (error) {
      setRequestStatus(error.message || "Не удалось отправить заявку. Попробуйте ещё раз.", "is-error");
    } finally {
      if (requestSubmit) {
        requestSubmit.disabled = false;
        requestSubmit.textContent = "Отправить";
      }
    }
  });

  const stickyOfferDismissed = sessionStorage.getItem("sticky-offer-dismissed") === "1";

  if (!document.querySelector("[data-sticky-offer]") && !stickyOfferDismissed) {
    const stickyOffer = document.createElement("aside");
    const offerMessage = encodeURIComponent(
      "\u041d\u0438\u043a\u0430, \u043f\u0440\u0438\u0432\u0435\u0442! \u0425\u043e\u0447\u0443 \u0443\u0441\u043f\u0435\u0442\u044c \u0437\u0430\u043a\u0430\u0437\u0430\u0442\u044c \u0441\u0438\u043d\u0430\u0441\u0442\u0440\u0438\u044e \u043f\u043e \u0430\u043a\u0446\u0438\u0438 5000\u0440\u0443\u0431."
    );
    stickyOffer.className = "sticky-offer";
    stickyOffer.setAttribute("data-sticky-offer", "");
    stickyOffer.innerHTML = `
      <button class="sticky-offer-close" type="button" aria-label="Закрыть баннер">&times;</button>
      <a class="sticky-offer-link" href="https://t.me/NLitva9?text=${offerMessage}" target="_blank" rel="noopener">
        <span class="sticky-offer-kicker">&#x1F4AB; \u041f\u043e\u0434\u0445\u043e\u0434\u0438\u0442\u0435 \u043b\u0438 \u0432\u044b \u0434\u0440\u0443\u0433 \u0434\u0440\u0443\u0433\u0443?</span>
        <strong class="sticky-offer-title">\u0421\u0438\u043d\u0430\u0441\u0442\u0440\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0440\u0430\u0437\u0431\u043e\u0440 \u0441\u0435\u0439\u0447\u0430\u0441 5&nbsp;000&nbsp;&#x20bd;</strong>
        <span class="sticky-offer-price">\u0432\u043c\u0435\u0441\u0442\u043e 6&nbsp;000</span>
        <span class="sticky-offer-cta">Успеть до <time class="sticky-offer-deadline"></time> <span aria-hidden="true">&rarr;</span></span>
      </a>
    `;
    const offerMonthFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Moscow",
      year: "numeric",
      month: "numeric",
    });
    const offerDeadlineFormatter = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
    });
    const offerDeadline = stickyOffer.querySelector(".sticky-offer-deadline");
    const updateOfferDeadline = () => {
      const parts = offerMonthFormatter.formatToParts(new Date());
      const year = Number(parts.find((part) => part.type === "year").value);
      const month = Number(parts.find((part) => part.type === "month").value);
      const monthEnd = new Date(Date.UTC(year, month, 0));
      const deadline = monthEnd.toISOString().slice(0, 10);
      if (offerDeadline.dateTime === deadline) return;
      offerDeadline.dateTime = deadline;
      offerDeadline.textContent = offerDeadlineFormatter.format(monthEnd);
    };
    updateOfferDeadline();
    document.body.appendChild(stickyOffer);
    const revealStickyOffer = () => {
      if (window.scrollY > window.innerHeight * 0.9) {
        stickyOffer.classList.add("is-visible");
        window.removeEventListener("scroll", revealStickyOffer);
      }
    };
    window.addEventListener("scroll", revealStickyOffer, { passive: true });
    revealStickyOffer();
    window.setInterval(updateOfferDeadline, 60_000);
    document.addEventListener("visibilitychange", updateOfferDeadline);

    const stickyOfferLink = stickyOffer.querySelector(".sticky-offer-link");
    const stickyOfferClose = stickyOffer.querySelector(".sticky-offer-close");
    if (stickyOfferLink && isMobileContext) {
      const deepLink = toTelegramDeepLink(stickyOfferLink.href);
      if (deepLink) {
        stickyOfferLink.href = deepLink;
        stickyOfferLink.removeAttribute("target");
        stickyOfferLink.removeAttribute("rel");
      }
    }

    if (isMobileContext) {
      let startX = 0;
      let currentX = 0;
      let dragging = false;
      let suppressClick = false;

      const resetStickyOffer = () => {
        stickyOffer.classList.remove("is-dragging");
        stickyOffer.style.transform = "";
      };

      const dismissStickyOffer = () => {
        stickyOffer.classList.remove("is-dragging");
        stickyOffer.classList.add("is-dismissed");
        stickyOffer.style.transform = "";
        sessionStorage.setItem("sticky-offer-dismissed", "1");
      };

      stickyOffer.addEventListener("touchstart", (event) => {
        if (!event.touches.length) return;
        startX = event.touches[0].clientX;
        currentX = startX;
        dragging = true;
        suppressClick = false;
        stickyOffer.classList.add("is-dragging");
      }, { passive: true });

      stickyOffer.addEventListener("touchmove", (event) => {
        if (!dragging || !event.touches.length) return;
        currentX = event.touches[0].clientX;
        const deltaX = Math.max(0, currentX - startX);
        if (deltaX > 10) {
          suppressClick = true;
        }
        stickyOffer.style.transform = `translate3d(${deltaX}px, 0, 0)`;
      }, { passive: true });

      stickyOffer.addEventListener("touchend", () => {
        if (!dragging) return;
        dragging = false;
        const deltaX = Math.max(0, currentX - startX);
        const threshold = Math.min(140, Math.max(84, stickyOffer.offsetWidth * 0.32));
        if (deltaX >= threshold) {
          dismissStickyOffer();
          return;
        }
        resetStickyOffer();
      });

      stickyOffer.addEventListener("touchcancel", () => {
        dragging = false;
        resetStickyOffer();
      });

      stickyOffer.addEventListener("click", (event) => {
        if (!suppressClick) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick = false;
      }, true);
    }

    if (stickyOfferClose) {
      stickyOfferClose.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        stickyOffer.classList.remove("is-dragging");
        stickyOffer.classList.add("is-dismissed");
        stickyOffer.style.transform = "";
        sessionStorage.setItem("sticky-offer-dismissed", "1");
      });
    }
  }
});
