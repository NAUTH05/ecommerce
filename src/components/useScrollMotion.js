import { useCallback, useEffect, useRef } from "react";

// Animate the actual scroll position so browser smooth-scrolling settings do
// not turn carousel controls into jumps. Touch scrolling stays native.
export default function useScrollMotion(track) {
  const animation = useRef();
  const cancel = useCallback(() => {
    if (animation.current) cancelAnimationFrame(animation.current.frame);
    animation.current = undefined;
    track.current?.removeAttribute("data-scrolling");
  }, [track]);
  const destination = useCallback(
    () => animation.current?.target ?? track.current?.scrollLeft ?? 0,
    [track],
  );
  const scrollTo = useCallback(
    (left) => {
      const element = track.current;
      if (!element) return;
      const from = element.scrollLeft,
        target = Math.max(
          0,
          Math.min(left, element.scrollWidth - element.clientWidth),
        );
      // Keep snapping suspended when replacing an in-progress animation.
      if (animation.current) cancelAnimationFrame(animation.current.frame);
      element.setAttribute("data-scrolling", "");
      if (
        Math.abs(target - from) < 1 ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        element.scrollLeft = target;
        cancel();
        return;
      }
      const started = performance.now(),
        current = { target, frame: 0 };
      animation.current = current;
      const step = (now) => {
        const progress = Math.max(0, Math.min(1, (now - started) / 360));
        element.scrollLeft =
          from + (target - from) * (1 - Math.pow(1 - progress, 3));
        if (progress < 1) current.frame = requestAnimationFrame(step);
        else {
          element.scrollLeft = target;
          cancel();
        }
      };
      current.frame = requestAnimationFrame(step);
    },
    [cancel, track],
  );
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)"),
      element = track.current;
    if (!element) return;
    const finish = () => {
      if (animation.current) element.scrollLeft = animation.current.target;
      cancel();
    };
    const change = () => {
      if (preference.matches) finish();
    };
    let width;
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.contentRect.width;
      if (width !== undefined && width !== next) finish();
      width = next;
    });
    observer.observe(element);
    preference.addEventListener("change", change);
    element.addEventListener("wheel", cancel, { passive: true });
    element.addEventListener("touchstart", cancel, { passive: true });
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", change);
      element.removeEventListener("wheel", cancel);
      element.removeEventListener("touchstart", cancel);
      cancel();
      element.removeAttribute("data-scrolling");
    };
  }, [cancel, track]);
  return { scrollTo, cancel, destination };
}
