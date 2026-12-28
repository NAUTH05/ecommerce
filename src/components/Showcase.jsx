import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Card } from "./UI";
export default function Showcase({ products }) {
  const track = useRef(),
    drag = useRef(),
    [position, setPosition] = useState(0),
    [end, setEnd] = useState(true);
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
  const move = (direction) =>
    track.current.scrollBy({
      left: direction * track.current.clientWidth * 0.82,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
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
          if (e.pointerType === "mouse" && e.button === 0)
            drag.current = {
              start: e.clientX,
              left: e.currentTarget.scrollLeft,
              moved: false,
            };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (Math.abs(d.start - e.clientX) > 7) {
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.scrollLeft = d.left + d.start - e.clientX;
          }
        }}
        onPointerUp={() => {
          if (drag.current)
            setTimeout(() => {
              drag.current = null;
            }, 0);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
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
