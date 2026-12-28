import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Expand,
  Play,
  Box,
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  MonitorPlay,
} from "lucide-react";
import { Art } from "./UI";
import { youtubeEmbedUrl, youtubeUrl } from "../../shared/media";
import useScrollMotion from "./useScrollMotion";
const Model = lazy(() => import("./Model"));
export default function Gallery({ product }) {
  const media = product.mediaGallery.length
    ? product.mediaGallery
    : [{ type: "image", url: product.thumbnail }];
  const [index, set] = useState(0),
    [direction, setDirection] = useState(0),
    [zoom, setZoom] = useState(false),
    [model, loadModel] = useState(false),
    [youtube, loadYouTube] = useState(""),
    [open, setOpen] = useState(false),
    dialog = useRef(),
    track = useRef(),
    gesture = useRef(),
    selectedIndex = Math.min(index, media.length - 1),
    selected = media[selectedIndex];
  const { scrollTo } = useScrollMotion(track);
  useEffect(() => {
    const strip = track.current,
      button = strip?.children[selectedIndex];
    if (!button) return;
    const left = button.offsetLeft - strip.offsetLeft;
    if (
      left < strip.scrollLeft ||
      left + button.offsetWidth > strip.scrollLeft + strip.clientWidth
    )
      scrollTo(left - (strip.clientWidth - button.offsetWidth) / 2);
  }, [selectedIndex, media.length, scrollTo]);
  function choose(i) {
    const next = Math.max(0, Math.min(i, media.length - 1));
    if (next !== selectedIndex) setDirection(Math.sign(next - selectedIndex));
    set(next);
    loadModel(false);
    loadYouTube("");
    setZoom(false);
  }
  function move(direction, imagesOnly = false) {
    for (
      let i = selectedIndex + direction;
      i >= 0 && i < media.length;
      i += direction
    ) {
      if (!imagesOnly || media[i].type === "image") {
        choose(i);
        return;
      }
    }
  }
  function keyNavigation(event, imagesOnly = false) {
    if (event.target.closest("video, model-viewer, input")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1, imagesOnly);
    }
  }
  const previousImage = media
      .slice(0, selectedIndex)
      .some((m) => m.type === "image"),
    nextImage = media.slice(selectedIndex + 1).some((m) => m.type === "image");
  function pointerDown(event) {
    if (
      selected.type !== "image" ||
      (open && zoom) ||
      event.button !== 0 ||
      !event.isPrimary ||
      event.target.closest("button")
    )
      return;
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerUp(event) {
    const start = gesture.current;
    resetDrag(event);
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.3)
      move(dx < 0 ? 1 : -1, open);
  }
  function resetDrag(event) {
    gesture.current = null;
    event.currentTarget.removeAttribute("data-dragging");
    const image = event.currentTarget.querySelector(":scope > img");
    if (image) image.style.transform = "";
  }
  const dragProps = {
    onPointerDown: pointerDown,
    onPointerMove: (event) => {
      const start = gesture.current;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x,
        dy = event.clientY - start.y;
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      const image = event.currentTarget.querySelector(":scope > img");
      if (!image) return;
      event.currentTarget.setAttribute("data-dragging", "");
      image.style.transform = `translateX(${Math.max(-90, Math.min(90, dx * 0.4))}px)`;
    },
    onPointerUp: pointerUp,
    onPointerCancel: resetDrag,
    onLostPointerCapture: resetDrag,
  };
  const imageMotion = {
    className: direction ? "preview-enter" : undefined,
    style: { "--preview-offset": `${direction * 24}px` },
  };
  const visual =
    selected.type === "image" ? (
      <Art
        key={selected.url}
        {...imageMotion}
        src={selected.url}
        alt={product.title + " preview " + (selectedIndex + 1)}
        eager
        sizes="(max-width: 750px) 100vw, 60vw"
      />
    ) : selected.type === "video" ? (
      <video
        key={selected.url}
        src={selected.url}
        controls
        preload="metadata"
        poster={product.thumbnail}
      />
    ) : selected.type === "youtube" ? (
      <div className="youtube-preview">
        {youtube === selected.url ? (
          <iframe
            key={selected.url}
            src={youtubeEmbedUrl(selected.url)}
            title={product.title + " YouTube preview"}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <div className="youtube-placeholder">
            <MonitorPlay size={42} aria-hidden="true" />
            <h3>YouTube video preview</h3>
            <p>
              Loading this preview connects to YouTube. Playback starts when you
              press play.
            </p>
            <button
              type="button"
              className="button secondary"
              onClick={() => loadYouTube(selected.url)}
            >
              <Play size={18} /> Load YouTube preview
            </button>
          </div>
        )}
        <a
          href={youtubeUrl(selected.url)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-link youtube-fallback"
        >
          Watch on YouTube
        </a>
      </div>
    ) : model ? (
      <Suspense fallback={<p>Loading 3D preview…</p>}>
        <Model src={selected.url} />
      </Suspense>
    ) : (
      <button
        type="button"
        className="button secondary"
        onClick={() => loadModel(true)}
      >
        <Box /> Load 3D preview
      </button>
    );
  return (
    <div
      className="gallery"
      role="region"
      aria-roledescription="carousel"
      aria-label="Product previews"
      onKeyDown={(event) => keyNavigation(event)}
    >
      <div
        className={
          "gallery-main" +
          (selected.type === "image" ? " swipe-image" : "") +
          (selected.type === "youtube" ? " youtube-main" : "")
        }
        tabIndex={0}
        aria-label="Preview viewer. Use arrow keys or drag an image to navigate."
        {...dragProps}
      >
        {visual}
        {media.length > 1 && (
          <>
            <button
              type="button"
              className="icon-button gallery-arrow previous"
              aria-label="Previous preview"
              aria-disabled={!selectedIndex}
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              className="icon-button gallery-arrow next"
              aria-label="Next preview"
              aria-disabled={selectedIndex === media.length - 1}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
        <span className="gallery-count" aria-live="polite" aria-atomic="true">
          {selectedIndex + 1} / {media.length}
        </span>
        {selected.type === "image" && (
          <button
            type="button"
            className="icon-button expand"
            aria-label="Expand product image"
            onClick={() => {
              setZoom(false);
              setOpen(true);
              dialog.current.showModal();
            }}
          >
            <Expand size={19} />
          </button>
        )}
      </div>
      <div className="gallery-strip">
        <button
          type="button"
          className="icon-button"
          aria-label="Previous thumbnail"
          aria-disabled={!selectedIndex}
          onClick={() => move(-1)}
        >
          <ChevronLeft size={18} />
        </button>
        <div className="thumbnails" ref={track} aria-label="Product media">
          {media.map((m, i) => (
            <button
              type="button"
              aria-label={
                "Preview " + (i + 1) + (m.type === "image" ? "" : " " + m.type)
              }
              aria-pressed={selectedIndex === i}
              key={m.url || i}
              onClick={() => choose(i)}
            >
              {m.type === "image" ? (
                <Art src={m.url} alt="" sizes="100px" />
              ) : m.type === "youtube" ? (
                <MonitorPlay />
              ) : m.type === "video" ? (
                <Play />
              ) : (
                <Box />
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Next thumbnail"
          aria-disabled={selectedIndex === media.length - 1}
          onClick={() => move(1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <dialog
        className="lightbox"
        aria-label="Expanded product image"
        ref={dialog}
        onClose={() => {
          setOpen(false);
          setZoom(false);
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          keyNavigation(event, true);
        }}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="lightbox-tools">
          <span>
            {selectedIndex + 1} / {media.length}
          </span>
          <button
            type="button"
            aria-label="Previous image"
            aria-disabled={!previousImage}
            onClick={() => move(-1, true)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            aria-label="Next image"
            aria-disabled={!nextImage}
            onClick={() => move(1, true)}
          >
            <ChevronRight />
          </button>
          <button
            type="button"
            aria-label="Toggle image zoom"
            onClick={() => setZoom((v) => !v)}
          >
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button
            type="button"
            aria-label="Close image"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        <div
          className={"lightbox-image " + (zoom ? "zoom" : "swipe-image")}
          {...dragProps}
        >
          {selected.type === "image" && (
            <Art
              key={selected.url}
              {...imageMotion}
              src={selected.url}
              alt={product.title + " preview " + (selectedIndex + 1)}
              eager
              sizes="100vw"
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
