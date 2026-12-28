import { useEffect, useRef } from "react";

export default function Reveal({ children }) {
  const root = useRef();
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches || !("IntersectionObserver" in window)) return;
    const container = root.current,
      waiting = new WeakSet(),
      observer = new IntersectionObserver(
        (entries) => {
          if (preference.matches) return;
          for (const {
            target,
            isIntersecting,
            boundingClientRect,
          } of entries) {
            if (!waiting.has(target)) {
              if (isIntersecting || boundingClientRect.bottom <= 0)
                observer.unobserve(target);
              else waiting.add(target);
              continue;
            }
            if (!isIntersecting) continue;
            observer.unobserve(target);
            if (!target.contains(document.activeElement))
              target.classList.add("reveal-enter");
          }
        },
        { rootMargin: "0px 0px 32px 0px", threshold: 0 },
      );
    // Content stays visible before observation and when animation is unavailable.
    // The initial viewport, including the hero, never waits for an entrance.
    for (const section of container.querySelectorAll("[data-reveal]"))
      observer.observe(section);
    function finish(event) {
      if (event.animationName === "section-enter")
        event.target.classList.remove("reveal-enter");
    }
    function focus(event) {
      event.target.closest(".reveal-enter")?.classList.remove("reveal-enter");
    }
    function stop() {
      if (!preference.matches) return;
      observer.disconnect();
      for (const section of container.querySelectorAll(".reveal-enter"))
        section.classList.remove("reveal-enter");
    }
    container.addEventListener("animationend", finish);
    container.addEventListener("focusin", focus);
    preference.addEventListener("change", stop);
    return () => {
      observer.disconnect();
      container.removeEventListener("animationend", finish);
      container.removeEventListener("focusin", focus);
      preference.removeEventListener("change", stop);
      for (const section of container.querySelectorAll(".reveal-enter"))
        section.classList.remove("reveal-enter");
    };
  }, []);
  return (
    <div className="home-page" ref={root}>
      {children}
    </div>
  );
}
