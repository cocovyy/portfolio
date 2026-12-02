const cuts = [
  ["道路交会", "鲁班路 × 大学东路", "两条主路在这里交会。沿黄色的大学东路读过去，再回到路口，看街块被切成了什么形状。"],
  ["街块内部", "万茂广场周边", "从主路拐进图面里这片密集的屋顶。哪一条缝还能让你辨出街道的走向？"],
  ["水面边缘", "画幅西侧水岸", "顺着岸线读一遍。屋顶的纹理在哪里停止？那片空出来的地方，怎样改变了你看路的方向？"]
];
const pins = [...document.querySelectorAll("[data-cut]")];
const cutButtons = [...document.querySelectorAll("[data-cut], [data-pick]")];
for (const button of cutButtons) {
  button.addEventListener("click", () => {
    const index = Number(button.dataset.cut ?? button.dataset.pick);
    const [title, place, copy] = cuts[index];
    const frame = document.querySelector(".map-crop");
    frame.style.left = pins[index].style.left;
    frame.style.top = pins[index].style.top;
    for (const choice of cutButtons) {
      choice.setAttribute("aria-pressed", String(Number(choice.dataset.cut ?? choice.dataset.pick) === index));
    }
    const image = document.getElementById("cut-img");
    image.src = "website-assets/field/cut-" + (index + 1) + ".webp";
    image.alt = title + "的卫星影像切片";
    document.getElementById("cut-code").textContent = "CUT　/　0" + (index + 1);
    document.getElementById("cut-title").textContent = title;
    document.getElementById("cut-place").textContent = place;
    document.getElementById("cut-copy").textContent = copy;
  });
}

const form = document.getElementById("walk-form");
const send = document.getElementById("send-walk");
const next = document.getElementById("next-walk");
const save = document.getElementById("save-walk");
const statusLine = document.getElementById("walk-status");
const draftNote = document.getElementById("draft-note");
const draftKey = "doubleCityWalkDraft";
const fields = [...form.querySelectorAll("input, textarea")];
const cues = fields.filter(input => input.name === "cues");
const words = {
  detail: "最先浮现的细节", purpose: "走这段路的原因", purposeOther: "其他原因",
  cues: "辨向线索", cuesOther: "其他线索", direction: "方向明确度（1–5）",
  memory: "街景记忆清晰度（1–5）", pace: "当时的走法", paceOther: "其他走法",
  why: "这样走的原因", missed: "当时没顾上留意的细节"
};
let delivery = "draft";
let ticket = "";
let accepting = false;
let sending = false;

function syncCues() {
  const full = cues.filter(input => input.checked).length >= 2;
  for (const input of cues) input.disabled = full && !input.checked;
}

// Read submitted controls too, so a confirmed or pending answer can still be downloaded.
function collect() {
  const row = Object.fromEntries(Object.keys(words).map(key => [key, key === "cues" ? [] : ""]));
  for (const field of fields) {
    if (field.type === "checkbox") {
      if (field.checked) row[field.name].push(field.value);
    } else if (field.type !== "radio" || field.checked) {
      row[field.name] = field.value;
    }
  }
  return row;
}
function hasAnswer(row) {
  return Object.values(row).some(value => Array.isArray(value) ? value.length : value.trim().length);
}
function updateControls(row) {
  send.hidden = !accepting || delivery === "sent";
  send.disabled = sending || send.hidden;
  send.textContent = delivery === "pending" ? "重试确认交回 ↗" : "匿名交回问卷 ↗";
  next.hidden = !hasAnswer(row);
  next.disabled = sending;
  next.textContent = delivery === "sent" ? "填写新的一份" : "清空回答";
  for (const question of form.querySelectorAll(".question")) question.disabled = delivery !== "draft";
}
function remember(row) {
  try {
    if (Object.values(row).some(value => value.length)) {
      sessionStorage.setItem(draftKey, JSON.stringify({ answers: row, ticket, delivery }));
    } else {
      sessionStorage.removeItem(draftKey);
    }
    draftNote.textContent = "刷新后可在此标签页续填或查看。关闭前可下载回答留存。";
  } catch {
    draftNote.textContent = "浏览器无法暂存这份回答，请在离开前下载。";
  }
}
function restore() {
  let draft;
  try {
    draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
  } catch {
    draftNote.textContent = "浏览器无法读取草稿，请在离开前下载回答。";
  }
  if (!draft || !draft.answers) return;
  for (const field of fields) {
    const value = draft.answers[field.name];
    if (field.type === "checkbox") field.checked = Array.isArray(value) && value.includes(field.value);
    else if (field.type === "radio") field.checked = field.value === value;
    else if (typeof value === "string") field.value = value;
  }
  if (draft.ticket && ["sent", "pending"].includes(draft.delivery)) {
    ticket = draft.ticket;
    delivery = draft.delivery;
  }
  statusLine.textContent = delivery === "sent" ? "这份回答已匿名交回，可下载留存。"
    : delivery === "pending" ? "上一次交回尚未确认。可重试确认，或下载留存。"
    : "已恢复此标签页的回答。";
}
restore();
syncCues();
updateControls(collect());
form.addEventListener("input", () => {
  syncCues();
  const row = collect();
  remember(row);
  updateControls(row);
  statusLine.textContent = "";
});

