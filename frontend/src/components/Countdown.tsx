import { useEffect, useState } from "react";

interface CountdownProps {
  targetIso: string;
  className?: string;
}

function secondsUntil(targetIso: string): number {
  const target = Date.parse(targetIso);
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.floor((target - Date.now()) / 1000));
}

/** 拆成时分秒，供 HUD 时钟分段渲染（比一串冒号更耐看、更易读）。 */
export function splitDuration(totalSeconds: number) {
  const total = Math.max(0, Math.floor(totalSeconds));
  return {
    h: String(Math.floor(total / 3600)).padStart(2, "0"),
    m: String(Math.floor((total % 3600) / 60)).padStart(2, "0"),
    s: String(total % 60).padStart(2, "0"),
  };
}

/** 距下一个刷新时刻（北京时间 08:00 = 00:00 UTC）的倒计时。 */
export default function Countdown({ targetIso, className }: CountdownProps) {
  const [remaining, setRemaining] = useState(() => secondsUntil(targetIso));

  useEffect(() => {
    setRemaining(secondsUntil(targetIso));
    const timer = window.setInterval(() => setRemaining(secondsUntil(targetIso)), 1000);
    return () => window.clearInterval(timer);
  }, [targetIso]);

  const { h, m, s } = splitDuration(remaining);

  return (
    <span className={className} title="每日商店于北京时间 08:00 刷新，届时点击刷新即可">
      {h}:{m}:{s}
    </span>
  );
}
