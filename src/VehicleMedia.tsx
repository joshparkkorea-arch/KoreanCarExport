import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  AlertTriangle,
  MoveHorizontal,
} from "lucide-react";
import type { publicVehicle } from "../server/domain";
type Car = ReturnType<typeof publicVehicle>;
type T = (key: string) => string;

export function VehicleGallery({
  car,
  t,
  onModel,
  onExterior,
}: {
  car: Car;
  t: T;
  onModel: () => void;
  onExterior: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const photos = car.photos || [];
  useEffect(() => {
    setIndex(0);
    setFailed(false);
  }, [car.id]);
  const select = (n: number) => {
    setIndex((n + photos.length) % photos.length);
    setFailed(false);
  };
  return (
    <section className="vehicle-gallery" aria-label={t("realPhotos")}>
      <div className="gallery-stage">
        {failed ? (
          <div className="photo-error">
            <Camera />
            {t("photoUnavailable")}
          </div>
        ) : (
          <img
            className="gallery-original"
            src={photos[index]?.url}
            alt={`${car.make} ${car.model} · ${t(photos[index]?.category || "detail")} · ${index + 1}`}
            onError={() => setFailed(true)}
          />
        )}
        <div className="gallery-evidence">
          <Camera size={15} />
          {t("realPhotos")}
        </div>
        {photos.length > 1 && (
          <>
            <button
              className="gallery-arrow previous"
              aria-label={t("previousPhoto")}
              onClick={() => select(index - 1)}
            >
              <ArrowLeft />
            </button>
            <button
              className="gallery-arrow next"
              aria-label={t("nextPhoto")}
              onClick={() => select(index + 1)}
            >
              <ArrowRight />
            </button>
          </>
        )}
        <span className="gallery-count">
          {index + 1} / {photos.length}
        </span>
        <div className="gallery-actions">
          {car.canViewExterior && (
            <button className="btn primary" onClick={onExterior}>
              <MoveHorizontal size={18} />
              {t("viewExterior")}
            </button>
          )}
          {car.canView3D && (
            <button className="btn outline" onClick={onModel}>
              <Box size={17} />
              {t("view3d")}
            </button>
          )}
        </div>
      </div>
      <div className="gallery-thumbnails">
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            className={i === index ? "selected" : ""}
            aria-label={`${t(photo.category)} ${i + 1}`}
            aria-pressed={i === index}
            onClick={() => select(i)}
          >
            <img src={photo.url} loading="lazy" alt="" />
            <small>{i + 1}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function ExteriorPhotoViewer({ car, t }: { car: Car; t: T }) {
  const frames = car.exteriorFrames;
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; index: number; pointer: number } | null>(
    null,
  );
  useEffect(() => {
    setIndex(0);
    setFailed(false);
    const images = frames.map((frame) => {
      const image = new Image();
      image.src = frame.url;
      return image;
    });
    return () => {
      for (const image of images) {
        image.onload = null;
        image.onerror = null;
      }
    };
  }, [car.id]);
  const select = (next: number) => {
    if (!frames.length) return;
    const normalized = ((next % frames.length) + frames.length) % frames.length;
    if (normalized === index) return;
    setFailed(false);
    setLoading(true);
    setIndex(normalized);
  };
  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  };
  if (!frames.length) return <p>{t("photoUnavailable")}</p>;
  return (
    <section className="exterior-explorer" aria-label={t("exteriorTitle")}>
      <div className="exterior-intro">
        <div>
          <strong>
            {car.make} {car.model}
          </strong>
          <span>{car.year}</span>
        </div>
        <p>{t("dragPhotos")}</p>
      </div>
      <div
        className={`exterior-stage ${dragging ? "dragging" : ""}`}
        tabIndex={0}
        role="region"
        aria-label={t("photoSequence")}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest("button"))
            return;
          drag.current = { x: e.clientX, index, pointer: e.pointerId };
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current || drag.current.pointer !== e.pointerId) return;
          select(
            drag.current.index + Math.round((drag.current.x - e.clientX) / 42),
          );
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            select(index + 1);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            select(index - 1);
          } else if (e.key === "Home") {
            e.preventDefault();
            select(0);
          } else if (e.key === "End") {
            e.preventDefault();
            select(frames.length - 1);
          }
        }}
      >
        {failed ? (
          <div className="photo-error">
            <Camera />
            {t("photoUnavailable")}
          </div>
        ) : (
          <img
            className="exterior-original"
            src={frames[index].url}
            alt={`${car.make} ${car.model} · ${t("photoAngle")} ${index + 1}`}
            draggable={false}
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setFailed(true);
            }}
          />
        )}
        {loading && !failed && (
          <div className="exterior-loading" role="status">
            {t("photoLoading")}
          </div>
        )}
        <span className="exterior-original-tag">
          <Camera size={14} />
          {t("originalAngles")}
        </span>
        <span className="exterior-frame-count" aria-live="polite">
          {index + 1} / {frames.length}
        </span>
        <button
          className="gallery-arrow previous"
          aria-label={t("previousPhoto")}
          onClick={() => select(index - 1)}
        >
          <ArrowLeft />
        </button>
        <button
          className="gallery-arrow next"
          aria-label={t("nextPhoto")}
          onClick={() => select(index + 1)}
        >
          <ArrowRight />
        </button>
      </div>
      <div className="exterior-scrubber">
        <MoveHorizontal size={20} />
        <input
          type="range"
          min={0}
          max={frames.length - 1}
          value={index}
          step={1}
          aria-label={t("photoAngle")}
          aria-valuetext={`${index + 1} / ${frames.length}`}
          onChange={(e) => select(Number(e.target.value))}
        />
      </div>
      <div className="exterior-contact-strip">
        {frames.map((frame, i) => (
          <button
            key={frame.id}
            aria-label={`${t("photoAngle")} ${i + 1}`}
            aria-pressed={i === index}
            className={i === index ? "selected" : ""}
            onClick={() => select(i)}
          >
            <img src={frame.url} alt="" />
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function ProvenanceModel({
  car,
  t,
  onError,
}: {
  car: Car;
  t: T;
  onError: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [photo, setPhoto] = useState(0);
  useEffect(() => {
    let active = true;
    const el = ref.current;
    const ready = () => {
      if (active) setLoaded(true);
    };
    el?.addEventListener("load", ready);
    el?.addEventListener("error", onError);
    import("@google/model-viewer").catch(() => {
      if (active) onError();
    });
    return () => {
      active = false;
      el?.removeEventListener("load", ready);
      el?.removeEventListener("error", onError);
    };
  }, [car.id]);
  const viewer = React.createElement(
    "model-viewer",
    {
      ref,
      src: car.modelUrl,
      alt: `${car.make} ${car.model} · ${t(car.modelKind === "estimated" ? "estimated3d" : "view3d")}`,
      "camera-controls": true,
      "touch-action": "pan-y",
      "camera-orbit": "35deg 75deg auto",
      "shadow-intensity": "0.7",
      "environment-image": "neutral",
      "min-camera-orbit": "auto 10deg auto",
      "max-camera-orbit": "auto 170deg auto",
      exposure: "1",
      className: "provenance-model",
    },
    ...car.generatedRegions
      .filter((r) => r.generated)
      .map((r, i) =>
        React.createElement(
          "button",
          {
            key: r.id,
            slot: `hotspot-${r.id}`,
            "data-position": r.position,
            "data-normal": r.normal,
            "data-visibility-attribute": "visible",
            className: `generated-hotspot ${selected === r.id ? "active" : ""}`,
            title: `${t(r.label)} · ${t("generated")}`,
            "aria-label": `${t(r.label)} · ${t("generated")}`,
            onClick: () => setSelected(r.id),
          },
          React.createElement("span", null, String(i + 1)),
          React.createElement("small", null, t("generated")),
        ),
      ),
  );
  return (
    <div className="model-provenance">
      {car.modelKind === "estimated" && (
        <div className="generated-disclosure">
          <AlertTriangle size={21} />
          <div>
            <strong>{t("estimated3d")}</strong>
            <p>{t("estimatedNote")}</p>
          </div>
        </div>
      )}
      <div className="model-layout">
        <div className="model-canvas">
          {viewer}
          {!loaded && <div className="model-loading">{t("loading")}</div>}
          <span className="model-legend">
            <i />
            {t("generated")}
          </span>
        </div>
        <aside className="model-regions">
          {car.generatedRegions.map((r, i) => (
            <button
              key={r.id}
              className={selected === r.id ? "selected" : ""}
              onClick={() => setSelected(r.id)}
            >
              <b>{i + 1}</b>
              <span>{t(r.label)}</span>
              <small>{t("generated")}</small>
            </button>
          ))}
        </aside>
      </div>
      {!!car.photos.length && (
        <section className="model-evidence">
          <div>
            <strong>{t("photoEvidence")}</strong>
            <span>
              {car.photoCount} {t("realPhotos")}
            </span>
          </div>
          <img
            src={car.photos[photo].url}
            alt={`${car.make} ${car.model} · ${t("realPhotos")}`}
          />
          <div className="model-photo-strip">
            {car.photos.slice(0, 20).map((p, i) => (
              <button
                key={p.id}
                aria-label={`${t("realPhotos")} ${i + 1}`}
                aria-pressed={photo === i}
                onClick={() => setPhoto(i)}
              >
                <img src={p.url} loading="lazy" alt="" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function recordPart(part: string, t: T) {
  const map: Record<string, string> = {
    door: "partDoor",
    fender: "partFender",
    hood: "partHood",
    trunk: "partTrunk",
    lid: "",
    roof: "regionRoof",
    pillar: "partPillar",
    member: "partMember",
    front: "front",
    rear: "rear",
    driver: "driverSide",
    passenger: "passengerSide",
  };
  const tokens = part
    .split("_")
    .map((p) => (p in map ? (map[p] ? t(map[p]) : "") : p))
    .filter(Boolean);
  return tokens.join(" · ");
}
