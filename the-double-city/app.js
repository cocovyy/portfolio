"use strict";
const $ = (s, p = document) => p.querySelector(s),
  $$ = (s, p = document) => [...p.querySelectorAll(s)];
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const announce = (text) => {
  const live = $(".live-status");
  if (live) live.textContent = text;
};
// Shared navigation: ordinary page links also work without JavaScript.
const menu = $(".menu-toggle"),
  nav = $("#site-nav");
function closeMenu(returnFocus = false) {
  menu.setAttribute("aria-expanded", "false");
  nav.classList.remove("is-open");
  menu.querySelector("span").textContent = "＋";
  if (returnFocus) menu.focus();
}
menu.addEventListener("click", () => {
  const open = menu.getAttribute("aria-expanded") !== "true";
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("is-open", open);
  menu.querySelector("span").textContent = open ? "−" : "＋";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    e.preventDefault();
    closeMenu(true);
  }
});
nav.addEventListener("click", (e) => {
  if (e.target.closest("a")) closeMenu();
});
matchMedia("(min-width: 761px)").addEventListener("change", (e) => {
  if (e.matches) closeMenu();
});
document.addEventListener("click", (e) => {
  if (
    menu.getAttribute("aria-expanded") === "true" &&
    !e.target.closest(".site-header")
  )
    closeMenu();
});

// The collage moves only in response to a deliberate gaze change or scrolling.
const hero = $(".hero");
if (hero) {
  $$("[data-gaze]").forEach((button) =>
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      const body = button.dataset.gaze === "body";
      printSlip(body);
      hero.classList.toggle("gaze-body", body);
      $$("[data-gaze]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      announce(
        body
          ? "身体视角：人物放大，图像位置发生偏移"
          : "系统视角：道路与结构恢复原有位置",
      );
    }),
  );
  // Narrow strips borrow the next photographic layer, then leave the frame.
  function printSlip(body) {
    hero.querySelectorAll(".hero-slip").forEach(slip => slip.remove());
    if (motion.matches) return;
    const scene = hero.querySelector(".hero-scene");
    for (const [index, top] of [23, 48, 70].entries()) {
      const strip = document.createElement("i");
      strip.className = "hero-slip";
      strip.style.backgroundImage = "url(website-assets/photography/" + (body ? "crowd" : "road") + ".webp)";
      strip.style.clipPath = "polygon(0 " + top + "%,100% " + (top-14) + "%,100% " + (top-6) + "%,0 " + (top+8) + "%)";
      scene.append(strip);
      const sign = index % 2 ? 1 : -1;
      const animation = strip.animate([
        {transform:"translateX(" + sign*16 + "%)", opacity:0},
        {transform:"translateX(" + sign*5 + "%)", opacity:0.96, offset:.25},
        {transform:"translateX(" + sign*-5 + "%)", opacity:0.80, offset:.68},
        {transform:"translateX(" + sign*-14 + "%)", opacity:0}
      ], {duration:670, delay:index*55, easing:"cubic-bezier(.2,.7,.25,1)"});
      animation.onfinish = () => strip.remove();
    }
  }
  let queued = false;
  function unfold() {
    queued = false;
    if (motion.matches) {
      hero.style.removeProperty("--unfold");
      return;
    }
    hero.style.setProperty(
      "--unfold",
      Math.min(1, scrollY / hero.offsetHeight).toFixed(3),
    );
  }
  addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(unfold);
      }
    },
    { passive: true },
  );
  motion.addEventListener("change", unfold);
}

