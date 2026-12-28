import { useEffect, useId, useRef, useState } from "react";
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  UploadCloud,
  GripVertical,
  Box,
  Play,
  MonitorPlay,
} from "lucide-react";
import { api } from "../services/firestore";
import { uploadPreviewFiles } from "../services/mediaUpload";
import { Art, Field, Notice } from "../components/UI";
import {
  amountInput,
  parseAmount,
  movePreview,
} from "../../shared/productEditor";
import { youtubeUrl, youtubeVideoId } from "../../shared/media";
import { digits, money } from "../../shared/store";

export function Upload({
  onUpload,
  images = false,
  multiple = false,
  maxFiles = 1,
  onBusyChange,
  disabled = false,
}) {
  const [busy, set] = useState(false),
    [dragging, setDragging] = useState(false),
    inFlight = useRef(false),
    [error, fail] = useState(""),
    [progress, setProgress] = useState(""),
    [result, setResult] = useState(null);
  async function send(files) {
    if (!files.length || inFlight.current || disabled || maxFiles < 1) return;
    fail("");
    setResult(null);
    if (files.length > maxFiles) {
      fail(
        `Choose up to ${maxFiles} more preview${maxFiles === 1 ? "" : "s"}. Remove an existing preview to make room.`,
      );
      return;
    }
    inFlight.current = true;
    set(true);
    onBusyChange?.(true);
    try {
      setResult(
        await uploadPreviewFiles(files, {
          upload: (file) => api("/admin/media", "POST", file),
          onUpload,
          onProgress: (current, total) =>
            setProgress(`Uploading ${current} of ${total}…`),
        }),
      );
    } finally {
      inFlight.current = false;
      set(false);
      onBusyChange?.(false);
      setProgress("");
    }
  }
  return (
    <div
      className={"upload-area" + (dragging ? " is-dragging" : "")}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect =
          busy || disabled || maxFiles < 1 ? "none" : "copy";
        setDragging(!busy && !disabled && maxFiles > 0);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setDragging(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(false);
        send(Array.from(event.dataTransfer.files));
      }}
    >
      <label className={"upload" + (multiple ? " upload-dropzone" : "")}>
        {multiple && <UploadCloud size={28} aria-hidden="true" />}
        <span>
          {busy
            ? progress || "Uploading…"
            : multiple
              ? "Upload public previews"
              : "Upload public preview"}
        </span>
        {multiple && <small>Drop files here or click to browse</small>}
        <input
          disabled={busy || disabled || maxFiles < 1}
          type="file"
          multiple={multiple}
          aria-label={
            multiple ? "Upload public previews" : "Upload public preview"
          }
          accept={
            images
              ? "image/png,image/jpeg,image/webp,image/avif,image/gif"
              : "image/png,image/jpeg,image/webp,image/avif,image/gif,video/mp4,video/webm,.glb,.gltf"
          }
          onChange={async (e) => {
            const files = Array.from(e.currentTarget.files);
            e.currentTarget.value = "";
            await send(files);
          }}
        />
      </label>
      <Notice error>{error}</Notice>
      <div aria-live="polite" aria-atomic="true">
        {busy && <p>{progress}</p>}
        {result?.uploaded > 0 && (
          <p>
            Uploaded {result.uploaded} preview{result.uploaded === 1 ? "" : "s"}
            . Save your changes to keep these previews.
          </p>
        )}
      </div>
      {result?.failed.length > 0 && (
        <>
          <Notice error>
            <ul>
              {result.failed.map(({ file, message }, index) => (
                <li key={index}>
                  {file.name} — {message}
                </li>
              ))}
            </ul>
          </Notice>
          <button
            className="button secondary"
            type="button"
            disabled={busy || disabled || maxFiles < 1}
            onClick={() => send(result.failed.map(({ file }) => file))}
          >
            Retry failed uploads
          </button>
        </>
      )}
    </div>
  );
}
export function TagField({ label, value, onChange }) {
  const [input, set] = useState(value.join(", "));
  return (
    <Field
      label={label + " (comma separated)"}
      value={input}
      onChange={(v) => {
        set(v);
        onChange([
          ...new Set(
            v
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ]);
      }}
    />
  );
}
export function YouTubeInput({ value, onAdd, disabled }) {
  const [input, setInput] = useState(""),
    [error, fail] = useState("");
  function add() {
    if (disabled) return;
    const url = youtubeUrl(input);
    if (!url) {
      fail(
        "Paste a valid YouTube video URL, such as a watch, share or Shorts link.",
      );
      return;
    }
    if (value.some((item) => item.type === "youtube" && item.url === url)) {
      fail("This YouTube video is already in the gallery.");
      return;
    }
    onAdd({ type: "youtube", url });
    setInput("");
    fail("");
  }
  return (
    <div className="youtube-input">
      <h3>
        <MonitorPlay size={20} aria-hidden="true" /> YouTube video preview
      </h3>
      <p className="muted">
        Paste a video URL. Viewers choose when to load the YouTube player. The
        video must allow embedding.
      </p>
      <div className="row">
        <Field
          label="YouTube video URL"
          value={input}
          disabled={disabled}
          maxLength={2048}
          placeholder="https://www.youtube.com/watch?v=…"
          onChange={(next) => {
            setInput(next);
            fail("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          className="button secondary"
          disabled={disabled}
          onClick={add}
        >
          <Plus size={17} /> Add YouTube preview
        </button>
      </div>
      <Notice error>{error}</Notice>
    </div>
  );
}
export function MoneyField({
  label,
  value,
  currency,
  onChange,
  required = false,
}) {
  const [editing, setEditing] = useState(null),
    hint = useId(),
    control = useRef();
  const input =
    editing?.amount === value && editing?.currency === currency
      ? editing.input
      : amountInput(value, currency);
  useEffect(() => {
    control.current?.setCustomValidity(
      input && parseAmount(input, currency) === null
        ? "Enter a valid price within the supported amount and decimal places."
        : "",
    );
  }, [input, currency]);
  return (
    <div className="money-field">
      <Field
        label={`${label} (${currency})`}
        type="text"
        inputMode={digits(currency) ? "decimal" : "numeric"}
        required={required}
        placeholder={
          required ? "Enter a price" : "Choose No surcharge or enter an amount"
        }
        aria-describedby={hint}
        value={input}
        onBlur={() => {
          if (parseAmount(input, currency) !== null) setEditing(null);
        }}
        onChange={(v) => {
          const amount = parseAmount(v, currency);
          setEditing({ input: v, amount, currency });
          onChange(amount);
        }}
        inputRef={control}
        pattern={
          digits(currency)
            ? `(?:[0-9]+(?:[.][0-9]{0,${digits(currency)}})?|[.][0-9]{1,${digits(currency)}})`
            : "[0-9]+"
        }
        maxLength={18}
      />
      <small className="muted" id={hint}>
        {Number.isSafeInteger(value)
          ? `${money(value, currency)} · ${value} minor units`
          : `Enter an amount in ${currency}${digits(currency) ? ` with up to ${digits(currency)} decimal places` : " using whole units"}.`}
      </small>
    </div>
  );
}
export function MediaManager({ value, thumbnail, onChange, disabled }) {
  const [dragged, setDragged] = useState(""),
    [over, setOver] = useState("");
  const move = (from, to) => {
    if (!disabled) onChange(movePreview(value, from, to), thumbnail);
  };
  return (
    <div className="media-manager" aria-label="Preview order">
      {value.map((m, i) => (
        <div
          className={
            "panel media-tile" +
            (over === m.url ? " drop-target" : "") +
            (dragged === m.url ? " dragging" : "")
          }
          key={m.url}
          draggable={!disabled}
          onDragStart={(event) => {
            if (disabled || event.target.closest("button")) {
              event.preventDefault();
              return;
            }
            setDragged(m.url);
            event.dataTransfer.setData("application/x-nauth-preview", m.url);
            event.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(event) => {
            if (
              disabled ||
              !event.dataTransfer.types.includes("application/x-nauth-preview")
            )
              return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setOver(m.url);
          }}
          onDrop={(event) => {
            if (
              disabled ||
              !event.dataTransfer.types.includes("application/x-nauth-preview")
            )
              return;
            event.preventDefault();
            move(
              value.findIndex(
                (item) =>
                  item.url ===
                  event.dataTransfer.getData("application/x-nauth-preview"),
              ),
              i,
            );
            setDragged("");
            setOver("");
          }}
          onDragEnd={() => {
            setDragged("");
            setOver("");
          }}
        >
          <div className="media-tile-top">
            <span>
              <GripVertical size={14} aria-hidden="true" /> Preview {i + 1}
            </span>
            {thumbnail === m.url && <span className="cover-badge">Cover</span>}
          </div>
          {m.type === "image" ? (
            <Art src={m.url} alt={"Preview " + (i + 1)} sizes="200px" />
          ) : (
            <div className="media-placeholder">
              {m.type === "youtube" ? (
                <MonitorPlay />
              ) : m.type === "video" ? (
                <Play />
              ) : (
                <Box />
              )}
              <span>
                {m.type === "youtube" ? "YouTube video" : m.type + " preview"}
              </span>
              {m.type === "youtube" && <small>{youtubeVideoId(m.url)}</small>}
            </div>
          )}
          <div className="media-actions">
            {m.type === "image" && (
              <button
                type="button"
                disabled={disabled}
                className="text-link"
                onClick={() => onChange(value, m.url)}
              >
                {thumbnail === m.url ? "✓ Thumbnail" : "Use thumbnail"}
              </button>
            )}
            <div className="row">
              <button
                type="button"
                className="icon-button"
                disabled={disabled || i === 0}
                aria-label={"Move preview " + (i + 1) + " earlier"}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                className="icon-button"
                disabled={disabled || i === value.length - 1}
                aria-label={"Move preview " + (i + 1) + " later"}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                className="icon-button danger"
                disabled={disabled}
                aria-label={"Remove media " + (i + 1)}
                onClick={() => {
                  const remaining = value.filter((x) => x.url !== m.url);
                  onChange(
                    remaining,
                    thumbnail === m.url
                      ? remaining.find((x) => x.type === "image")?.url || ""
                      : thumbnail,
                  );
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Repeater({ title, value, onChange, blank, render }) {
  return (
    <section className="subform">
      <h2>{title}</h2>
      {value.map((row, i) => (
        <div className="repeat-row" key={row.id || i}>
          {render(
            row,
            (next) =>
              onChange(value.map((v, k) => (k === i ? { ...v, ...next } : v))),
            i,
          )}
          <button
            aria-label={"Remove " + title + " " + (i + 1)}
            className="text-link danger"
            type="button"
            onClick={() => onChange(value.filter((_, k) => k !== i))}
          >
            <Trash2 size={15} /> Remove
          </button>
        </div>
      ))}
      <button
        className="button secondary"
        type="button"
        onClick={() =>
          onChange([
            ...value,
            typeof blank === "function" ? blank() : { ...blank },
          ])
        }
      >
        <Plus size={16} /> Add {title.toLowerCase()}
      </button>
    </section>
  );
}
export function OrderedProducts({ value, onChange, products }) {
  const move = (i, d) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="stack">
      {value.map((id, i) => (
        <div className="between" key={id}>
          <span>{products.find((p) => p.id === id)?.title || id}</span>
          <div className="row">
            <button
              type="button"
              aria-label="Move product up"
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              aria-label="Move product down"
              disabled={i === value.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={15} />
            </button>
            <button
              type="button"
              aria-label="Remove product"
              onClick={() => onChange(value.filter((k) => k !== id))}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ))}
      <Field
        label="Add product"
        value=""
        onChange={(id) => id && onChange([...value, id])}
        choices={[
          ["", "Select a product"],
          ...products
            .filter((p) => !value.includes(p.id))
            .map((p) => [p.id, p.title]),
        ]}
      />
    </div>
  );
}
