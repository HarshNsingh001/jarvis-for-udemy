(() => {
  "use strict";

  const ns = globalThis.__JarvisUdemy;

  ns.getActiveVideo = function getActiveVideo() {
    const docs = ns.getQuizDocuments ? ns.getQuizDocuments() : [document];
    const videos = docs.flatMap((d) =>
      ns.queryAllDeep ? ns.queryAllDeep(d, "video") : Array.from(d.querySelectorAll("video"))
    );
    if (videos.length === 0) return null;
    const visibleWithDuration = videos.find(
      (v) => ns.isVisible(v) && Number.isFinite(v.duration) && v.duration > 0
    );
    if (visibleWithDuration) return visibleWithDuration;
    const visible = videos.find((v) => ns.isVisible(v));
    return visible || videos[0];
  };

  ns.triggerVideoPlay = function triggerVideoPlay(video) {
    if (!video) return;
    const now = Date.now();
    const st = ns.state;
    if (now - st.lastPlayTriggerAt < 2000) return;
    st.lastPlayTriggerAt = now;

    if (video.paused) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      }
    }

    setTimeout(() => {
      if (!video.paused) return;
      const playBtn = document.querySelector(
        '[data-purpose="play-button"], [data-purpose="video-play-button"], button[aria-label="Play" i], [class*="video-player--play-button"]'
      );
      if (playBtn && ns.isVisible(playBtn)) {
        playBtn.click();
      }
    }, 250);
  };

  ns.handleVideoLecture = function handleVideoLecture(video) {
    const now = Date.now();
    const st = ns.state;

    if (ns.settings.skipCompleted && !st.seekDoneForItem) {
      const currentItem = ns.getCurrentSidebarItem();
      if (currentItem && ns.isItemCompleted(currentItem)) {
        ns.advanceToNextItem("Already completed");
        return;
      }
    }

    if (now - st.itemEnteredAt < 900) {
      ns.updateStatus("Loading video...");
      return;
    }

    if (video.readyState < 1 || !Number.isFinite(video.duration) || video.duration <= 0) {
      if (now - st.itemEnteredAt >= 1500 && video.paused) {
        ns.triggerVideoPlay(video);
        ns.updateStatus("Starting video to load metadata...");
      } else {
        ns.updateStatus("Waiting for video metadata...");
      }
      return;
    }

    const buffer = Math.max(3, Number(ns.settings.endBufferSeconds) || 15);
    const hasRoomToSeek = video.duration > buffer + 1;
    const targetTime = hasRoomToSeek ? video.duration - buffer : null;

    if (!st.seekDoneForItem) {
      if (targetTime !== null && video.currentTime < targetTime - 2) {
        if (now - st.lastSeekAt >= 1200) {
          if (st.seekAttempts >= 4) {
            st.seekDoneForItem = true;
          } else {
            video.currentTime = targetTime;
            st.seekAttempts += 1;
            st.lastSeekAt = now;

            if (video.paused) {
              video.play().catch(() => {
                video.muted = true;
                video.play().catch(() => {});
              });
            }

            ns.updateStatus(
              `Seeked to ${ns.formatTime(targetTime)} / ${ns.formatTime(video.duration)}`
            );
            return;
          }
        } else {
          return;
        }
      } else {
        st.seekDoneForItem = true;
      }
    }

    if (!video.ended) {
      st.videoEndedAt = 0;
      if (video.paused && video.currentTime < video.duration - 0.5) {
        video.play().catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      }
      const remaining = Math.max(0, Math.ceil(video.duration - video.currentTime));
      ns.updateStatus(
        `Finishing video (${remaining}s left, ${ns.formatTime(video.currentTime)} / ${ns.formatTime(video.duration)})`
      );
      return;
    }

    if (!st.videoCounted) {
      st.videoCounted = true;
      ns.incrementStat("videos");
    }

    if (!st.videoEndedAt) {
      st.videoEndedAt = now;
      ns.updateStatus("Video ended, waiting for Autoplay...");
      return;
    }

    if (now - st.videoEndedAt > 9000) {
      ns.advanceToNextItem("Autoplay fallback");
    }
  };
})();
