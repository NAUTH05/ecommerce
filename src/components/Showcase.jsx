import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Card } from "./UI";
import useScrollMotion from "./useScrollMotion";
export default function Showcase({ products }) {
  const track = useRef(),
    drag = useRef(),
    suppressClick = useRef(false),
    [position, setPosition] = useState(0),
    [end, setEnd] = useState(true);
  const { scrollTo, cancel, destination } = useScrollMotion(track);
  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const update = () => {
      const max = t.scrollWidth - t.clientWidth;
      setPosition(max > 0 ? t.scrollLeft / max : 0);
      setEnd(max < 2 || t.scrollLeft >= max - 2);
    };
    update();
    t.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(t);
    return () => {
      observer.disconnect();
      t.removeEventListener("scroll", update);
    };
  }, [products]);
  function stops() {
    const element = track.current,
      max = Math.max(0, element.scrollWidth - element.clientWidth),
      first = element.firstElementChild?.offsetLeft || 0;
    return [
      ...new Set([
        0,
        ...Array.from(element.children, (card) =>
          Math.min(max, card.offsetLeft - first),
        ),
        max,
      ]),
    ];
  }
  function move(direction) {
    const points = stops(),
      current = destination();
    scrollTo(
      direction > 0
        ? (points.find((left) => left > current + 2) ?? points.at(-1))
        : (points.findLast((left) => left < current - 2) ?? 0),
    );
  }
  function release(event) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = undefined;
    suppressClick.current = current.moved;
    const left = event.currentTarget.scrollLeft,
      nearest = stops().reduce((a, b) =>
        Math.abs(b - left) < Math.abs(a - left) ? b : a,
      );
    scrollTo(nearest);
    event.currentTarget.removeAttribute("data-dragging");
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }
  return (
    <div className="showcase">
      <div
        role="region"
        aria-label="Featured assets"
        aria-roledescription="carousel"
        tabIndex="0"
        className="showcase-track"
        ref={track}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            move(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0 || !e.isPrimary)
            return;
          e.currentTarget.setAttribute("data-dragging", "");
          cancel();
          suppressClick.current = false;
          drag.current = {
            id: e.pointerId,
            start: e.clientX,
            left: e.currentTarget.scrollLeft,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          if (d.moved || Math.abs(d.start - e.clientX) > 7) {
            e.preventDefault();
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.scrollLeft = d.left + d.start - e.clientX;
          }
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onPointerLeave={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId))
            release(event);
        }}
        onClickCapture={(e) => {
          if (suppressClick.current && e.detail > 0) {
            suppressClick.current = false;
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {products.map((p) => (
          <Card key={p.id} p={p} sizes="(max-width: 750px) 85vw, 42vw" />
        ))}
      </div>
      <div className="slider-controls">
        <div className="slider-line">
          <i style={{ transform: "translateX(" + position * 200 + "%)" }} />
        </div>
        <button
          aria-label="Previous featured asset"
          disabled={position < 0.001}
          onClick={() => move(-1)}
        >
          <ArrowLeft />
        </button>
        <button
          aria-label="Next featured asset"
          disabled={end}
          onClick={() => move(1)}
        >
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
