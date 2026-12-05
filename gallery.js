(() => {
  "use strict";

  const stage = document.querySelector("#showcase");
  const deck = stage.querySelector(".deck");
  const tilt = stage.querySelector(".tilt-layer");
  const viewer = document.querySelector("#viewer");
  const motionButton = stage.querySelector(".motion-toggle");
  const segments = Array.from(stage.querySelectorAll(".film-progress i"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const photos = Array.from(deck.children, print => {
    const image = print.querySelector("img");
    return {
      print, src: image.getAttribute("src"), alt: image.alt,
      title: print.querySelector(".print-caption span").textContent,
      location: print.dataset.location
    };
  });

  let current = 0;
  let playing = !reduced.matches;
  let inView = true;
  let hovering = false;
  let explicitPlayback = false;
  let clock;
  let drag;
  let suppressClick = false;
  const canAnimate = () => playing && !reduced.matches;
  const wrap = index => (index + photos.length) % photos.length;

  function photoButton(photo, index, isThumbnail) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = isThumbnail ? "thumb" : "journal-tile";
    button.setAttribute("aria-label", "View " + photo.title);
    const image = new Image();
    image.src = photo.src;
    image.alt = "";
    button.append(image);
    if (isThumbnail) {
      button.addEventListener("click", () => selectPhoto(index));
    } else {
      const caption = document.createElement("span");
      caption.textContent = photo.title;
      button.append(caption);
      button.addEventListener("click", () => openViewer(index));
    }
    return button;
  }

  photos.forEach((photo, index) => {
    photo.backdrop = new Image();
    photo.backdrop.src = photo.src;
    photo.backdrop.alt = "";
    stage.querySelector(".backdrops").append(photo.backdrop);
    photo.thumb = photoButton(photo, index, true);
    document.querySelector("#thumbnails").append(photo.thumb);
    document.querySelector("#journal-grid").append(photoButton(photo, index, false));
  });

  function reflectSelection() {
    const photo = photos[current];
    photos.forEach((entry, index) => {
      entry.print.dataset.depth = wrap(index - current);
      entry.backdrop.classList.toggle("active", index === current);
      entry.thumb.setAttribute("aria-pressed", String(index === current));
    });
    document.querySelector("#frame-index").textContent = String(current + 1).padStart(2, "0");
    document.querySelector("#location").textContent = photo.location;
    deck.setAttribute("aria-label", "View " + photo.title + ". Use left and right arrow keys to browse.");
    const visiblePhoto = document.querySelector("#viewer-photo");
    visiblePhoto.src = photo.src;
    visiblePhoto.alt = photo.alt;
    document.querySelector("#viewer-title").textContent = photo.title;
    document.querySelector("#viewer-location").textContent = photo.location;
  }

  function syncClock() {
    if (!clock) return;
    const keyboardFocus = stage.contains(document.activeElement) && document.activeElement.matches(":focus-visible");
    const interacting = !explicitPlayback && (hovering || keyboardFocus);
    const paused = !playing || !inView || interacting || drag || document.hidden || document.querySelector("dialog[open]");
    if (paused) clock.pause();
    else clock.play();
  }

  function resetClock() {
    if (clock) {
      clock.onfinish = null;
      clock.cancel();
      clock = null;
    }
    segments.forEach((bar, index) => {
      bar.style.transform = index <= current ? "scaleX(1)" : "scaleX(0)";
    });
    if (!playing) return;
    // The progress bar is the timer, so pausing it also preserves the time remaining.
    const bar = segments[current];
    const keyframes = reduced.matches ? [{opacity: 1}, {opacity: 1}] :
      [{transform: "scaleX(0)"}, {transform: "scaleX(1)"}];
    clock = bar.animate(keyframes, {duration: 10500, fill: "forwards"});
    clock.onfinish = () => selectPhoto(wrap(current + 1), 1, false);
    syncClock();
  }

  function appearance(print) {
    const style = getComputedStyle(print);
    return {transform: style.transform, opacity: style.opacity, filter: style.filter, zIndex: style.zIndex};
  }

  function clearDrag() {
    deck.style.removeProperty("--drag-x");
    deck.style.removeProperty("--drag-angle");
    deck.classList.remove("dragging");
    drag = null;
  }

  function selectPhoto(index, direction = 1, announce = true) {
    const next = wrap(index);
    if (next === current) return;
    const previous = current;
    const before = photos.map(photo => appearance(photo.print));
    photos.forEach(photo => photo.print.getAnimations().forEach(animation => animation.cancel()));
    clearDrag();
    current = next;
    reflectSelection();
    if (canAnimate()) {
      photos.forEach((photo, i) => {
        const target = appearance(photo.print);
        let frames = [before[i], target];
        if (i === previous) {
          const side = direction > 0 ? -1 : 1;
          const departing = {
            transform: "translate(" + (side * 78) + "%, -6%) rotate(" + (side * 22) + "deg) scale(.94)",
            opacity: 0, zIndex: 6, offset: .44
          };
          // Switch layers at the invisible part of the throw, including on reverse swipes.
          frames = [{...before[i], zIndex: 6}, departing,
            {...target, opacity: 0, offset: .45}, target];
        }
        photo.print.animate(frames, {duration: 760, easing: "cubic-bezier(.23,.72,.25,1)"});
      });
    }
    if (announce) {
      document.querySelector("#gallery-announcement").textContent =
        photos[current].title + ", " + photos[current].location;
    }
    resetClock();
  }

  function openViewer(index = current) {
    selectPhoto(index);
    viewer.showModal();
    syncClock();
  }
  document.querySelectorAll("[data-open-gallery]").forEach(button =>
    button.addEventListener("click", () => openViewer()));
  document.querySelectorAll("[data-step]").forEach(button => {
    const step = Number(button.dataset.step);
    button.addEventListener("click", () => selectPhoto(current + step, step));
  });
  for (const area of [stage, viewer]) {
    area.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : -1;
      selectPhoto(current + step, step);
    });
  }
  deck.addEventListener("click", event => {
    if (!suppressClick || event.detail === 0) openViewer();
    suppressClick = false;
  });

  // Let vertical touch gestures scroll the page; capture an intentional horizontal drag.
  deck.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false};
    syncClock();
  });
  deck.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.horizontal) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
      drag.horizontal = true;
      deck.setPointerCapture(event.pointerId);
      deck.classList.add("dragging");
    }
    if (canAnimate()) {
      const width = deck.clientWidth;
      const offset = Math.max(-width * .48, Math.min(width * .48, dx * .7));
      deck.style.setProperty("--drag-x", offset + "px");
      deck.style.setProperty("--drag-angle", (offset / width * 15) + "deg");
    }
  });

  function finishGesture(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const moved = drag.horizontal;
    const distance = event.clientX - drag.x;
    suppressClick = moved;
    if (moved && event.type === "pointerup" && Math.abs(distance) > deck.clientWidth * .16) {
      const step = distance < 0 ? 1 : -1;
      selectPhoto(current + step, step);
    } else {
      const print = photos[current].print;
      const from = appearance(print).transform;
      clearDrag();
      if (moved && canAnimate()) print.animate([{transform: from}, {transform: appearance(print).transform}],
        {duration: 300, easing: "cubic-bezier(.16,.85,.25,1)"});
    }
    syncClock();
  }
  window.addEventListener("pointerup", finishGesture);
  window.addEventListener("pointercancel", finishGesture);
  deck.addEventListener("lostpointercapture", finishGesture);
  window.addEventListener("blur", () => { clearDrag(); syncClock(); });
  stage.addEventListener("pointermove", event => {
    if (!canAnimate() || drag || event.pointerType !== "mouse") return;
    const rect = stage.getBoundingClientRect();
    tilt.style.setProperty("--tilt-x", ((.5 - (event.clientY - rect.top) / rect.height) * 8) + "deg");
    tilt.style.setProperty("--tilt-y", (((event.clientX - rect.left) / rect.width - .5) * 11) + "deg");
  });
  stage.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") { hovering = true; explicitPlayback = false; syncClock(); }
  });
  stage.addEventListener("pointerleave", () => {
    hovering = false;
    tilt.style.removeProperty("--tilt-x");
    tilt.style.removeProperty("--tilt-y");
    syncClock();
  });

  function updateMotion() {
    document.documentElement.dataset.motion = canAnimate() ? "on" : "off";
    motionButton.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
    motionButton.title = motionButton.getAttribute("aria-label");
    motionButton.querySelector("use").setAttribute("href", playing ? "#pause" : "#play");
    if (!canAnimate()) {
      tilt.removeAttribute("style");
      photos.forEach(photo => photo.print.getAnimations().forEach(animation => animation.cancel()));
    }
    resetClock();
  }
  motionButton.addEventListener("click", () => {
    playing = !playing;
    explicitPlayback = playing;
    updateMotion();
  });
  reduced.addEventListener("change", () => { playing = !reduced.matches; updateMotion(); });
  stage.addEventListener("focusin", event => {
    if (event.target !== motionButton) explicitPlayback = false;
    syncClock();
  });
  stage.addEventListener("focusout", () => queueMicrotask(syncClock));
  document.addEventListener("visibilitychange", syncClock);
  document.addEventListener("toggle", syncClock, true);
  document.querySelectorAll("dialog").forEach(dialog => dialog.addEventListener("close", syncClock));
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncClock(); }).observe(stage);

  reflectSelection();
  updateMotion();
  if (canAnimate()) {
    photos.slice(0, 3).forEach(({print}, depth) => {
      print.animate([
        {transform: "translate(0, 7%) rotate(-3deg) scale(.87)"},
        {transform: appearance(print).transform}
      ], {duration: 850, delay: (2 - depth) * 70, fill: "backwards", easing: "cubic-bezier(.15,.86,.3,1.09)"});
    });
  }
})();
