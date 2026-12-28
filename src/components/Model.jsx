import "@google/model-viewer";
import { useEffect, useRef, useState } from "react";
export default function Model({ src }) {
  const ref = useRef(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const element = ref.current,
      onError = () => fail(true);
    fail(false);
    element?.addEventListener("error", onError);
    return () => element?.removeEventListener("error", onError);
  }, [src]);
  if (failed)
    return (
      <p role="alert">
        This 3D preview could not load. Please use the product images or contact
        the creator.
      </p>
    );
  return (
    <model-viewer
      ref={ref}
      src={src}
      camera-controls
      touch-action="pan-y"
      alt="Interactive product preview"
      interaction-prompt="auto"
    />
  );
}
