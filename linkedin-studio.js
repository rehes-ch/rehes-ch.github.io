// REHES Calls & Opportunities Hub + Client-Side LinkedIn PNG Graphic Studio
document.addEventListener("DOMContentLoaded", () => {
  const callsData = window.REHES_CALLS;
  const callsGrid = document.getElementById("callsGrid");
  if (!callsData || !callsGrid) return;

  const statusEl = document.getElementById("callsAgentStatus");
  const catTabs = document.getElementById("callsCategoryTabs");
  const regionPills = document.getElementById("callsRegionPills");
  const searchInput = document.getElementById("callsSearch");
  const roundupBtn = document.getElementById("generateRoundupBtn");
  const exitCoordBtn = document.getElementById("exitCoordinatorBtn");

  // Private Coordinator Mode (visible only to Pınar via ?coordinator=pinar)
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("coordinator") === "pinar") {
    localStorage.setItem("rehes_coordinator", "1");
  }
  const isCoordinator = localStorage.getItem("rehes_coordinator") === "1";

  if (isCoordinator) {
    document.querySelectorAll(".coordinator-only").forEach((el) => {
      el.style.display = "inline-flex";
    });
  }

  if (exitCoordBtn) {
    exitCoordBtn.addEventListener("click", () => {
      localStorage.removeItem("rehes_coordinator");
      window.location.href = window.location.pathname;
    });
  }

  // LinkedIn Studio Modal elements
  const studioModal = document.getElementById("linkedinStudioModal");
  const studioClose = document.getElementById("closeStudioModal");
  const studioCanvas = document.getElementById("linkedinCanvas");
  const studioDownload = document.getElementById("downloadLinkedinPng");
  const studioCaption = document.getElementById("linkedinCaptionBox");
  const studioCopyCaption = document.getElementById("copyLinkedinCaption");
  const studioCopyFeedback = document.getElementById("studioCopyFeedback");
  const studioFormatSelect = document.getElementById("studioFormat");
  const studioThemeSelect = document.getElementById("studioTheme");

  if (statusEl) {
    statusEl.textContent = `Updated ${callsData.lastUpdated}`;
  }

  let activeCategory = "positions";
  let activeRegion = "all";
  let searchQuery = "";
  let currentStudioMode = "roundup"; // "single" | "roundup"
  let currentStudioItem = null;

  const CATEGORIES = [
    { key: "positions", label: "Positions" },
    { key: "publications", label: "Papers & Chapters" },
    { key: "events", label: "Events & Conferences" },
    { key: "all", label: "All" }
  ];

  const REGIONS = [
    { key: "all", label: "All Regions" },
    { key: "CH", label: "Switzerland (CH)" },
    { key: "Europe", label: "Europe" },
    { key: "World", label: "World" }
  ];

  const CAT_LABELS = {
    positions: "Position / Fellowship",
    publications: "Call for Papers / Chapters",
    events: "Event / Conference"
  };

  const getFilteredItems = () => {
    const q = searchQuery.trim().toLowerCase();
    return callsData.items.filter((item) => {
      const okCat = activeCategory === "all" || item.category === activeCategory;
      const okReg = activeRegion === "all" || item.region === activeRegion;
      const okQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.organization.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(q));
      return okCat && okReg && okQ;
    });
  };

  const getDeadlineBadge = (iso) => {
    if (!iso) return { text: "Open", urgent: false };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dl = new Date(iso + "T00:00:00");
    const days = Math.ceil((dl - today) / (1000 * 60 * 60 * 24));
    if (days < 0) return { text: "Closed", urgent: false };
    if (days <= 14) return { text: `${days}d left · Closing soon`, urgent: true };
    if (days <= 45) return { text: `${days} days left`, urgent: false };
    return { text: "Open", urgent: false };
  };

  const renderFilters = () => {
    catTabs.innerHTML = CATEGORIES.map((c) => {
      const count =
        c.key === "all"
          ? callsData.items.length
          : callsData.items.filter((i) => i.category === c.key).length;
      return `<button class="calls-tab-btn ${c.key === activeCategory ? "active" : ""}" data-cat="${c.key}" role="tab" aria-selected="${c.key === activeCategory}">${c.label}<span class="calls-tab-count">(${count})</span></button>`;
    }).join("");
    catTabs.querySelectorAll("button").forEach((b) =>
      b.addEventListener("click", () => {
        activeCategory = b.dataset.cat;
        renderFilters();
        renderCalls();
      })
    );

    regionPills.innerHTML = REGIONS.map(
      (r) =>
        `<button class="filter-pill ${r.key === activeRegion ? "active" : ""}" data-reg="${r.key}">${r.label}</button>`
    ).join("");
    regionPills.querySelectorAll("button").forEach((b) =>
      b.addEventListener("click", () => {
        activeRegion = b.dataset.reg;
        renderFilters();
        renderCalls();
      })
    );
  };

  const renderCalls = () => {
    const items = getFilteredItems();
    if (!items.length) {
      callsGrid.innerHTML = `<div style="padding:24px; color:var(--ink-soft);">No calls match the current filter.</div>`;
      return;
    }

    callsGrid.innerHTML = items
      .map((item) => {
        const badge = getDeadlineBadge(item.deadline);
        return `
          <div class="call-row">
            <div class="call-row-region">
              <span class="region-badge ${item.region === "CH" ? "region-badge-ch" : ""}">${item.region}</span>
            </div>
            <div class="call-row-main">
              <h4 class="call-row-title">${item.title}</h4>
              <div class="call-row-meta">${item.organization} · ${item.location}</div>
              <p class="call-row-summary">${item.summary}</p>
            </div>
            <div class="call-row-deadline">
              <span>${item.deadlineLabel}</span>
              <span class="deadline-pill ${badge.urgent ? "deadline-urgent" : ""}">${badge.text}</span>
            </div>
            <div class="call-row-actions">
              <a href="${item.url}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Details ↗</a>
              ${isCoordinator ? `<button type="button" class="btn btn-navy btn-sm single-png-btn" data-id="${item.id}">PNG ↓</button>` : ""}
            </div>
          </div>
        `;
      })
      .join("");

    callsGrid.querySelectorAll(".single-png-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = callsData.items.find((x) => x.id === btn.dataset.id);
        if (found) openStudio("single", found);
      });
    });
  };

  // --- HTML5 Canvas LinkedIn Graphic Renderer ---
  const wrapLines = (ctx, text, maxWidth, maxLines = 4) => {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
        if (lines.length === maxLines - 1) break;
      }
    }
    if (current) lines.push(current);
    if (lines.length > maxLines) lines.length = maxLines;
    return lines;
  };

  const drawLinkedInGraphic = () => {
    if (!studioCanvas) return;
    const format = studioFormatSelect ? studioFormatSelect.value : "square";
    const theme = studioThemeSelect ? studioThemeSelect.value : "swiss";

    const W = format === "portrait" ? 1080 : 1200;
    const H = format === "portrait" ? 1350 : 1200;
    studioCanvas.width = W;
    studioCanvas.height = H;
    const ctx = studioCanvas.getContext("2d");

    const isDark = theme === "navy";
    const bg = isDark ? "#0F274D" : "#F8F7F4";
    const cardBg = isDark ? "#173361" : "#FFFFFF";
    const ink = isDark ? "#FFFFFF" : "#14171F";
    const muted = isDark ? "rgba(255,255,255,0.78)" : "#4B5160";
    const border = isDark ? "rgba(255,255,255,0.16)" : "#E2DFD7";
    const red = "#D51E24";

    // Canvas Background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Top Swiss Red Accent Bar
    ctx.fillStyle = red;
    ctx.fillRect(0, 0, W, 18);

    const pad = 76;

    // REHES Box Mark
    ctx.fillStyle = isDark ? "#FFFFFF" : "#FFFFFF";
    ctx.fillRect(pad, 64, 158, 52);
    ctx.strokeStyle = red;
    ctx.lineWidth = 4;
    ctx.strokeRect(pad, 64, 158, 52);
    ctx.fillStyle = red;
    ctx.font = "800 30px Inter, Arial, sans-serif";
    ctx.fillText("REHES", pad + 22, 101);

    // Top Right Tag
    ctx.fillStyle = isDark ? "#FFB4B7" : red;
    ctx.font = "600 22px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("#REHESWeeklyTuesday", W - pad, 98);
    ctx.textAlign = "left";

    // Subtitle under logo
    ctx.fillStyle = muted;
    ctx.font = "500 20px Inter, Arial, sans-serif";
    ctx.fillText("Research on Higher Education and Science in Switzerland", pad, 150);

    // Divider line
    ctx.fillStyle = border;
    ctx.fillRect(pad, 174, W - pad * 2, 2);

    if (currentStudioMode === "single" && currentStudioItem) {
      const it = currentStudioItem;
      let y = 240;

      // Category + Region Pill
      const pillText = `${it.region.toUpperCase()}  ·  ${(CAT_LABELS[it.category] || it.category).toUpperCase()}`;
      ctx.font = "600 20px 'JetBrains Mono', monospace";
      const pillW = ctx.measureText(pillText).width + 36;
      ctx.fillStyle = isDark ? "rgba(213,30,36,0.28)" : "#FDF1F1";
      ctx.fillRect(pad, y - 30, pillW, 44);
      ctx.fillStyle = isDark ? "#FFB4B7" : red;
      ctx.fillText(pillText, pad + 18, y);

      y += 74;
      // Title
      ctx.fillStyle = ink;
      ctx.font = "700 50px Georgia, serif";
      const titleLines = wrapLines(ctx, it.title, W - pad * 2, 4);
      for (const line of titleLines) {
        ctx.fillText(line, pad, y);
        y += 64;
      }

      y += 14;
      // Organization & Location
      ctx.fillStyle = isDark ? "#BFD4F5" : "#0F274D";
      ctx.font = "600 28px Inter, Arial, sans-serif";
      const orgLines = wrapLines(ctx, `${it.organization} — ${it.location}`, W - pad * 2, 2);
      for (const line of orgLines) {
        ctx.fillText(line, pad, y);
        y += 38;
      }

      y += 22;
      // Summary
      ctx.fillStyle = muted;
      ctx.font = "400 26px Inter, Arial, sans-serif";
      const sumLines = wrapLines(ctx, it.summary, W - pad * 2, 4);
      for (const line of sumLines) {
        ctx.fillText(line, pad, y);
        y += 38;
      }

      // Deadline Callout Box
      const boxY = H - 270;
      ctx.fillStyle = cardBg;
      ctx.fillRect(pad, boxY, W - pad * 2, 112);
      ctx.fillStyle = red;
      ctx.fillRect(pad, boxY, 10, 112);
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, boxY, W - pad * 2, 112);

      ctx.fillStyle = isDark ? "#FFB4B7" : red;
      ctx.font = "600 18px 'JetBrains Mono', monospace";
      ctx.fillText("DEADLINE", pad + 32, boxY + 42);
      ctx.fillStyle = ink;
      ctx.font = "700 32px Inter, Arial, sans-serif";
      ctx.fillText(it.deadlineLabel, pad + 32, boxY + 86);
    } else {
      // WEEKLY ROUNDUP MODE (Top 4 filtered items)
      const list = getFilteredItems().slice(0, 4);
      let y = 236;
      const heading =
        activeCategory === "all"
          ? "Higher Education Calls & Opportunities"
          : `Higher Education · ${CATEGORIES.find((c) => c.key === activeCategory)?.label || ""}`;

      ctx.fillStyle = ink;
      ctx.font = "700 44px Georgia, serif";
      ctx.fillText(heading, pad, y);

      ctx.fillStyle = muted;
      ctx.font = "500 22px Inter, Arial, sans-serif";
      const regText = activeRegion === "all" ? "Switzerland · Europe · World" : `Region: ${activeRegion}`;
      ctx.fillText(`${regText}  ·  Updated ${callsData.lastUpdated}`, pad, y + 40);

      y += 82;
      const cardH = Math.floor((H - y - 165) / Math.max(list.length, 1)) - 18;

      list.forEach((it) => {
        ctx.fillStyle = cardBg;
        ctx.fillRect(pad, y, W - pad * 2, cardH);
        ctx.fillStyle = it.region === "CH" ? red : "#0F274D";
        ctx.fillRect(pad, y, 8, cardH);
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pad, y, W - pad * 2, cardH);

        ctx.fillStyle = isDark ? "#FFB4B7" : red;
        ctx.font = "600 17px 'JetBrains Mono', monospace";
        ctx.fillText(
          `${it.region.toUpperCase()} · ${(CAT_LABELS[it.category] || "").toUpperCase()}`,
          pad + 26,
          y + 34
        );

        ctx.fillStyle = isDark ? "#BFD4F5" : "#0F274D";
        ctx.font = "600 18px Inter, Arial, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(it.deadlineLabel, W - pad - 24, y + 34);
        ctx.textAlign = "left";

        ctx.fillStyle = ink;
        ctx.font = "700 25px Georgia, serif";
        const tLines = wrapLines(ctx, it.title, W - pad * 2 - 52, 2);
        let ty = y + 70;
        for (const l of tLines) {
          ctx.fillText(l, pad + 26, ty);
          ty += 32;
        }

        ctx.fillStyle = muted;
        ctx.font = "500 19px Inter, Arial, sans-serif";
        ctx.fillText(`${it.organization} · ${it.location}`, pad + 26, y + cardH - 20);

        y += cardH + 18;
      });
    }

    // Footer Bar
    ctx.fillStyle = border;
    ctx.fillRect(pad, H - 104, W - pad * 2, 2);
    ctx.fillStyle = ink;
    ctx.font = "600 22px 'JetBrains Mono', monospace";
    ctx.fillText("rehes-ch.github.io/calls.html", pad, H - 56);
    ctx.fillStyle = muted;
    ctx.font = "500 20px Inter, Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("REHES · Swiss Higher Education Research Network", W - pad, H - 56);
    ctx.textAlign = "left";

    // Update Download link
    if (studioDownload) {
      const slug =
        currentStudioMode === "single" && currentStudioItem
          ? currentStudioItem.id
          : `REHES-Weekly-Calls-${callsData.lastUpdated}`;
      studioDownload.download = `${slug}.png`;
      studioDownload.href = studioCanvas.toDataURL("image/png");
    }
  };

  const buildLinkedInCaption = () => {
    if (currentStudioMode === "single" && currentStudioItem) {
      const it = currentStudioItem;
      return [
        `#REHESWeeklyTuesday | ${CAT_LABELS[it.category] || "Opportunity"} (${it.region})`,
        "",
        `${it.title}`,
        `${it.organization} — ${it.location}`,
        `Deadline: ${it.deadlineLabel}`,
        "",
        it.summary,
        "",
        `Details: ${it.url}`,
        `More calls in higher education & science: https://rehes-ch.github.io/calls.html`,
        "",
        "#REHES #HigherEducationResearch #SwissHigherEducation #SciencePolicy #AcademicJobs"
      ].join("\n");
    }

    const list = getFilteredItems().slice(0, 4);
    const bullets = list
      .map((it) => `• [${it.region}] ${it.title} (${it.organization}) — Deadline: ${it.deadlineLabel}`)
      .join("\n");
    return [
      `#REHESWeeklyTuesday | Higher Education & Science Opportunities`,
      "",
      "A selection of open positions, calls for papers/chapters, and upcoming events across Switzerland, Europe, and internationally:",
      "",
      bullets,
      "",
      "Browse all open calls and deadlines on the REHES portal:",
      "https://rehes-ch.github.io/calls.html",
      "",
      "Have a call, vacancy, or event to share? Write to pinar.eldemir@usi.ch.",
      "",
      "#REHES #HigherEducationResearch #SwissHigherEducation #SciencePolicy #CallForPapers"
    ].join("\n");
  };

  const openStudio = (mode, item = null) => {
    currentStudioMode = mode;
    currentStudioItem = item;
    if (studioCopyFeedback) studioCopyFeedback.classList.remove("show");
    if (studioCaption) studioCaption.value = buildLinkedInCaption();
    drawLinkedInGraphic();
    if (studioModal) studioModal.classList.add("open");
  };

  const closeStudio = () => {
    if (studioModal) studioModal.classList.remove("open");
  };

  if (roundupBtn) roundupBtn.addEventListener("click", () => openStudio("roundup"));
  if (studioClose) studioClose.addEventListener("click", closeStudio);
  if (studioModal) {
    studioModal.addEventListener("click", (e) => {
      if (e.target === studioModal) closeStudio();
    });
  }
  if (studioFormatSelect) studioFormatSelect.addEventListener("change", drawLinkedInGraphic);
  if (studioThemeSelect) studioThemeSelect.addEventListener("change", drawLinkedInGraphic);
  if (studioCopyCaption && studioCaption) {
    studioCopyCaption.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(studioCaption.value);
        if (studioCopyFeedback) studioCopyFeedback.classList.add("show");
      } catch {
        studioCaption.select();
        document.execCommand("copy");
        if (studioCopyFeedback) studioCopyFeedback.classList.add("show");
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderCalls();
    });
  }

  renderFilters();
  renderCalls();
});
