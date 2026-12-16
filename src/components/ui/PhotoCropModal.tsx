"use client";

import { useState, useRef, useEffect, useCallback, MouseEvent, TouchEvent, WheelEvent } from "react";
import { ZoomIn, ZoomOut, RotateCcw, Check, X } from "lucide-react";
import { Button } from "@/components/ui/primitives";

type Props = {
  open: boolean;
  imageSrc: string | null;
  onSave: (croppedDataUrl: string) => void;
  onCancel: () => void;
};

const VIEW_SIZE = 280;
const OUTPUT_SIZE = 256;
const CIRCLE_RADIUS = 120;

export function PhotoCropModal({ open, imageSrc, onSave, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [baseScale, setBaseScale] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const offsetStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  useEffect(() => {
    if (!open || !imageSrc) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setImage(img);
      const maxDimension = Math.max(img.naturalWidth, img.naturalHeight);
      const targetSize = CIRCLE_RADIUS * 2 * 0.88;
      const initialBase = targetSize / maxDimension;
      setBaseScale(initialBase);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.src = imageSrc;
  }, [open, imageSrc]);

  const currentScale = baseScale * zoom;

  const drawMainCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, VIEW_SIZE, VIEW_SIZE);
    ctx.fillStyle = "#0b1424";
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    const centerX = VIEW_SIZE / 2 + offset.x;
    const centerY = VIEW_SIZE / 2 + offset.y;
    const w = image.naturalWidth * currentScale;
    const h = image.naturalHeight * currentScale;

    ctx.drawImage(image, centerX - w / 2, centerY - h / 2, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_SIZE, VIEW_SIZE);
    ctx.arc(VIEW_SIZE / 2, VIEW_SIZE / 2, CIRCLE_RADIUS, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fillStyle = "rgba(11, 20, 36, 0.65)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(VIEW_SIZE / 2, VIEW_SIZE / 2, CIRCLE_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }, [image, currentScale, offset]);

  const drawPreviewCanvas = useCallback(() => {
    const preview = previewCanvasRef.current;
    if (!preview || !image) return;
    const ctx = preview.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, 64, 64);

    ctx.save();
    ctx.beginPath();
    ctx.arc(32, 32, 32, 0, Math.PI * 2);
    ctx.clip();

    const previewFactor = 64 / (CIRCLE_RADIUS * 2);
    ctx.translate(32, 32);
    ctx.translate(offset.x * previewFactor, offset.y * previewFactor);

    const renderW = image.naturalWidth * currentScale * previewFactor;
    const renderH = image.naturalHeight * currentScale * previewFactor;
    ctx.drawImage(image, -renderW / 2, -renderH / 2, renderW, renderH);

    ctx.restore();
  }, [image, currentScale, offset]);

  useEffect(() => {
    drawMainCanvas();
    drawPreviewCanvas();
  }, [drawMainCanvas, drawPreviewCanvas]);

  function handleMouseDown(e: MouseEvent) {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    offsetStartRef.current = { ...offset };
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: offsetStartRef.current.x + dx,
      y: offsetStartRef.current.y + dy,
    });
  }

  function handleMouseUp() {
    setIsDragging(false);
  }

  function handleTouchStart(e: TouchEvent) {
    if (e.touches.length === 1) {
      setIsDragging(true);
      dragStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      offsetStartRef.current = { ...offset };
    }
  }

  function handleTouchMove(e: TouchEvent) {
    if (!isDragging || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - dragStartRef.current.x;
    const dy = e.touches[0].clientY - dragStartRef.current.y;
    setOffset({
      x: offsetStartRef.current.x + dx,
      y: offsetStartRef.current.y + dy,
    });
  }

  function handleTouchEnd() {
    setIsDragging(false);
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((z) => Math.min(Math.max(z + delta, 0.5), 3.5));
  }

  function handleReset() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function handleCropConfirm() {
    if (!image) return;

    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = OUTPUT_SIZE;
    outputCanvas.height = OUTPUT_SIZE;
    const ctx = outputCanvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    const outputFactor = OUTPUT_SIZE / (CIRCLE_RADIUS * 2);

    ctx.save();
    ctx.translate(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2);
    ctx.translate(offset.x * outputFactor, offset.y * outputFactor);

    const renderW = image.naturalWidth * currentScale * outputFactor;
    const renderH = image.naturalHeight * currentScale * outputFactor;
    ctx.drawImage(image, -renderW / 2, -renderH / 2, renderW, renderH);
    ctx.restore();

    const dataUrl = outputCanvas.toDataURL("image/webp", 0.85);
    onSave(dataUrl);
  }

  if (!open || !imageSrc) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-editor-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
    >
      <div
        className="absolute inset-0 bg-[#0f1b2d]/45"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-lg)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h2
            id="photo-editor-title"
            className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]"
          >
            Adjust Profile Photo
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close photo editor"
            className="rounded-[8px] p-1.5 text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <p className="mt-2.5 text-[13px] text-[var(--muted)]">
          Drag to center the face and adjust zoom.
        </p>

        <div className="mt-3.5 flex flex-col items-center">
          <div
            className="relative select-none overflow-hidden rounded-[12px] border border-[var(--border)] bg-[#0b1424] cursor-grab active:cursor-grabbing"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onWheel={handleWheel}
            style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
          >
            <canvas
              ref={canvasRef}
              width={VIEW_SIZE}
              height={VIEW_SIZE}
              className="block"
            />
          </div>

          <div className="mt-4 flex w-full items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(z - 0.1, 0.5))}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                title="Zoom out"
              >
                <ZoomOut size={15} strokeWidth={1.75} />
              </button>

              <input
                type="range"
                min="0.5"
                max="3.5"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-[var(--brand)]"
                title={`Zoom: ${Math.round(zoom * 100)}%`}
              />

              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(z + 0.1, 3.5))}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                title="Zoom in"
              >
                <ZoomIn size={15} strokeWidth={1.75} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              title="Reset zoom and center"
            >
              <RotateCcw size={13} strokeWidth={1.75} />
              Reset
            </button>

            <div className="border-l border-[var(--border)] pl-2.5">
              <canvas
                ref={previewCanvasRef}
                width={64}
                height={64}
                className="h-9 w-9 rounded-full border border-[var(--border)]"
                title="Profile preview"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[var(--border)] pt-3.5">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={handleCropConfirm}>
            <Check size={14} strokeWidth={1.75} />
            Save Photo
          </Button>
        </div>
      </div>
    </div>
  );
}