save.addEventListener("click", () => {
  const row = collect();
  if (!hasAnswer(row)) {
    statusLine.textContent = "先写下或选择一项，再下载回答。";
    return;
  }
  const lines = Object.entries(words).map(([key, title]) => title + "　" + ([row[key]].flat().join("、").trim() || "（跳答）"));
  const blob = new Blob(["\uFEFF双面都市　／　一次经过\n\n" + lines.join("\n")], {type: "text/plain;charset=utf-8"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "一次经过_我的回答.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  statusLine.textContent = "已生成回答文本，请查看浏览器下载。";
});

const publishedStatic = document.documentElement.hasAttribute("data-static-release") || /(^|\.)github\.io$/i.test(location.hostname);
async function requestSurvey(options) {
  if (publishedStatic) return window.CityCommunity.surveyRequest(options);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch("api/walk-survey", { ...options, signal: controller.signal, cache: "no-store" });
    const data = await response.json();
    return { response, data };
  } finally {
    clearTimeout(timeout);
  }
}
if (/^https?:$/.test(location.protocol) && window.crypto?.randomUUID) {
  requestSurvey({ method: "GET" }).then(({response, data}) => {
    if (!response.ok || data?.accepting !== true) return;
    accepting = true;
    document.getElementById("submit-note").textContent = "点击交回后，回答存入项目数据库，项目作者可查看完整回答；本页只公开各选项人数和比例。也可下载自留。";
    updateControls(collect());
  }).catch(() => {});
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!accepting || sending || delivery === "sent") return;
  const row = collect();
  if (!hasAnswer(row)) {
    statusLine.textContent = "先填写任意一项，再交回问卷。";
    return;
  }
  const answers = Object.fromEntries(Object.entries(row).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value]));
  ticket ||= crypto.randomUUID();
  delivery = "pending";
  sending = true;
  remember(row);
  updateControls(row);
  statusLine.textContent = "正在确认交回，请稍候。";
  try {
    const {response, data} = await requestSurvey({
      method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ticket, answers})
    });
    if ([400, 413, 415, 422].includes(response.status)) {
      ticket = "";
      delivery = "draft";
      statusLine.textContent = "服务未接受这份回答。可检查后重新交回，或下载留存。";
    } else if (response.ok && data?.ok === true) {
      delivery = "sent";
      statusLine.textContent = "这份回答已匿名交回。可在下方查看大家的选择比例。";
      window.CityCommunity?.refreshSurvey();
    } else {
      throw new Error("Unconfirmed response");
    }
  } catch {
    statusLine.textContent = "交回尚未确认。重试会核对同一份回答，也可下载留存。";
  } finally {
    sending = false;
    remember(row);
    updateControls(row);
  }
});

next.addEventListener("click", () => {
  if (sending) return;
  if (delivery !== "sent" && !window.confirm("清空此标签页的回答？如需留存，请先下载。")) return;
  form.reset();
  delivery = "draft";
  ticket = "";
  syncCues();
  const row = collect();
  remember(row);
  updateControls(row);
  statusLine.textContent = "已打开空白问卷。";
  form.querySelector("textarea").focus();
});