const routeScenes = {
  direction: {
    key: "road",
    alt: "道路箭头、车道及中央绿化带，酸黄与深蓝调色",
    source: "AS043 / M2U00109.MPG / seek 5.030s",
    copy: "箭头把移动压缩成一个明确的指向。沿着画面的纵深，看车道如何划分去向。",
    word: "PASS<br>THROUGH",
    trace: "M850 540 780 380 695 260 610 190",
  },
  boundary: {
    key: "crosswalk",
    alt: "斑马线与道路边界，酸黄与深墨调色",
    source: "AS039 / M2U00105.MPG / seek 8.064s",
    copy: "一条线区分可以经过与需要等待的位置。从路面标记靠近身体所感知的空间边界。",
    word: "CROSS<br>THE LINE",
    trace: "M150 490 360 400 575 320 800 240",
  },
  waiting: {
    key: "crowd",
    alt: "等候通行的人群与车辆，珊瑚色与深墨调色",
    source: "AS037 / M2U00103.MPG / seek 29.952s",
    copy: "移动暂停时，身体开始聚集。观察画面中的人、车辆与信号，而不把单帧影像当作等待时长的测量。",
    word: "WAIT<br>HERE",
    trace: "M180 460 390 460 600 420 800 390",
  },
};
const tabs = $$("[data-route]");
function selectRoute(button) {
  const scene = routeScenes[button.dataset.route];
  tabs.forEach((b) => {
    const active = b === button;
    b.setAttribute("aria-selected", String(active));
    b.tabIndex = active ? 0 : -1;
  });
  $("#route-photo").src = `website-assets/photography/${scene.key}.webp`;
  $("#route-photo").alt = scene.alt;
  $("#route-source").textContent = scene.source;
  $("#route-description").textContent = scene.copy;
  $("#route-panel").setAttribute("aria-labelledby", button.id);
  $(".route-image-word").innerHTML = scene.word;
  const tracePath = $(".route-trace path");
  tracePath.setAttribute("d", scene.trace);
  const coordinates = scene.trace.match(/\d+/g).map(Number);
  $$(".route-trace circle").forEach((circle, i) => {
    circle.setAttribute("cx", coordinates[2 + i * 2]);
    circle.setAttribute("cy", coordinates[3 + i * 2]);
  });
  if (!motion.matches) {
    tracePath.getAnimations().forEach(animation => animation.cancel());
    const length = tracePath.getTotalLength();
    tracePath.animate([{strokeDasharray:length+" "+length,strokeDashoffset:length},{strokeDasharray:length+" "+length,strokeDashoffset:0}], {duration:640, easing:"ease-out"});
    $("#route-photo").getAnimations().forEach((animation) => animation.cancel());
    $("#route-photo").animate(
      [{ clipPath: "inset(0 70% 0 0)", transform: "translateX(-12px)" },
       { clipPath: "inset(0 0 0 0)", transform: "translateX(0)" }],
      { duration: 460, easing: "cubic-bezier(.22,.75,.2,1)" },
    );
  }
  announce(`${button.querySelector("strong").textContent}：${scene.copy}`);
}
tabs.forEach((button, index) => {
  button.addEventListener("click", () => selectRoute(button));
  button.addEventListener("keydown", (e) => {
    let i = index;
    if (e.key === "ArrowRight" || e.key === "ArrowDown")
      i = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
      i = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = tabs.length - 1;
    else return;
    e.preventDefault();
    selectRoute(tabs[i]);
    tabs[i].focus();
  });
});
const fracture = $(".fracture-control");
if (fracture) {
  fracture.disabled = false;
  fracture.addEventListener("click", () => {
    const cleared = fracture.getAttribute("aria-pressed") !== "true";
    fracture.setAttribute("aria-pressed", String(cleared));
    const figure = $("#fracture-image");
    figure.classList.toggle("is-cleared", cleared);
    $(".fracture-sheet", figure).setAttribute("aria-hidden", String(cleared));
    fracture.textContent = cleared ? "叠回近景" : "移开近景";
  });
}
const readings = {
  a: {
    key: "crosswalk",
    tag: "A / 通勤的阅读方式",
    title: "方向清晰，<br>身体如何通过？",
    copy: "从通行规则、道路划分与等待关系出发，观察空间如何组织一次移动。",
    alt: "道路斑马线与通行边界",
    source: "AS039 / M2U00105.MPG / seek 8.064s",
  },
  b: {
    key: "storefront",
    tag: "B / 漫游的阅读方式",
    title: "允许停留，<br>会看见什么？",
    copy: "从街面、遮挡、光线与注意力的转移出发，观察一次经过如何形成空间经验。",
    alt: "店铺街面与路旁空间的熔红色影像",
    source: "AS050 / M2U00116.MPG / seek 47.808s",
  },
};
$$("[data-reading]").forEach((button) =>
  button.addEventListener("click", () => {
    const r = readings[button.dataset.reading];
    $$("[data-reading]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b === button)),
    );
    $("#reading-photo").src = `website-assets/photography/${r.key}.webp`;
    $("#reading-photo").alt = r.alt;
    $("#reading-tag").textContent = r.tag;
    $("#reading-title").innerHTML = r.title;
    $("#reading-copy").textContent = r.copy;
    $("#reading-source").textContent = r.source;
    announce(r.tag);
  }),
);

