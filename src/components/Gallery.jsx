import { lazy, Suspense, useRef, useState } from "react";
import { Expand, Play, Box, X, ZoomIn, ZoomOut } from "lucide-react";
import { Art } from "./UI";
const Model = lazy(() => import("./Model"));
export default function Gallery({ product }) {
  const media = product.mediaGallery.length
    ? product.mediaGallery
    : [{ type: "image", url: product.thumbnail }];
  const [index, set] = useState(0),
    [zoom, setZoom] = useState(false),
    [model, loadModel] = useState(false),
    dialog = useRef(),
    selected = media[index] || media[0];
  function choose(i) {
    set(i);
    loadModel(false);
  }
  const visual =
    selected.type === "image" ? (
      <Art
        src={selected.url}
        alt={product.title + " preview " + (index + 1)}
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
    ) : model ? (
      <Suspense fallback={<p>Loading 3D preview…</p>}>
        <Model src={selected.url} />
      </Suspense>
    ) : (
      <button className="button secondary" onClick={() => loadModel(true)}>
        <Box /> Load 3D preview
      </button>
    );
  return (
    <div className="gallery">
      <div className="gallery-main">
        {visual}
        {selected.type === "image" && (
          <button
            className="icon-button expand"
            aria-label="Expand product image"
            onClick={() => {
              setZoom(false);
              dialog.current.showModal();
            }}
          >
            <Expand size={19} />
          </button>
        )}
      </div>
      <div className="thumbnails" aria-label="Product media">
        {media.map((m, i) => (
          <button
            aria-label={
              "Preview " + (i + 1) + (m.type === "image" ? "" : " " + m.type)
            }
            aria-pressed={index === i}
            key={m.url}
            onClick={() => choose(i)}
          >
            {m.type === "image" ? (
              <Art src={m.url} alt="" sizes="100px" />
            ) : m.type === "video" ? (
              <Play />
            ) : (
              <Box />
            )}
          </button>
        ))}
      </div>
      <dialog
        className="lightbox"
        aria-label="Expanded product image"
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="lightbox-tools">
          <button
            aria-label="Toggle image zoom"
            onClick={() => setZoom((v) => !v)}
          >
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button
            aria-label="Close image"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        <div className={"lightbox-image " + (zoom ? "zoom" : "")}>
          {selected.type === "image" && (
            <Art src={selected.url} alt={product.title} eager sizes="100vw" />
          )}
        </div>
      </dialog>
    </div>
  );
}
