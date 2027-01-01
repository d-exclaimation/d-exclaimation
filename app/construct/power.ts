//
//  power.ts
//  d-exclaimation
//
//  Some phones report their charge. Others only give us fewer frames to draw in.
//

import { useEffect, useState } from "react";

type Battery = EventTarget & { charging: boolean; level: number };

export function usePowerSaver(stop: number, picked: number | null) {
  const [low, setLow] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const device = navigator as Navigator & { getBattery?: () => Promise<Battery> };
    const controller = new AbortController();
    const { signal } = controller;
    const watch = async () => {
      const battery = await device.getBattery?.();
      if (!battery || signal.aborted) return;
      const read = () => setLow(!battery.charging && battery.level <= 0.2);
      battery.addEventListener("levelchange", read, { signal });
      battery.addEventListener("chargingchange", read, { signal });
      read();
    };
    // Permissions policy can block the API even if it's present.
    void watch().catch(() => {});
    return () => controller.abort();
  }, []);

  // A phone in power saving mode can be capped at 30 Hz. Sample briefly when
  // we arrive or return, ignoring an occasional long frame and hidden tabs.
  useEffect(() => {
    if (low || !matchMedia("(pointer: coarse)").matches) return;
    let frame = 0;
    const sample = () => {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      let last = 0;
      let count = 0;
      let missed = 0;
      const check = (now: number) => {
        if (last && now - last > 25) missed++;
        last = now;
        if (count++ < 10) frame = requestAnimationFrame(check);
        else setSlow(missed >= 7);
      };
      frame = requestAnimationFrame(check);
    };
    // Check before the first tap, then again after the outgoing scene has stopped drawing.
    // On a selected card measure the new animation once it's underway.
    if (picked === null) sample();
    const timer = window.setTimeout(sample, picked === null ? 1000 : 600);
    document.addEventListener("visibilitychange", sample);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sample);
    };
  }, [stop, picked, low]);

  return low || slow;
}
