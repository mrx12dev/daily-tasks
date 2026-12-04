(function () {
  const STORAGE_KEYS = {
    TASKS: "weekly_routine_rolling_4w_v1",
    INITIALIZED: "weekly_routine_rolling_4w_init_v1",
  };

  const TOTAL_WEEKS = 4; // Always display a 4-week rolling time span
  const MONTH_NAMES = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const DAY_NAMES_BY_JS_DAY = [
    { full: "Sunday", short: "SUN" },
    { full: "Monday", short: "MON" },
    { full: "Tuesday", short: "TUE" },
    { full: "Wednesday", short: "WED" },
    { full: "Thursday", short: "THU" },
    { full: "Friday", short: "FRI" },
    { full: "Saturday", short: "SAT" },
  ];

  // DOM References
  const swipeViewport = document.getElementById("swipeViewport");
  const weekRowsContainer = document.getElementById("weekRowsContainer");
  const rollingSpanBadge = document.getElementById("rollingSpanBadge");
  const weekRangeLabel = document.getElementById("weekRangeLabel");
  const weekCounterBadge = document.getElementById("weekCounterBadge");
  const weekTrackPills = document.getElementById("weekTrackPills");
  const prevWeekBtn = document.getElementById("prevWeekBtn");
  const nextWeekBtn = document.getElementById("nextWeekBtn");
  const jumpStartBtn = document.getElementById("jumpStartBtn");
  const jumpStartLabel = document.getElementById("jumpStartLabel");
  const progressCounter = document.getElementById("progressCounter");
  const clearCompletedBtn = document.getElementById("clearCompletedBtn");
  const toastContainer = document.getElementById("toastContainer");

  // Application State
  let tasks = [];
  let currentWeekIndex = 0;
  let slideDirection = null;
  let lastClearedBackup = null;
  let draggedTaskId = null;
  let activeWeekMondayISO = null;

  /**
   * Format local Date object to YYYY-MM-DD
   */
  function toISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  /**
   * Format local Date object as "Nov 27"
   */
  function formatShortDate(dateObj) {
    return `${MONTH_NAMES[dateObj.getMonth()]} ${dateObj.getDate()}`;
  }

  /**
   * Get the Monday of the week for a given Date (local time, midnight)
   */
  function getMondayOfWeek(dateObj) {
    const d = new Date(
      dateObj.getFullYear(),
      dateObj.getMonth(),
      dateObj.getDate(),
    );
    const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  /**
   * Get today's local ISO string (YYYY-MM-DD)
   */
  function getRealTodayISO() {
    return toISODate(new Date());
  }

  /**
   * Build 4 rolling weeks starting from Monday of the current week.
   * Past weeks before this Monday are excluded, and future weeks appear infinitely as weeks advance.
   */
  function buildRollingFourWeeks() {
    const startMonday = getMondayOfWeek(new Date());
    const weeks = [];
    let cursor = new Date(startMonday);

    for (let w = 0; w < TOTAL_WEEKS; w++) {
      const days = [];
      for (let i = 0; i < 7; i++) {
        const iso = toISODate(cursor);
        const dayMeta = DAY_NAMES_BY_JS_DAY[cursor.getDay()];
        days.push({
          iso,
          dayName: dayMeta.full,
          dayShort: dayMeta.short,
          dateLabel: formatShortDate(cursor),
          year: cursor.getFullYear(),
        });
        cursor.setDate(cursor.getDate() + 1);
      }

      const firstDay = days[0];
      const lastDay = days[days.length - 1];
      const rangeLabel =
        firstDay.year === lastDay.year
          ? `${firstDay.dateLabel} – ${lastDay.dateLabel}, ${lastDay.year}`
          : `${firstDay.dateLabel}, ${firstDay.year} – ${lastDay.dateLabel}, ${lastDay.year}`;

      weeks.push({ days, rangeLabel });
    }

    return weeks;
  }

  let WEEKS = buildRollingFourWeeks();
  activeWeekMondayISO = WEEKS[0].days[0].iso;

  /**
   * Update top header badge showing the active 4-week rolling span
   */
  function updateRollingSpanBadge() {
    const firstDay = WEEKS[0].days[0];
    const lastWeek = WEEKS[WEEKS.length - 1];
    const lastDay = lastWeek.days[lastWeek.days.length - 1];
    rollingSpanBadge.textContent = `${firstDay.dateLabel} – ${lastDay.dateLabel}, ${lastDay.year} (4 Weeks)`;
  }

  /**
   * Automatically prune any tasks belonging to past weeks that have disappeared
   */
  function pruneExpiredTasks() {
    const cutoffISO = WEEKS[0].days[0].iso;
    const beforeCount = tasks.length;
    tasks = tasks.filter((t) => t.date >= cutoffISO);
    if (tasks.length !== beforeCount) {
      saveTasks();
    }
  }

  /**
   * Seed starter tasks relative to today so first launch always shows live examples
   */
  function getSeedTasks() {
    const today = new Date();
    const todayIso = toISODate(today);

    const tomorrow = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 1,
    );
    const tomorrowIso = toISODate(tomorrow);

    const dayAfter = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 2,
    );
    const dayAfterIso = toISODate(dayAfter);

    return [
      {
        id: "seed-1",
        date: todayIso,
        period: "morning",
        text: "Morning coffee & review week goals",
        completed: false,
      },
      {
        id: "seed-2",
        date: todayIso,
        period: "morning",
        text: "Deep work block (90 mins)",
        completed: false,
      },
      {
        id: "seed-3",
        date: todayIso,
        period: "night",
        text: "Prep tomorrow’s priorities & desk",
        completed: false,
      },
      {
        id: "seed-4",
        date: tomorrowIso,
        period: "morning",
        text: "30-min workout / mobility session",
        completed: false,
      },
      {
        id: "seed-5",
        date: tomorrowIso,
        period: "night",
        text: "Read 20 pages before sleep",
        completed: false,
      },
      {
        id: "seed-6",
        date: dayAfterIso,
        period: "morning",
        text: "Inbox zero & task audit",
        completed: false,
      },
    ];
  }

  /**
   * Load tasks from localStorage and purge expired past-week entries
   */
  function loadTasks() {
    try {
      const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
      const raw = localStorage.getItem(STORAGE_KEYS.TASKS);

      if (!initialized) {
        tasks = getSeedTasks();
        localStorage.setItem(STORAGE_KEYS.INITIALIZED, "true");
        saveTasks();
        return;
      }

      tasks = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(tasks)) tasks = [];
      pruneExpiredTasks();
    } catch (err) {
      console.error("Failed to load tasks:", err);
      tasks = [];
    }
  }

  /**
   * Persist tasks array to localStorage
   */
  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    } catch (err) {
      console.error("Failed to save tasks:", err);
    }
  }

  /**
   * Show a sleek non-blocking toast notification (optionally with an Undo button)
   */
  function showToast(message, onUndo = null) {
    toastContainer.innerHTML = "";
    const toast = document.createElement("div");
    toast.className =
      "pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#1A202C] text-slate-100 border border-[#222836] shadow-2xl text-xs font-medium task-animate";

    const msgSpan = document.createElement("span");
    msgSpan.textContent = message;
    toast.appendChild(msgSpan);

    if (typeof onUndo === "function") {
      const undoBtn = document.createElement("button");
      undoBtn.type = "button";
      undoBtn.textContent = "Undo";
      undoBtn.className =
        "px-2.5 py-1 rounded-lg bg-[#D7FF00] text-[#0B0D12] font-bold hover:bg-[#e3ff47] transition-colors";
      undoBtn.addEventListener("click", () => {
        onUndo();
        toast.remove();
      });
      toast.appendChild(undoBtn);
    }

    toastContainer.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 4200);
  }

  /**
   * Add a new task to a specific date and period ('morning' | 'night')
   */
  function addTask(dateIso, period, rawText) {
    const text = rawText.trim();
    if (!text) return;

    const newTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: dateIso,
      period,
      text,
      completed: false,
    };

    tasks.push(newTask);
    slideDirection = null;
    saveTasks();
    renderAll();
  }

  /**
   * Move a dragged task to a target date (and optionally target period)
   */
  function moveTask(taskId, targetDateIso, targetPeriod = null) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;

    const nextPeriod = targetPeriod || target.period;
    if (target.date === targetDateIso && target.period === nextPeriod) return;

    target.date = targetDateIso;
    target.period = nextPeriod;

    // Re-append so it appears cleanly at the end of the target slot
    tasks = tasks.filter((t) => t.id !== taskId);
    tasks.push(target);

    slideDirection = null;
    saveTasks();
    renderAll();
  }

  /**
   * Toggle completed status of a task
   */
  function toggleTask(taskId) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;

    target.completed = !target.completed;
    slideDirection = null;
    saveTasks();
    renderAll();
  }

  /**
   * Delete a single task by ID
   */
  function deleteTask(taskId) {
    const idx = tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;

    tasks.splice(idx, 1);
    slideDirection = null;
    saveTasks();
    renderAll();
  }

  /**
   * Clear all completed tasks in the currently active week (with Undo support)
   */
  function clearCompletedInCurrentWeek() {
    const activeWeek = WEEKS[currentWeekIndex];
    if (!activeWeek) return;

    const activeDates = new Set(activeWeek.days.map((d) => d.iso));
    const removed = tasks.filter((t) => activeDates.has(t.date) && t.completed);
    if (removed.length === 0) return;

    lastClearedBackup = [...tasks];
    tasks = tasks.filter((t) => !(activeDates.has(t.date) && t.completed));
    slideDirection = null;
    saveTasks();
    renderAll();

    showToast(
      `Cleared ${removed.length} completed ${removed.length === 1 ? "task" : "tasks"}`,
      () => {
        if (lastClearedBackup) {
          tasks = lastClearedBackup;
          lastClearedBackup = null;
          saveTasks();
          renderAll();
        }
      },
    );
  }

  /**
   * Navigate to a target week index (0 .. 3) with slide animation
   */
  function goToWeek(targetIndex) {
    if (
      targetIndex < 0 ||
      targetIndex >= WEEKS.length ||
      targetIndex === currentWeekIndex
    ) {
      return;
    }
    slideDirection = targetIndex > currentWeekIndex ? "next" : "prev";
    currentWeekIndex = targetIndex;
    renderAll();
  }

  /**
   * Synchronize swipeViewport height dynamically with weekRowsContainer content height
   */
  function syncViewportHeight() {
    if (!swipeViewport || !weekRowsContainer) return;
    const styles = window.getComputedStyle(swipeViewport);
    const padTop = parseFloat(styles.paddingTop) || 0;
    const padBottom = parseFloat(styles.paddingBottom) || 0;
    const contentHeight = weekRowsContainer.offsetHeight;
    swipeViewport.style.height = `${contentHeight + padTop + padBottom}px`;
  }

  const viewportResizeObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => syncViewportHeight())
      : null;

  if (viewportResizeObserver && weekRowsContainer) {
    viewportResizeObserver.observe(weekRowsContainer);
  }

  /**
   * Render 4 clickable week progress pills inside the header week slider
   */
  function renderWeekTrackPills() {
    weekTrackPills.innerHTML = "";

    WEEKS.forEach((week, idx) => {
      const isCurrent = idx === currentWeekIndex;
      const isThisWeek = idx === 0;

      const pill = document.createElement("button");
      pill.type = "button";
      pill.title = `Week ${idx + 1}: ${week.rangeLabel}${isThisWeek ? " (Current Week)" : ""}`;
      pill.setAttribute(
        "aria-label",
        `Jump to Week ${idx + 1}: ${week.rangeLabel}`,
      );

      if (isCurrent) {
        pill.className =
          "h-2 w-7 rounded-full bg-[#D7FF00] shadow-[0_0_10px_rgba(215,255,0,0.6)] transition-all duration-200";
      } else if (isThisWeek) {
        pill.className =
          "h-2 w-3 rounded-full bg-[#D7FF00]/45 hover:bg-[#D7FF00] transition-all duration-200";
      } else {
        pill.className =
          "h-2 w-2.5 rounded-full bg-[#222836] hover:bg-slate-500 transition-all duration-200";
      }

      pill.addEventListener("click", () => goToWeek(idx));
      weekTrackPills.appendChild(pill);
    });
  }

  /**
   * Attach HTML5 Drag-and-Drop target listeners to a Morning or Night slot zone
   */
  function bindSlotDropZone(zoneEl, dayIso, period) {
    const activeClass =
      period === "morning"
        ? "drop-zone-active-morning"
        : "drop-zone-active-night";

    zoneEl.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "move";
      }
      zoneEl.classList.add(activeClass);
    });

    zoneEl.addEventListener("dragleave", (e) => {
      if (!zoneEl.contains(e.relatedTarget)) {
        zoneEl.classList.remove(activeClass);
      }
    });

    zoneEl.addEventListener("drop", (e) => {
      e.preventDefault();
      zoneEl.classList.remove(activeClass);
      const taskId =
        (e.dataTransfer && e.dataTransfer.getData("text/plain")) ||
        draggedTaskId;
      if (taskId) {
        moveTask(taskId, dayIso, period);
      }
    });
  }

  /**
   * Build either the Morning or Night cell inside a Day Row
   */
  function createPeriodZone(dayObj, period) {
    const isMorning = period === "morning";
    const slotTasks = tasks.filter(
      (t) => t.date === dayObj.iso && t.period === period,
    );

    const zone = document.createElement("div");
    zone.className = [
      "flex flex-col justify-between gap-3 px-4 py-3.5 min-w-0 h-full transition-colors",
      isMorning
        ? "bg-gradient-to-r from-[#FF9F1C]/[0.05] to-transparent border-b md:border-b-0 md:border-l border-[#222836]"
        : "bg-gradient-to-r from-[#8B5CF6]/[0.06] to-transparent md:border-l border-[#222836]",
    ].join(" ");

    bindSlotDropZone(zone, dayObj.iso, period);

    // Mobile-only Period Subheader (hidden on md+ where top legend bar is visible)
    const mobileSubHeader = document.createElement("div");
    mobileSubHeader.className = "flex md:hidden items-center justify-between";
    if (isMorning) {
      mobileSubHeader.innerHTML = `
            <span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FF9F1C]">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="4"></circle>
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
              </svg>
              <span>Morning</span>
            </span>
            <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FF9F1C]/15 text-[#FF9F1C]">${slotTasks.length}</span>
          `;
    } else {
      mobileSubHeader.innerHTML = `
            <span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A78BFA]">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
              </svg>
              <span>Night</span>
            </span>
            <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#8B5CF6]/15 text-[#C4B5FD]">${slotTasks.length}</span>
          `;
    }
    zone.appendChild(mobileSubHeader);

    // Roomy Task Pills / Chips Container
    const taskList = document.createElement("div");
    taskList.className =
      "flex-1 flex flex-wrap items-start content-start gap-2 min-h-[76px]";

    if (slotTasks.length === 0) {
      const placeholder = document.createElement("span");
      placeholder.className =
        "text-xs text-slate-600 italic py-1 pointer-events-none";
      placeholder.textContent = isMorning
        ? "No morning tasks — drop or add below"
        : "No night tasks — drop or add below";
      taskList.appendChild(placeholder);
    } else {
      slotTasks.forEach((task) => {
        const chip = document.createElement("div");
        chip.draggable = true;
        chip.className = [
          "group inline-flex items-center gap-2 max-w-full px-3 py-1.5 rounded-xl border text-xs transition-all cursor-grab active:cursor-grabbing task-animate select-none",
          task.completed
            ? "bg-[#0B0D12]/65 border-[#1C212E] opacity-60"
            : isMorning
              ? "bg-[#1A202C] border-[#293244] hover:border-[#FF9F1C]/70"
              : "bg-[#1A202C] border-[#293244] hover:border-[#8B5CF6]/70",
        ].join(" ");

        // Drag Start / End Handlers
        chip.addEventListener("dragstart", (e) => {
          draggedTaskId = task.id;
          chip.classList.add("task-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", task.id);
          }
        });

        chip.addEventListener("dragend", () => {
          draggedTaskId = null;
          chip.classList.remove("task-dragging");
          document
            .querySelectorAll(
              ".drop-zone-active-morning, .drop-zone-active-night, .drop-zone-active-day",
            )
            .forEach((el) => {
              el.classList.remove(
                "drop-zone-active-morning",
                "drop-zone-active-night",
                "drop-zone-active-day",
              );
            });
        });

        // Subtle Grip Icon
        const gripIcon = document.createElement("span");
        gripIcon.className =
          "text-slate-600 group-hover:text-slate-400 shrink-0 text-[10px] leading-none";
        gripIcon.innerHTML = '<i class="fa-solid fa-grip-vertical"></i>';

        // Check Toggle Circle/Square
        const checkBox = document.createElement("span");
        checkBox.className = [
          "w-3.5 h-3.5 rounded shrink-0 flex items-center justify-center border transition-colors cursor-pointer",
          task.completed
            ? "bg-[#D7FF00] border-[#D7FF00] text-[#0B0D12]"
            : isMorning
              ? "border-slate-500 group-hover:border-[#FF9F1C]"
              : "border-slate-500 group-hover:border-[#8B5CF6]",
        ].join(" ");

        if (task.completed) {
          checkBox.innerHTML = `
                <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" stroke-width="3.2" viewBox="0 0 24 24">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              `;
        }

        // Task Label
        const textSpan = document.createElement("span");
        textSpan.textContent = task.text;
        textSpan.className =
          "truncate max-w-[220px] sm:max-w-[270px] lg:max-w-[240px] xl:max-w-[320px] leading-tight cursor-pointer " +
          (task.completed
            ? "line-through text-slate-500"
            : "text-slate-100 font-medium");
        textSpan.title = `${task.text} (Drag to move to another day)`;

        // Delete Button
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.title = "Delete task";
        delBtn.setAttribute("aria-label", "Delete task");
        delBtn.className =
          "shrink-0 w-4 h-4 rounded-md flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 transition-colors ml-0.5";
        delBtn.innerHTML = `
              <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            `;
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          deleteTask(task.id);
        });

        chip.addEventListener("click", () => toggleTask(task.id));

        chip.appendChild(gripIcon);
        chip.appendChild(checkBox);
        chip.appendChild(textSpan);
        chip.appendChild(delBtn);
        taskList.appendChild(chip);
      });
    }

    zone.appendChild(taskList);

    // Compact Inline Quick-Add Input Bar
    const form = document.createElement("form");
    form.className = "flex items-center gap-2 shrink-0 pt-1";

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = isMorning
      ? "+ Add morning task..."
      : "+ Add night task...";
    input.setAttribute(
      "aria-label",
      `Add ${period} task for ${dayObj.dayName} ${dayObj.dateLabel}`,
    );
    input.className = [
      "w-full min-w-0 px-3 py-1.5 rounded-lg text-xs bg-[#0B0D12]/85 text-slate-100 placeholder-slate-500 border border-[#222836] focus:outline-none transition-colors",
      isMorning ? "focus:border-[#FF9F1C]" : "focus:border-[#8B5CF6]",
    ].join(" ");

    const addBtn = document.createElement("button");
    addBtn.type = "submit";
    addBtn.title = `Add ${period} task`;
    addBtn.setAttribute("aria-label", `Add ${period} task`);
    addBtn.className = [
      "shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-all active:scale-95",
      isMorning
        ? "bg-[#FF9F1C]/15 text-[#FF9F1C] hover:bg-[#FF9F1C] hover:text-[#0B0D12]"
        : "bg-[#8B5CF6]/20 text-[#C4B5FD] hover:bg-[#8B5CF6] hover:text-white",
    ].join(" ");
    addBtn.innerHTML = `
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
        `;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (input.value.trim()) {
        addTask(dayObj.iso, period, input.value);
      }
    });

    form.appendChild(input);
    form.appendChild(addBtn);
    zone.appendChild(form);

    return zone;
  }

  /**
   * Render active week header, slider controls, and stacked horizontal day rows
   */
  function renderAll() {
    // Automatically roll forward if the real-world week has changed while open
    const latestMondayISO = toISODate(getMondayOfWeek(new Date()));
    if (latestMondayISO !== activeWeekMondayISO) {
      WEEKS = buildRollingFourWeeks();
      activeWeekMondayISO = latestMondayISO;
      currentWeekIndex = 0;
      pruneExpiredTasks();
    }

    updateRollingSpanBadge();

    const activeWeek = WEEKS[currentWeekIndex];
    const todayIso = getRealTodayISO();

    // Update Week Slider UI
    weekRangeLabel.textContent = activeWeek.rangeLabel;
    weekCounterBadge.textContent = `W${currentWeekIndex + 1} / ${WEEKS.length}`;
    prevWeekBtn.disabled = currentWeekIndex === 0;
    nextWeekBtn.disabled = currentWeekIndex === WEEKS.length - 1;

    // Show "This Week" jump button whenever viewing W2, W3, or W4
    if (currentWeekIndex !== 0) {
      jumpStartLabel.textContent = `This Week (${formatShortDate(new Date())})`;
      jumpStartBtn.classList.remove("hidden");
      jumpStartBtn.classList.add("inline-flex");
    } else {
      jumpStartBtn.classList.add("hidden");
      jumpStartBtn.classList.remove("inline-flex");
    }

    renderWeekTrackPills();

    // Update active week task stats
    const activeWeekDates = new Set(activeWeek.days.map((d) => d.iso));
    const weekTasks = tasks.filter((t) => activeWeekDates.has(t.date));
    const weekDone = weekTasks.filter((t) => t.completed).length;

    progressCounter.textContent = `${weekDone} / ${weekTasks.length}`;
    clearCompletedBtn.disabled = weekDone === 0;

    // Apply slide direction animation on weekRowsContainer
    weekRowsContainer.classList.remove("slide-next", "slide-prev");
    if (slideDirection === "next") {
      void weekRowsContainer.offsetWidth;
      weekRowsContainer.classList.add("slide-next");
    } else if (slideDirection === "prev") {
      void weekRowsContainer.offsetWidth;
      weekRowsContainer.classList.add("slide-prev");
    }

    // Render One Horizontal Row Per Day
    weekRowsContainer.innerHTML = "";

    activeWeek.days.forEach((dayObj) => {
      const dayTasksCount = tasks.filter((t) => t.date === dayObj.iso).length;
      const isToday = dayObj.iso === todayIso;
      const isPastDay = dayObj.iso < todayIso;

      const row = document.createElement("section");
      row.className = [
        "grid grid-cols-1 md:grid-cols-[132px_1fr_1fr] items-stretch min-h-[148px] rounded-2xl bg-[#141821] overflow-hidden transition-all",
        isToday ? "shadow-row-start" : "shadow-row-obsidian",
        isPastDay ? "opacity-75" : "",
      ].join(" ");

      // Left Day Info Cell (also acts as a drop zone keeping the task's original period)
      const dayCell = document.createElement("div");
      dayCell.className = [
        "px-4 py-3.5 flex md:flex-col items-center md:items-start justify-between md:justify-center gap-1.5 shrink-0 border-b md:border-b-0 transition-all",
        isToday
          ? "bg-[#D7FF00] text-[#0B0D12] border-[#D7FF00]"
          : "bg-[#191F2B] text-slate-100 border-[#222836]",
      ].join(" ");

      dayCell.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        dayCell.classList.add("drop-zone-active-day");
      });

      dayCell.addEventListener("dragleave", (e) => {
        if (!dayCell.contains(e.relatedTarget)) {
          dayCell.classList.remove("drop-zone-active-day");
        }
      });

      dayCell.addEventListener("drop", (e) => {
        e.preventDefault();
        dayCell.classList.remove("drop-zone-active-day");
        const taskId =
          (e.dataTransfer && e.dataTransfer.getData("text/plain")) ||
          draggedTaskId;
        if (taskId) {
          moveTask(taskId, dayObj.iso, null);
        }
      });

      const dayTopWrap = document.createElement("div");
      dayTopWrap.className =
        "flex md:flex-col items-baseline md:items-start gap-2 md:gap-0.5";

      const dayShortEl = document.createElement("h2");
      dayShortEl.className =
        "text-sm font-extrabold tracking-wide leading-none";
      dayShortEl.textContent = dayObj.dayShort;

      const dateLabelEl = document.createElement("span");
      dateLabelEl.className = isToday
        ? "text-xs font-semibold text-[#0B0D12]/85"
        : "text-xs font-medium text-slate-400";
      dateLabelEl.textContent = dayObj.dateLabel;

      dayTopWrap.appendChild(dayShortEl);
      dayTopWrap.appendChild(dateLabelEl);
      dayCell.appendChild(dayTopWrap);

      if (isToday) {
        const activeBadge = document.createElement("span");
        activeBadge.className =
          "mt-0 md:mt-1 px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-[#0B0D12] text-[#D7FF00]";
        activeBadge.textContent = "Today";
        dayCell.appendChild(activeBadge);
      } else {
        const countBadge = document.createElement("span");
        countBadge.className =
          "mt-0 md:mt-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#0B0D12]/70 text-slate-400";
        countBadge.textContent =
          dayTasksCount === 1 ? "1 task" : `${dayTasksCount} tasks`;
        dayCell.appendChild(countBadge);
      }

      row.appendChild(dayCell);

      // Morning Zone
      row.appendChild(createPeriodZone(dayObj, "morning"));

      // Night Zone
      row.appendChild(createPeriodZone(dayObj, "night"));

      weekRowsContainer.appendChild(row);
    });

    // Recalculate viewport height after DOM update
    requestAnimationFrame(syncViewportHeight);
  }

  window.addEventListener("resize", syncViewportHeight);

  // Re-check rolling date window whenever tab regains focus
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      renderAll();
    }
  });

  // Button Event Listeners
  prevWeekBtn.addEventListener("click", () => goToWeek(currentWeekIndex - 1));
  nextWeekBtn.addEventListener("click", () => goToWeek(currentWeekIndex + 1));
  jumpStartBtn.addEventListener("click", () => goToWeek(0));
  clearCompletedBtn.addEventListener("click", clearCompletedInCurrentWeek);

  // Keyboard Left/Right Arrow Navigation (ignored while typing inside an input)
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement
      ? document.activeElement.tagName.toLowerCase()
      : "";
    if (tag === "input" || tag === "textarea") return;

    if (e.key === "ArrowLeft") {
      goToWeek(currentWeekIndex - 1);
    } else if (e.key === "ArrowRight") {
      goToWeek(currentWeekIndex + 1);
    }
  });

  // Touch Horizontal Swipe Support for sliding between weeks
  let touchStartX = 0;
  let touchStartY = 0;

  swipeViewport.addEventListener(
    "touchstart",
    (e) => {
      if (e.changedTouches && e.changedTouches.length > 0) {
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
      }
    },
    { passive: true },
  );

  swipeViewport.addEventListener(
    "touchend",
    (e) => {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].screenX - touchStartX;
      const dy = e.changedTouches[0].screenY - touchStartY;

      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) {
          goToWeek(currentWeekIndex + 1);
        } else {
          goToWeek(currentWeekIndex - 1);
        }
      }
    },
    { passive: true },
  );

  // Boot Application
  loadTasks();
  renderAll();
})();
