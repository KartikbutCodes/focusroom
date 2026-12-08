"use client";

import { useEffect, useRef } from "react";

interface Raindrop {
  x: number;
  y: number;
  length: number;
  speed: number;
  opacity: number;
}

const FRAME_INTERVAL_MS = 1000 / 30;
const DESKTOP_DROP_COUNT = 60;
const MOBILE_DROP_COUNT = 25;

export function RainyWindowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const activeCanvas = canvas;
    const drawingContext = context;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let lastFrameAt = 0;
    let animationFrame = 0;
    let drops: Raindrop[] = [];
    const mobileViewport = window.matchMedia("(max-width: 700px)");

    function resize() {
      const bounds = activeCanvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = bounds.width;
      height = bounds.height;
      activeCanvas.width = Math.round(width * pixelRatio);
      activeCanvas.height = Math.round(height * pixelRatio);
      drawingContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      const dropCount = mobileViewport.matches
        ? MOBILE_DROP_COUNT
        : DESKTOP_DROP_COUNT;
      drops = Array.from({ length: dropCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        length: 10 + Math.random() * 22,
        speed: 90 + Math.random() * 150,
        opacity: 0.12 + Math.random() * 0.2,
      }));
      drawStatic();
    }

    function drawStatic() {
      drawingContext.clearRect(0, 0, width, height);
      for (const drop of drops) {
        drawingContext.beginPath();
        drawingContext.moveTo(drop.x, drop.y);
        drawingContext.lineTo(drop.x - 3, drop.y + drop.length);
        drawingContext.strokeStyle = `rgba(186, 218, 238, ${drop.opacity})`;
        drawingContext.lineWidth = 1;
        drawingContext.stroke();
      }
    }

    function drawFrame(timestamp: number) {
      if (
        document.visibilityState === "hidden" ||
        reducedMotion.matches
      ) {
        animationFrame = 0;
        return;
      }
      if (timestamp - lastFrameAt >= FRAME_INTERVAL_MS) {
        const deltaSeconds = Math.min(
          0.06,
          (timestamp - (lastFrameAt || timestamp)) / 1000,
        );
        lastFrameAt = timestamp;
        drawingContext.clearRect(0, 0, width, height);
        for (const drop of drops) {
          drop.y += drop.speed * deltaSeconds;
          drop.x -= drop.speed * deltaSeconds * 0.035;
          if (drop.y - drop.length > height) {
            drop.y = -drop.length;
            drop.x = Math.random() * width;
          }
          if (drop.x < -5) drop.x = width + 5;
          drawingContext.beginPath();
          drawingContext.moveTo(drop.x, drop.y);
          drawingContext.lineTo(drop.x - 3, drop.y + drop.length);
          drawingContext.strokeStyle = `rgba(186, 218, 238, ${drop.opacity})`;
          drawingContext.lineWidth = 1;
          drawingContext.stroke();
        }
      }
      animationFrame = window.requestAnimationFrame(drawFrame);
    }

    function startAnimation() {
      if (
        animationFrame !== 0 ||
        reducedMotion.matches ||
        document.visibilityState === "hidden"
      ) {
        return;
      }
      lastFrameAt = 0;
      animationFrame = window.requestAnimationFrame(drawFrame);
    }

    function syncMotionPreference() {
      if (reducedMotion.matches) {
        if (animationFrame !== 0) window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        drawStatic();
      } else {
        startAnimation();
      }
    }

    function syncVisibility() {
      if (document.visibilityState === "hidden") {
        if (animationFrame !== 0) window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      } else {
        startAnimation();
      }
    }

    const observer = new ResizeObserver(resize);
    observer.observe(activeCanvas);
    resize();
    reducedMotion.addEventListener("change", syncMotionPreference);
    mobileViewport.addEventListener("change", resize);
    document.addEventListener("visibilitychange", syncVisibility);
    startAnimation();

    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener("change", syncMotionPreference);
      mobileViewport.removeEventListener("change", resize);
      document.removeEventListener("visibilitychange", syncVisibility);
      if (animationFrame !== 0) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  return <canvas ref={canvasRef} className="rainy-window-rain" />;
}