const frames = [
  {
    key: "road",
    id: "AS043",
    title: "方向是清晰的",
    category: "order",
    file: "M2U00109.MPG",
    seek: "5.030",
    description:
      "道路、车道箭头与中央绿化带。强烈的酸黄高光把方向推到画面前景。",
    alt: "道路及车道箭头",
  },
  {
    key: "crowd",
    id: "AS037",
    title: "身体暂时聚集",
    category: "body",
    file: "M2U00103.MPG",
    seek: "29.952",
    description:
      "人群、骑行者与信号共同占据街面。珊瑚色与深墨把身体压成不稳定的明暗痕迹。",
    alt: "街面人群、骑行者及交通信号",
  },
  {
    key: "facade",
    id: "AS029",
    title: "重复的窗格",
    category: "order",
    file: "M2U00095.MPG",
    seek: "6.336",
    description: "建筑立面的窗格重复。钴蓝与纸白使原有的结构节奏更加清晰。",
    alt: "建筑立面重复的窗格",
  },
  {
    key: "night",
    id: "AS056",
    title: "失焦以后",
    category: "light",
    file: "M2U00122.MPG",
    seek: "129.096",
    description:
      "低照度下的失焦灯光。熔红、橙红与淡黄取代自然的暗部，让光点成为空间的残影。",
    alt: "夜间失焦的灯光",
  },
  {
    key: "crosswalk",
    id: "AS039",
    title: "越过这条线",
    category: "order",
    file: "M2U00105.MPG",
    seek: "8.064",
    description: "斑马线与道路边界。酸黄与深墨强调路面的方向与划分。",
    alt: "路面斑马线及通行边界",
  },
  {
    key: "reflection",
    id: "AS034",
    title: "城市的另一层",
    category: "body",
    file: "M2U00100.MPG",
    seek: "52.704",
    description:
      "反射表面与后方道路共同出现。色彩分离让多个空间层次在同一画面相遇。",
    alt: "反射表面与后方的道路",
  },
  {
    key: "sun",
    id: "AS051",
    title: "被光打断",
    category: "light",
    file: "M2U00117.MPG",
    seek: "19.008",
    description:
      "日光穿过树木。影部转为深蓝，高光保留纸白，曝光成为观看的断口。",
    alt: "树木之间强烈的日光",
  },
  {
    key: "storefront",
    id: "AS050",
    title: "在街面停一停",
    category: "body",
    file: "M2U00116.MPG",
    seek: "47.808",
    description: "店铺、街面与遮挡。熔红与淡黄的色层重新划分近处与远处。",
    alt: "街面店铺与遮挡关系",
  },
];
// Contact prints remain keyboard-accessible buttons; the viewer restores focus.
if ($("#archive-wall")) {
  let filter = "all",
    originals = false,
    current = 0,
    dialogOriginal = false,
    opener = null;
  const wall = $("#archive-wall"),
    dialog = $("#image-dialog");
  const scrim = $(".archive-scrim");
  const coveredContent = $$("#main > section, .site-footer, .skip-link");
  function setViewerOpen(open) {
    scrim.hidden = !open;
    coveredContent.forEach(element => { element.inert = open; });
  }
  const visibleFrames = () =>
    frames.filter((f) => filter === "all" || f.category === filter);
  const imagePath = (f, original) =>
    `website-assets/${original ? "original" : "photography"}/${f.key}.webp`;
  function renderArchive(animate = false) {
    wall.replaceChildren();
    const list = visibleFrames();
    wall.classList.toggle("is-filtered", filter !== "all");
    list.forEach((frame, index) => {
      const button = document.createElement("button");
      button.className = "archive-item";
      button.dataset.frame = frame.key;
      button.setAttribute("aria-label", `${frame.id} ${frame.title}，打开影像`);
      const figure = document.createElement("figure"),
        top = document.createElement("div");
      top.className = "frame-top";
      top.innerHTML = `<span>${frame.id} / ${originals ? "SOURCE FRAME" : "COLOUR SEPARATION"}</span><span>↗</span>`;
      const img = new Image();
      img.src = imagePath(frame, originals);
      img.alt =
        frame.alt + (originals ? "，未经艺术调色的源帧" : "，实验性调色");
      img.width = 1024;
      img.height = 576;
      img.loading = "lazy";
      img.decoding = "async";
      const caption = document.createElement("figcaption");
      caption.innerHTML = `<strong>${frame.title}</strong><span>seek ${frame.seek}s</span>`;
      figure.append(top, img, caption);
      button.append(figure);
      button.addEventListener("click", () => {
        history.pushState({ ...history.state, frameViewer: true }, "", "#frame-" + frame.key);
        showFrame(frame, button);
      });
      wall.append(button);
      if (animate && !motion.matches) {
        figure.animate(
          [{ clipPath: "inset(0 0 34% 0)", transform: "translateY(9px)" },
           { clipPath: "inset(0 0 0 0)", transform: "translateY(0)" }],
          { duration: 340, delay: index * 38, easing: "ease-out", fill: "backwards" },
        );
      }
    });
    $("#archive-count").textContent =
      String(list.length).padStart(2, "0") + " FRAMES / 点击影像翻阅";
  }
  const split = $("#layer-split");
  const stage = $(".compare-stage");
  function placeSplit() {
    const value = Number(split.value);
    const originalDominates = value >= 50;
    const treatment = value === 0 ? "COLOUR SEPARATION" : value === 100 ? "SOURCE FRAME" : "底片与色层对照";
    $("#dialog-id").textContent = frames[current].id + " / " + treatment;
    $("#dialog-layer").textContent = originalDominates ? "查看实验色层 ↗" : "查看未调色底片 ↗";
    $("#dialog-layer").setAttribute("aria-pressed", String(value === 100));
    stage.style.setProperty("--split", value + "%");
    split.setAttribute("aria-valuetext", "底片占 " + value + "%，实验色层占 " + (100 - value) + "%");
  }
  split.addEventListener("input", placeSplit);
  function updateDialog() {
    const shareStatus = $("#dialog-share-status");
    if (shareStatus) shareStatus.textContent = "";
    const f = frames[current],
      list = visibleFrames();
    $("#dialog-image").src = imagePath(f, dialogOriginal);
    $("#dialog-overlay").src = imagePath(f, !dialogOriginal);
    stage.classList.toggle("base-original", dialogOriginal);
    split.value = dialogOriginal ? 100 : 0;
    placeSplit();
    $("#dialog-image").alt =
      f.alt + (dialogOriginal ? "，未调色底片" : "，实验性调色");
    $("#dialog-title").textContent = f.title;
    $("#dialog-description").textContent = f.description;
    $("#dialog-file").textContent = "影像素材/" + f.file;
    $("#dialog-seek").textContent = f.seek + "s";
    $("#dialog-counter").textContent =
      String(list.indexOf(f) + 1).padStart(2, "0") +
      " / " +
      String(list.length).padStart(2, "0");
  }
  function moveFrame(step) {
    const list = visibleFrames(),
      idx = list.indexOf(frames[current]);
    current = frames.indexOf(list[(idx + step + list.length) % list.length]);
    history.replaceState(history.state, "", "#frame-" + frames[current].key);
    updateDialog();
  }
  function showFrame(frame, button) {
    opener = button;
    current = frames.indexOf(frame);
    dialogOriginal = originals;
    updateDialog();
    if (!dialog.open) {
      dialog.show();
      setViewerOpen(true);
      $("#dialog-close").focus({ preventScroll: true });
    }
  }
  function followFrameLink() {
    const frame = frames.find(item => location.hash === "#frame-" + item.key);
    if (frame) {
      if (!visibleFrames().includes(frame)) $("[data-filter=all]").click();
      showFrame(frame, wall.querySelector('[data-frame="' + frame.key + '"]'));
    } else if (dialog.open) {
      dismissFrame();
    }
  }
  $$("[data-filter]").forEach((button) =>
    button.addEventListener("click", () => {
      filter = button.dataset.filter;
      $$("[data-filter]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      renderArchive(true);
    }),
  );
  $("[data-original]").addEventListener("click", (e) => {
    originals = !originals;
    const b = e.currentTarget;
    b.setAttribute("aria-pressed", String(originals));
    b.querySelector("span").textContent = originals
      ? "查看色层 ↗"
      : "查看底片 ↗";
    renderArchive(true);
    announce(originals ? "已切换为未调色源帧" : "已切换为实验色层");
  });
  function dismissFrame() {
    setViewerOpen(false);
    dialog.close();
    opener?.focus({ preventScroll: true });
  }
  function closeViewer() {
    if (history.state?.frameViewer) {
      history.back();
    } else {
      history.replaceState(history.state, "", location.pathname + location.search);
      dismissFrame();
    }
  }
  const copyFrame = $("#dialog-copy");
  if (copyFrame && navigator.clipboard?.writeText) {
    copyFrame.hidden = false;
    copyFrame.addEventListener("click", async () => {
      const url = location.href;
      const status = $("#dialog-share-status");
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = "这帧的链接已复制";
      } catch {
        status.textContent = "可复制地址栏中的这帧链接";
      }
    });
  }
  $("#dialog-close").addEventListener("click", closeViewer);
  $("#dialog-prev").addEventListener("click", () => moveFrame(-1));
  $("#dialog-next").addEventListener("click", () => moveFrame(1));
  $("#dialog-layer").addEventListener("click", () => {
    dialogOriginal = Number(split.value) < 50;
    updateDialog();
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.target === split) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveFrame(-1);
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveFrame(1);
    }
  });
  scrim.addEventListener("click", closeViewer);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && dialog.open && !event.defaultPrevented) {
      event.preventDefault();
      closeViewer();
    }
  });
  renderArchive();
  window.addEventListener("hashchange", followFrameLink);
  window.addEventListener("pageshow", event => { if (event.persisted) followFrameLink(); });
  followFrameLink();
}

