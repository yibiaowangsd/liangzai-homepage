"use client";
import { useEffect, useRef, useState } from "react";
import { useExperience } from "../experience/Motion";
import type { ModelMode } from "../experience/three/character-assets";
import type { GalleryScene } from "./gallery-scene";

const labels = { liangzai: "量仔", nailong: "奶蛙", duo: "双人合照" };
const views = { front: "正面", side: "侧面", back: "背面" };
type View = keyof typeof views;

export default function ModelGallery({ initialMode }: { initialMode: ModelMode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<GalleryScene | null>(null);
  const { enabled } = useExperience();
  const [mode, setMode] = useState(initialMode);
  const [view, setView] = useState<View>("front");
  const [rotate, setRotate] = useState(false);
  const [manual, setManual] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const rotating = rotate && enabled && status === "ready";

  useEffect(() => {
    const controller = new AbortController();
    let instance: GalleryScene | undefined;
    function release() {
      controller.abort();
      instance?.dispose();
      scene.current = null;
    }
    function fallback() {
      if (controller.signal.aborted) return;
      release();
      setRotate(false);
      setManual(false);
      setStatus("fallback");
    }
    void import("./gallery-scene").then(async ({ createGalleryScene }) => {
      if (controller.signal.aborted || !canvas.current) return;
      instance = createGalleryScene(canvas.current, () => {
        if (!controller.signal.aborted) setStatus("ready");
      }, fallback);
      scene.current = instance;
      await instance.load(mode, controller.signal);
    }).catch(fallback);
    return release;
  }, [mode, attempt]);

  useEffect(() => {
    if (status === "ready") scene.current?.setView(view);
  }, [view, status]);
  useEffect(() => { scene.current?.setRotate(rotating); }, [rotating, status]);

  function choose(next: ModelMode) {
    if (next === mode) return;
    setStatus("loading");
    setMode(next);
    setView("front");
    setManual(false);
    setRotate(false);
    const url = new URL(location.href);
    if (next === "duo") url.searchParams.delete("character");
    else url.searchParams.set("character", next === "nailong" ? "naiwa" : next);
    history.replaceState(history.state, "", url);
  }

  function selectView(next: View) {
    setRotate(false);
    setManual(false);
    scene.current?.setRotate(false);
    if (view === next) scene.current?.setView(next);
    else setView(next);
  }

  return (
    <section className="model-gallery" aria-label="交互模型鉴赏">
      <div className="model-gallery-toolbar">
        <div role="group" aria-label="选择展示模型">
          {(Object.keys(labels) as ModelMode[]).map(id => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => choose(id)}>{labels[id]}</button>
          ))}
        </div>
        <span className="model-gallery-status" role="status">
          {status === "loading" ? "正在载入模型…" : status === "fallback" ? "照片预览 · 使用下方按钮切换视角" : "拖动旋转 · 滚轮或双指缩放"}
        </span>
      </div>
      <div className="model-gallery-stage">
        <canvas
          key={attempt}
          ref={canvas}
          role="img"
          aria-label={`${labels[mode]}三维模型，拖动旋转，滚轮缩放。也可使用下方视角与缩放按钮操作。`}
          aria-hidden={status !== "ready"}
          onPointerDown={() => { setRotate(false); setManual(true); }}
        />
        {status !== "ready" && (
          <img className="model-gallery-photo" src={`/assets/models/observatory/${mode}-${view}.webp`}
            width="768" height="864" alt={`${labels[mode]}${views[view]}模型照片`} />
        )}
        <span className="model-gallery-number">{mode === "duo" ? "01 + 02" : mode === "liangzai" ? "01" : "02"}</span>
      </div>
      <div className="model-gallery-controls">
        <div role="group" aria-label="选择模型视角">
          {(Object.keys(views) as View[]).map(id => (
            <button key={id} type="button" aria-pressed={!manual && !rotating && view === id} onClick={() => selectView(id)}>{views[id]}</button>
          ))}
        </div>
        {status === "fallback" ? (
          <button type="button" onClick={() => { setStatus("loading"); setAttempt(n => n + 1); }}>重新加载 3D 模型</button>
        ) : (
          <>
            <div className="model-zoom-controls" role="group" aria-label="缩放模型">
              <button type="button" disabled={status !== "ready"} aria-label="缩小模型" onClick={() => scene.current?.zoom(1.2)}>−</button>
              <button type="button" disabled={status !== "ready"} aria-label="放大模型" onClick={() => scene.current?.zoom(1 / 1.2)}>＋</button>
            </div>
            <button type="button" disabled={status !== "ready" || !enabled} aria-pressed={rotating}
              title={enabled ? undefined : "动效已暂停，可手动拖动模型"}
              onClick={() => { setRotate(!rotating); setManual(true); }}>自动旋转</button>
            <button type="button" onClick={() => selectView("front")}>重置视角</button>
          </>
        )}
      </div>
    </section>
  );
}
