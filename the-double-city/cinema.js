(() => {
  const room = document.querySelector(".cinema");
  if (!room) return;

  const audio = room.querySelector(".listen-to");
  const layout = room.querySelector(".compare-layout");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const conserveData = () => connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "");
  const decks = [...room.querySelectorAll(".projector")].map(makeDeck);

  layout.hidden = false;
  layout.addEventListener("click", () => {
    const paired = room.classList.toggle("is-paired");
    layout.setAttribute("aria-pressed", String(paired));
  });
  audio.addEventListener("change", () => decks.forEach(deck => deck.setSound()));

  function makeDeck(panel) {
    const videos = [...panel.querySelectorAll("video")];
    const menu = panel.querySelector(".film-menu");
    const play = panel.querySelector('[data-action="play"]');
    const seek = panel.querySelector('input[type="range"]');
    const clock = panel.querySelector(".reel-clock");
    const status = panel.querySelector(".reel-status");
    const name = panel.getAttribute("aria-label");
    let front = videos[0];
    let wantsPlayback = !reducedMotion.matches && !conserveData();
    let visible = false;
    let generation = 0;
    let pending = false;

    const standby = () => videos.find(video => video !== front);
    const adjacent = step => (menu.selectedIndex + step + menu.length) % menu.length;
    const filmVersions = {"B01": "9ce3ec1d487d", "B02": "678adea80bd7", "B03": "91f178204dc3", "B04": "0e426b1a8cd8", "B05": "b3ac7f944b4e"};
    const url = (code, extension) => "website-assets/cinema/" + code + "." + extension + (filmVersions[code] ? "?v=" + filmVersions[code] : "");
    const time = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");

    function setSound() {
      for (const video of videos) video.muted = video !== front || audio.value !== panel.dataset.track;
    }
    function label() {
      play.textContent = wantsPlayback ? "暂停" : "播放";
      play.setAttribute("aria-label", play.textContent + name);
    }
    function timeline() {
      const ready = front.dataset.film === menu.value && Number.isFinite(front.duration);
      const duration = ready ? Math.round(front.duration) : Number(menu.selectedOptions[0].dataset.seconds);
      const elapsed = ready ? Math.min(duration, Math.floor(front.currentTime)) : 0;
      seek.disabled = !ready;
      seek.max = duration;
      seek.value = elapsed;
      seek.style.setProperty("--progress", (elapsed / duration * 100) + "%");
      seek.setAttribute("aria-valuetext", "已播放 " + elapsed + " 秒，共 " + duration + " 秒");
      clock.textContent = time(elapsed) + " / " + time(duration);
    }
    function load(video, code) {
      if (video.dataset.film === code && !video.error) return;
      video.dataset.film = code;
      video.poster = url(code, "webp");
      video.src = url(code, "mp4");
      video.load();
    }
    function cancelPlay() {
      generation++;
      pending = false;
      front.pause();
    }
    function failed(message) {
      wantsPlayback = false;
      status.textContent = message;
      label();
    }
    function sync() {
      setSound();
      label();
      if (!visible || !wantsPlayback || document.hidden) {
        cancelPlay();
        return;
      }
      load(front, menu.value);
      if (pending || !front.paused) return;
      pending = true;
      const stamp = ++generation;
      front.play().catch(error => {
        if (stamp !== generation || error.name === "AbortError") return;
        failed(error.name === "NotAllowedError" ? "点播放继续观看。" : "影片未能载入，请点播放重试，或切换影片。");
      }).finally(() => { if (stamp === generation) pending = false; });
    }
    function choose(index) {
      menu.selectedIndex = index;
      const previous = front;
      cancelPlay();
      previous.muted = true;
      front = standby();
      front.preload = "none";
      if (front.dataset.film !== menu.value || front.error) {
        front.poster = url(menu.value, "webp");
        if (front.hasAttribute("src")) {
          front.removeAttribute("src");
          delete front.dataset.film;
          front.load();
        }
      } else if (front.readyState >= 1) {
        front.currentTime = 0;
      }
      front.hidden = false;
      previous.hidden = true;
      front.setAttribute("aria-label", name + "：" + menu.selectedOptions[0].textContent.trim());
      status.textContent = "";
      timeline();
      sync();
    }

    play.addEventListener("click", () => {
      wantsPlayback = !wantsPlayback;
      status.textContent = "";
      sync();
    });
    seek.addEventListener("input", () => {
      if (!seek.disabled) {
        front.currentTime = Number(seek.value);
        timeline();
      }
    });
    panel.querySelector('[data-action="prev"]').addEventListener("click", () => choose(adjacent(-1)));
    panel.querySelector('[data-action="next"]').addEventListener("click", () => choose(adjacent(1)));
    menu.addEventListener("change", () => choose(menu.selectedIndex));

    for (const video of videos) {
      video.addEventListener("ended", () => { if (video === front && wantsPlayback) choose(adjacent(1)); });
      video.addEventListener("loadedmetadata", () => { if (video === front) timeline(); });
      video.addEventListener("error", () => {
        if (video === front && video.hasAttribute("src")) failed("影片未能载入，请点播放重试，或切换影片。");
      });
      video.addEventListener("timeupdate", () => {
        if (video !== front) return;
        timeline();
        const remaining = video.duration - video.currentTime;
        if (visible && wantsPlayback && !document.hidden && !conserveData() && remaining > 0 && remaining <= 3) {
          const buffer = standby();
          buffer.preload = "auto";
          load(buffer, menu.options[adjacent(1)].value);
        }
      });
    }

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .15;
      sync();
    }, { threshold: [.15] }).observe(panel.querySelector(".gate"));
    document.addEventListener("visibilitychange", sync);
    reducedMotion.addEventListener("change", event => {
      if (event.matches) { wantsPlayback = false; sync(); }
    });
    label();
    timeline();
    return { setSound };
  }
})();