if ($("#note-form")) {
  const prompts = [
    [
      "出发之前，<br>你已经决定了什么？",
      "记下原本的目的与方向。途中发生的偏移，可以稍后再解释。",
    ],
    [
      "经过的时候，<br>什么抓住了你的注意？",
      "记录一次目光的偏移：路面的标记、反射的光，或一个很快消失的边缘。",
    ],
    [
      "停下来的原因，<br>是规则还是自己？",
      "记录这一刻的空间关系。可以描述身体的位置，不急着推断其他人的感受。",
    ],
    [
      "再次回看，<br>有什么被遗漏？",
      "对照影像与笔记。区分当时看到的内容、现在的解释，以及仍然无法确认的部分。",
    ],
  ];
  $$("[data-phase]").forEach((button) =>
    button.addEventListener("click", () => {
      $$("[data-phase]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      const p = prompts[+button.dataset.phase];
      $("#phase-question").innerHTML = p[0];
      $("#phase-copy").textContent = p[1];
    }),
  );
  const KEY = "doubleCityNotes";
  const draftKey = "doubleCityNoteDraft";
  const noteForm = $("#note-form");
  const noteStatus = $("#save-status");
  let notes = [], removed = null;

  function currentDraft() {
    const title = $("#note-title").value, body = $("#note-body").value;
    return title || body ? { title, body } : null;
  }
  function rememberDraft(draft) {
    try {
      if (draft) sessionStorage.setItem(draftKey, JSON.stringify(draft));
      else sessionStorage.removeItem(draftKey);
      return true;
    } catch {
      return false;
    }
  }
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
    if (draft && typeof draft.title === "string" && typeof draft.body === "string") {
      $("#note-title").value = draft.title;
      $("#note-body").value = draft.body;
      noteStatus.textContent = "已恢复此标签页的草稿";
    }
  } catch {
    noteStatus.textContent = "浏览器无法读取草稿，离开前可导出留存";
  }
  noteForm.addEventListener("input", () => {
    const draft = currentDraft();
    const saved = rememberDraft(draft);
    const message = saved ? (draft ? "草稿已暂存在此标签页" : "") : "浏览器无法暂存草稿，离开前请导出";
    if (message !== noteStatus.textContent) noteStatus.textContent = message;
    $("#export-notes").disabled = !draft && notes.length === 0;
  });
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (Array.isArray(value))
        return value.filter(
          (n) => n && typeof n.title === "string" && typeof n.body === "string",
        );
    } catch {}
    return notes;
  }
  function persist(updated) {
    try {
      localStorage.setItem(KEY, JSON.stringify(updated));
      notes = updated;
      return true;
    } catch {
      return false;
    }
  }
  function renderNotes() {
    const board = $("#notes-board");
    board.replaceChildren();
    $("#notes-count").textContent = String(notes.length).padStart(2, "0");
    $("#notes-empty").hidden = notes.length > 0;
    $("#export-notes").disabled = notes.length === 0 && !currentDraft();
    notes.forEach((note, index) => {
      const article = document.createElement("article");
      article.className = "note-record";
      const num = document.createElement("span");
      num.className = "note-index";
      num.textContent = String(index + 1).padStart(2, "0");
      const content = document.createElement("div"),
        title = document.createElement("h3"),
        body = document.createElement("p");
      title.textContent = note.title;
      if (note.publicId) title.append(" · 已公开");
      body.textContent = note.body;
      content.append(title, body);
      if (typeof note.date === "string") {
        const date = document.createElement("time");
        date.textContent = note.date;
        content.append(date);
      }
      const remove = document.createElement("button");
      remove.textContent = note.publicId ? "撤回公开并移除 ×" : "移除 ×";
      remove.setAttribute("aria-label", "移除笔记：" + note.title);
      remove.addEventListener("click", async () => {
        notes = read();
        const match = notes.findIndex(
          (n) =>
            n.title === note.title &&
            n.body === note.body &&
            n.date === note.date,
        );
        if (match < 0) return;
        const entry = notes[match];
        if (entry.publicId) {
          remove.disabled = true;
          try { await window.CityCommunity.withdrawNote(entry); }
          catch { remove.disabled = false; noteStatus.textContent = "撤回未能确认，笔记仍保留，可稍后重试"; return; }
          delete entry.publicId; delete entry.publicSecret;
          window.CityCommunity.refreshNotes();
        }
        if (!persist(notes.filter((_, i) => i !== match))) {
          noteStatus.textContent = "浏览器未能移除这则笔记";
          return;
        }
        removed = { note: entry, index: match };
        renderNotes();
        $("#note-undo").hidden = false;
        $("#note-undo button").focus();
        announce("已移除笔记，可以撤销");
      });
      article.append(num, content, remove);
      board.append(article);
    });
  }
  notes = read();
  renderNotes();
  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = $("#note-title").value.trim(),
      body = $("#note-body").value.trim();
    if (!title || !body) {
      noteStatus.textContent = "请填写标题和观察内容，也可直接导出草稿";
      return;
    }
    const entry = { title, body, date: new Date().toLocaleDateString("zh-CN") };
    const submit = noteForm.querySelector("button[type=submit]");
    if (submit.disabled) return;
    if ($("#note-public")?.checked) {
      submit.disabled = true;
      noteStatus.textContent = "正在公开这则笔记…";
      try {
        const published = await window.CityCommunity.publishNote(title, body);
        Object.assign(entry, published);
      } catch {
        noteStatus.textContent = "公开尚未确认，草稿已保留。可重试，或取消公开后保存为个人笔记。";
        return;
      } finally { submit.disabled = false; }
    }
    if (!persist([entry, ...read()])) {
      noteStatus.textContent = "浏览器未能保存笔记，草稿仍在表单中，请导出留存";
      return;
    }
    noteForm.reset();
    rememberDraft(null);
    renderNotes();
    noteStatus.textContent = entry.publicId ? "已公开，同时保存在我的片段中" : "已保存在当前浏览器";
    window.CityCommunity?.clearTicket();
    window.CityCommunity?.refreshNotes();
  });
  noteForm.querySelector("button[type=submit]").disabled = false;
  $("#note-undo button").addEventListener("click", () => {
    if (!removed) return;
    const restored = [...read()];
    restored.splice(Math.min(removed.index, restored.length), 0, removed.note);
    if (!persist(restored)) {
      noteStatus.textContent = "浏览器未能恢复这则笔记，可以再次撤销";
      return;
    }
    removed = null;
    renderNotes();
    $("#note-undo").hidden = true;
    $("#notes-board h3")?.setAttribute("tabindex", "-1");
    $("#notes-board h3")?.focus();
    announce("笔记已恢复");
  });
  $("#export-notes").addEventListener("click", () => {
    const data = { project: "双面都市", type: "个人观察笔记／非正式研究结论", notes };
    const draft = currentDraft();
    if (draft) data.draft = draft;
    const blob = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: "application/json;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = "double-city-notes.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  addEventListener("storage", (event) => {
    if (event.key === KEY) {
      notes = read();
      renderNotes();
      announce("笔记已与此浏览器的其他页面同步");
    }
  });
}

const ratioSwitch = $(".ratio-switch");
if (ratioSwitch) {
  const stage = $(".ratio-stage"), label = $(".ratio-label");
  ratioSwitch.hidden = label.hidden = false;
  label.textContent = "16∶9　校正后的显示比例";
  ratioSwitch.addEventListener("click", () => {
    const compact = stage.classList.toggle("compressed");
    ratioSwitch.setAttribute("aria-pressed",String(compact));
    ratioSwitch.textContent = compact ? "恢复 16∶9 显示画幅" : "对照 5∶4 存储画幅";
    label.textContent = compact ? "5∶4　将 720 × 576 当方形像素观看时的形变" : "16∶9　校正后的显示比例";
  });
}
const bookFold = $(".book-fold");
if (bookFold) {
  const stage = $(".book-stage");
  stage.classList.add("ready");
  bookFold.hidden = false;
  bookFold.addEventListener("click", () => {
    const single = stage.classList.toggle("single");
    bookFold.setAttribute("aria-pressed",String(single));
    bookFold.textContent = single ? "展开双页" : "单看右页";
  });
}
function pullPrint(element) {
  if (!element || motion.matches) return;
  element.getAnimations().forEach(animation => animation.cancel());
  element.animate([
    {clipPath:"polygon(0 0,24% 0,5% 100%,0 100%)", translate:"-7px 0"},
    {clipPath:"polygon(0 0,120% 0,100% 100%,0 100%)", translate:"0 0"}
  ],{duration:390, easing:"cubic-bezier(.18,.74,.2,1)"});
}
document.addEventListener("click", event => {
  const control = event.target.closest("[data-cut],[data-reading],[data-phase]");
  if (!control) return;
  const target = control.hasAttribute("data-cut") ? "#cut-img" : control.hasAttribute("data-reading") ? "#reading-photo" : "#phase-question";
  pullPrint($(target));
});
motion.addEventListener("change", event => {
  if (event.matches) document.getAnimations().forEach(animation => animation.cancel());
});

// Reveal the destination at its restored scroll position, including history restores.
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let sheet;
  function clear() { sheet?.remove(); sheet = undefined; }
  function reveal() {
    clear();
    if (motion.matches || document.hidden) return;
    const layer = document.createElement('div');
    layer.className = 'page-turn-sheet';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
    sheet = layer;
    const turn = layer.animate([
      {clipPath:'polygon(-24% 0,100% 0,100% 100%,0 100%)'},
      {clipPath:'polygon(100% 0,124% 0,124% 100%,124% 100%)'}
    ], {duration:470, easing:'cubic-bezier(.33,.02,.25,1)', fill:'forwards'});
    turn.onfinish = () => layer.remove();
  }
  reveal();
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => { if (event.persisted) reveal(); });
  motion.addEventListener('change', () => { if (motion.matches) clear(); });
})();
