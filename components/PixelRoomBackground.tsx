"use client";

import { useEffect, useState } from "react";
import { ThemeMesh } from "@/components/ThemeMesh";
import { isNightInLocalTime } from "@/lib/themes";

export function PixelRoomBackground() {
  const [night, setNight] = useState(true);

  useEffect(() => {
    function updateLocalTime() {
      setNight(isNightInLocalTime(new Date().getHours()));
    }
    updateLocalTime();
    const interval = window.setInterval(updateLocalTime, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pixel-room-atmosphere"
      data-night={night}
    >
      <div className="atmosphere-noise" />
      <ThemeMesh className="theme-atmosphere-mesh pixel-room-mesh" />
      <div className="pixel-room-window">
        <div className="pixel-room-sky">
          <span className="pixel-room-sun-moon" />
          <span className="pixel-room-cloud" />
          <span className="pixel-room-hill pixel-room-hill-back" />
          <span className="pixel-room-hill pixel-room-hill-front" />
        </div>
      </div>
      <div className="pixel-room-lamp">
        <span />
      </div>
      <span className="pixel-room-cursor" />
      <div className="pixel-room-floor" />
    </div>
  );
}
