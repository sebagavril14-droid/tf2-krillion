"use client";

import { useState, useEffect, useRef } from "react";

interface PayloadTrackProps {
  totalScore: number;
  maxScore: number;
  lastPointsEarned?: number | null;
  onDetonate?: () => void;
}

const MAX_HMU = 9000;
const CAMERA_STOP_HMU = 8100;

const CHECKPOINT_SECONDS = {
  SPAWN: 0,
  CAP_A: 13.23,
  CAP_B: 20.23,
  CAP_C: 31.17,
};

const BADWATER_CHECKPOINTS = [
  { label: "SPAWN", hmu: 0 },
  { label: "CAP A", hmu: 2250 },
  { label: "CAP B", hmu: 4500 },
  { label: "CAP C", hmu: 6750 },
  { label: "FINAL PIT", hmu: 9000 },
];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getVideoTimeForHmu(hmu: number, videoDuration: number): number {
  const maxSafeTime = Math.max(0, videoDuration - 0.05);
  if (maxSafeTime <= 0) return 0;

  const clampedHmu = Math.min(CAMERA_STOP_HMU, Math.max(0, hmu));

  const stops = [
    { hmu: 0, time: CHECKPOINT_SECONDS.SPAWN },
    { hmu: 2250, time: Math.min(CHECKPOINT_SECONDS.CAP_A, maxSafeTime) },
    { hmu: 4500, time: Math.min(CHECKPOINT_SECONDS.CAP_B, maxSafeTime) },
    { hmu: 6750, time: Math.min(CHECKPOINT_SECONDS.CAP_C, maxSafeTime) },
    { hmu: CAMERA_STOP_HMU, time: maxSafeTime },
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const start = stops[i];
    const end = stops[i + 1];
    if (clampedHmu >= start.hmu && clampedHmu <= end.hmu) {
      const segmentT = (clampedHmu - start.hmu) / (end.hmu - start.hmu);
      return start.time + segmentT * (end.time - start.time);
    }
  }

  return maxSafeTime;
}

interface FallingCartState {
  x: number;
  y: number;
  progress: number;
}

interface ExplosionState {
  x: number;
  y: number;
  active: boolean;
}

const SPARK_PARTICLES = [
  { id: 0, dx: "-28px", dy: "10px", delay: "0s", dur: "0.28s", size: "h-1.5 w-1.5" },
  { id: 1, dx: "-36px", dy: "4px", delay: "0.06s", dur: "0.25s", size: "h-1 w-1" },
  { id: 2, dx: "-22px", dy: "14px", delay: "0.12s", dur: "0.30s", size: "h-1.5 w-1.5" },
  { id: 3, dx: "-40px", dy: "12px", delay: "0.18s", dur: "0.24s", size: "h-1 w-1" },
  { id: 4, dx: "-30px", dy: "2px", delay: "0.22s", dur: "0.29s", size: "h-1 w-1" },
  { id: 5, dx: "-20px", dy: "9px", delay: "0.09s", dur: "0.27s", size: "h-1.5 w-1.5" },
];

export default function PayloadTrack({
  totalScore,
  maxScore,
  lastPointsEarned,
  onDetonate,
}: PayloadTrackProps) {
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [useFallbackCart, setUseFallbackCart] = useState(false);

  const [animatedHmu, setAnimatedHmu] = useState(0);
  const [isMoving, setIsMoving] = useState(false);
  const animatedHmuRef = useRef(0);

  const [cartHiddenInTrack, setCartHiddenInTrack] = useState(false);
  const [fallingCart, setFallingCart] = useState<FallingCartState | null>(null);
  const [explosion, setExplosion] = useState<ExplosionState | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const finaleTriggeredRef = useRef(false);

  const targetHmu = Math.min(
    MAX_HMU,
    Math.max(0, Math.round((totalScore / maxScore) * MAX_HMU))
  );

  const lastHmuPushed =
    lastPointsEarned && lastPointsEarned > 0
      ? Math.round((lastPointsEarned / maxScore) * MAX_HMU)
      : 0;

  function getEdgeScreenCoords() {
    const vp = viewportRef.current;
    if (!vp) return { x: window.innerWidth * 0.5, y: 260 };
    const rect = vp.getBoundingClientRect();
    return {
      x: Math.min(window.innerWidth - 24, rect.left + rect.width * 0.98),
      y: rect.bottom - 32,
    };
  }

  function launchPitFinale() {
    if (finaleTriggeredRef.current) return;
    finaleTriggeredRef.current = true;

    setCartHiddenInTrack(true);
    setIsMoving(true);

    const dropDuration = 950;
    const startTime = performance.now();

    function stepDrop(now: number) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / dropDuration);

      const startCoords = getEdgeScreenCoords();
      const sbEl = document.getElementById("tf2-scoreboard");
      const sbRect = sbEl?.getBoundingClientRect();
      const isDesktopSideBySide = window.innerWidth >= 1024;

      const rawEndX = sbRect
        ? sbRect.left + sbRect.width * 0.5
        : isDesktopSideBySide
        ? startCoords.x + 180
        : window.innerWidth * 0.5;

      // Keep impact safely inside the horizontal viewport on both mobile and desktop
      const endX = Math.max(80, Math.min(window.innerWidth - 80, rawEndX));

      // On mobile (stacked layout), target the visible portion of the scoreboard or lower viewport
      const endY =
        !isDesktopSideBySide && sbRect
          ? Math.min(window.innerHeight - 24, Math.max(startCoords.y + 180, sbRect.top + 140))
          : window.innerHeight - 24;

      // On mobile, curve gently outward then back inward toward the stacked scoreboard
      const arcOffset = !isDesktopSideBySide ? Math.sin(t * Math.PI) * 36 : 0;
      const currentX = startCoords.x + (endX - startCoords.x) * t + arcOffset;
      const currentY = startCoords.y + (endY - startCoords.y) * (t * t);

      if (t < 1) {
        setFallingCart({
          x: currentX,
          y: currentY,
          progress: t,
        });
        requestAnimationFrame(stepDrop);
      } else {
        setFallingCart(null);
        setIsMoving(false);
        setExplosion({ x: endX, y: endY, active: true });

        setTimeout(() => {
          onDetonate?.();
        }, 130);

        document.body.animate(
          [
            { transform: "translate(0px, 0px)" },
            { transform: "translate(-12px, 10px)" },
            { transform: "translate(12px, -10px)" },
            { transform: "translate(-9px, -6px)" },
            { transform: "translate(8px, 6px)" },
            { transform: "translate(-4px, 3px)" },
            { transform: "translate(0px, 0px)" },
          ],
          { duration: 600, easing: "ease-out" }
        );

        setTimeout(() => {
          setExplosion(null);
        }, 2400);
      }
    }

    requestAnimationFrame(stepDrop);
  }

  useEffect(() => {
    const video = videoRef.current;
    if (video && video.readyState >= 1) {
      setVideoReady(true);
      if (animatedHmuRef.current === 0) {
        video.currentTime = 0;
      }
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;

    if (targetHmu === 0) {
      animatedHmuRef.current = 0;
      setAnimatedHmu(0);
      setIsMoving(false);
      finaleTriggeredRef.current = false;
      setCartHiddenInTrack(false);
      setFallingCart(null);
      setExplosion(null);
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
      return;
    }

    const startHmu = animatedHmuRef.current;
    const deltaHmu = targetHmu - startHmu;
    if (deltaHmu === 0) return;

    setIsMoving(true);
    const durationSec = Math.min(2.2, Math.max(1.2, Math.abs(deltaHmu) * 0.00055));
    const durationMs = durationSec * 1000;
    const startTime = performance.now();

    const startVideoTime =
      video && video.duration ? getVideoTimeForHmu(startHmu, video.duration) : 0;
    const endVideoTime =
      video && video.duration ? getVideoTimeForHmu(targetHmu, video.duration) : 0;
    const totalVideoDelta = Math.max(0, endVideoTime - startVideoTime);

    if (video && totalVideoDelta > 0.01) {
      video.currentTime = startVideoTime;
      video.play().catch(() => {});
    }

    let rafId: number;

    function animateFrame(now: number) {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / durationMs);
      const easedT = easeInOutCubic(rawT);

      const current = Math.round(startHmu + deltaHmu * easedT);
      animatedHmuRef.current = current;
      setAnimatedHmu(current);

      if (video && totalVideoDelta > 0.01) {
        const slope =
          rawT < 0.5 ? 12 * rawT * rawT : 3 * Math.pow(-2 * rawT + 2, 2);
        const avgSpeed = totalVideoDelta / durationSec;
        const desiredRate = Math.min(8, Math.max(0.1, avgSpeed * slope));
        video.playbackRate = desiredRate;
      }

      if (rawT < 1) {
        rafId = requestAnimationFrame(animateFrame);
      } else {
        if (video && totalVideoDelta > 0.01) {
          video.pause();
          video.playbackRate = 1;
          video.currentTime = endVideoTime;
        }
        if (targetHmu >= MAX_HMU) {
          launchPitFinale();
        } else {
          setIsMoving(false);
        }
      }
    }

    rafId = requestAnimationFrame(animateFrame);
    return () => {
      cancelAnimationFrame(rafId);
      if (video) video.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetHmu]);

  const rollProgress =
    animatedHmu <= CAMERA_STOP_HMU
      ? 0
      : Math.min(1, (animatedHmu - CAMERA_STOP_HMU) / (MAX_HMU - CAMERA_STOP_HMU));
  const cartLeftPercent = 50 + rollProgress * 52;
  const cartTiltDeg = rollProgress * 18;

  const renderCartWithSparks = () => (
    <div className="relative inline-block">
      {isMoving && (
        <div className="pointer-events-none absolute bottom-3 left-[18%] z-30">
          {SPARK_PARTICLES.map((sp) => (
            <span
              key={sp.id}
              style={
                {
                  "--spark-dx": sp.dx,
                  "--spark-dy": sp.dy,
                  animationDelay: sp.delay,
                  animationDuration: sp.dur,
                } as React.CSSProperties
              }
              className={`tf2-cart-spark absolute rounded-full bg-amber-300 shadow-[0_0_6px_2px_rgba(251,191,36,0.95)] ${sp.size}`}
            />
          ))}
        </div>
      )}

      {!useFallbackCart ? (
        <img
          src="/images/payload-cart.png"
          alt="TF2 Payload Cart"
          onError={() => setUseFallbackCart(true)}
          className="h-36 sm:h-48 w-auto max-w-[260px] sm:max-w-[350px] object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.95)] select-none"
        />
      ) : (
        <svg
          width="232"
          height="148"
          viewBox="0 0 64 42"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_10px_16px_rgba(0,0,0,0.95)]"
        >
          <polygon points="4,10 14,14 14,24 4,28" fill="#3a4c59" />
          <rect
            x="12"
            y="10"
            width="32"
            height="18"
            rx="9"
            fill="#2b353d"
            stroke="#5885a2"
            strokeWidth="2"
          />
          <rect x="22" y="11" width="8" height="16" fill="#5885a2" />
          <path
            d="M44 12C50 12 54 15 54 19C54 23 50 26 44 26V12Z"
            fill="#cf7336"
          />
          <circle cx="51" cy="19" r="2" fill="#ffd700" />
          <rect
            x="6"
            y="28"
            width="48"
            height="5"
            rx="1"
            fill="#7c5333"
            stroke="#3e2716"
            strokeWidth="1.5"
          />
          <circle
            cx="16"
            cy="36"
            r="4.5"
            fill="#1f2326"
            stroke="#8a949e"
            strokeWidth="2"
          />
          <circle
            cx="44"
            cy="36"
            r="4.5"
            fill="#1f2326"
            stroke="#8a949e"
            strokeWidth="2"
          />
        </svg>
      )}
    </div>
  );

  return (
    <>
      <style>{`
        @keyframes tf2SparkFly {
          0% {
            transform: translate(0px, 0px) scale(1);
            opacity: 1;
          }
          70% {
            opacity: 0.9;
          }
          100% {
            transform: translate(var(--spark-dx, -28px), var(--spark-dy, 10px)) scale(0.15);
            opacity: 0;
          }
        }
        .tf2-cart-spark {
          animation-name: tf2SparkFly;
          animation-timing-function: ease-out;
          animation-iteration-count: infinite;
        }

        @keyframes tf2UpwardPlume {
          0% {
            transform: translateY(140px) scaleY(0.15) scaleX(0.5);
            opacity: 0;
          }
          22% {
            transform: translateY(0px) scaleY(1.05) scaleX(1);
            opacity: 1;
          }
          65% {
            transform: translateY(-25px) scaleY(1.12) scaleX(1.06);
            opacity: 0.92;
          }
          100% {
            transform: translateY(-70px) scaleY(1.2) scaleX(1.12);
            opacity: 0;
          }
        }
        .tf2-upward-blast {
          transform-origin: 50% 100%;
          animation: tf2UpwardPlume 1.9s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes tf2StreakShoot {
          0% {
            stroke-dashoffset: 620;
            opacity: 1;
          }
          55% {
            stroke-dashoffset: 0;
            opacity: 1;
          }
          100% {
            stroke-dashoffset: -120;
            opacity: 0;
          }
        }
        .tf2-blast-streak {
          stroke-dasharray: 620;
          animation: tf2StreakShoot 1.35s cubic-bezier(0.12, 0.9, 0.25, 1) forwards;
        }
      `}</style>

      <div className="mb-6 rounded-lg border-2 border-[#3c352e] bg-[#181512] p-4 shadow-inner">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#5885a2] animate-pulse" />
            <span className="text-[#ece5d8]">pl_badwater</span>
            <span className="rounded border border-[#3c352e] bg-[#26221e] px-2.5 py-0.5 font-mono text-[#cf7336]">
              {animatedHmu.toLocaleString()} / {MAX_HMU.toLocaleString()} hmu
            </span>
          </div>

          <div className="flex items-center gap-2">
            {lastHmuPushed > 0 && (
              <span className="rounded bg-emerald-950/90 px-2.5 py-0.5 font-mono text-emerald-400">
                +{lastHmuPushed.toLocaleString()} hmu!
              </span>
            )}
            <span className="font-mono text-sm text-[#ffd700]">
              {totalScore.toLocaleString()} / {maxScore.toLocaleString()} PTS
            </span>
          </div>
        </div>

        <div ref={viewportRef} className="relative h-60 sm:h-72 w-full">
          <div className="absolute inset-0 overflow-hidden rounded-lg border-2 border-[#2e2924] bg-[#1a1512]">
            {!videoError && (
              <video
                ref={videoRef}
                src="/images/badwater-track.mp4"
                muted
                playsInline
                preload="auto"
                onLoadedMetadata={() => {
                  setVideoReady(true);
                  if (videoRef.current) {
                    videoRef.current.currentTime = 0;
                  }
                }}
                onError={() => setVideoError(true)}
                className={`h-full w-full object-cover transition-opacity duration-300 ${
                  videoReady ? "opacity-100" : "opacity-0"
                }`}
              />
            )}

            {(!videoReady || videoError) && (
              <div className="absolute inset-0 bg-gradient-to-b from-[#3b2c20] via-[#261c15] to-[#14100d]" />
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

            <div className="pointer-events-none absolute top-3 inset-x-3 sm:inset-x-4 z-10 flex items-center justify-between gap-1">
              {BADWATER_CHECKPOINTS.map((cp) => {
                const reached = animatedHmu >= cp.hmu;
                return (
                  <div
                    key={cp.label}
                    className={`rounded border px-1.5 sm:px-2 py-0.5 font-mono text-[9px] sm:text-[10px] font-black transition-colors duration-300 ${
                      reached
                        ? "border-[#7eb2d4] bg-[#5885a2]/90 text-white shadow"
                        : "border-black/50 bg-black/55 text-zinc-400 backdrop-blur-xs"
                    }`}
                  >
                    {cp.label}{" "}
                    <span className="hidden md:inline opacity-75">
                      ({cp.hmu.toLocaleString()})
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pointer-events-none absolute bottom-3 left-4 right-4 z-10 h-1.5 overflow-hidden rounded-full bg-black/60">
              <div
                style={{ width: `${(animatedHmu / MAX_HMU) * 100}%` }}
                className="h-full bg-gradient-to-r from-[#5885a2] to-[#cf7336]"
              />
            </div>
          </div>

          {!cartHiddenInTrack && (
            <div
              style={{
                left: `${cartLeftPercent}%`,
                transform: `translateX(-50%) rotate(${cartTiltDeg}deg)`,
              }}
              className="pointer-events-none absolute bottom-7 sm:bottom-8 z-30 will-change-transform"
            >
              {renderCartWithSparks()}
            </div>
          )}
        </div>
      </div>

      {fallingCart && (
        <div
          style={{
            position: "fixed",
            left: `${fallingCart.x}px`,
            top: `${fallingCart.y}px`,
            transform: `translate(-50%, -100%) rotate(${
              18 + fallingCart.progress * 92
            }deg)`,
            zIndex: 9999,
            pointerEvents: "none",
          }}
        >
          {renderCartWithSparks()}
        </div>
      )}

      {/* UPWARD V-CONE EXPLOSION EFFECT ONLY */}
      {explosion && explosion.active && (
        <div
          style={{
            position: "fixed",
            left: `${explosion.x}px`,
            top: `${explosion.y}px`,
            transform: "translate(-50%, -100%)",
            zIndex: 10000,
            pointerEvents: "none",
          }}
          className="h-[520px] w-[360px] sm:h-[660px] sm:w-[520px]"
        >
          <div className="tf2-upward-blast relative h-full w-full">
            <div
              style={{
                clipPath: "polygon(36% 100%, 64% 100%, 100% 6%, 0% 6%)",
              }}
              className="absolute inset-0 bg-gradient-to-t from-yellow-200 via-orange-500/85 to-red-600/0 blur-xl"
            />

            <svg
              viewBox="0 0 520 660"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-full w-full overflow-visible"
            >
              <polygon
                points="210,650 110,410 55,220 115,295 140,150 195,245 245,95 290,235 350,120 390,265 465,185 415,420 315,650"
                fill="url(#tf2FlameOuter)"
              />
              <polygon
                points="225,650 155,450 135,285 190,340 235,190 275,325 325,205 360,345 405,275 370,455 295,650"
                fill="url(#tf2FlameInner)"
              />

              <line
                x1="215"
                y1="650"
                x2="45"
                y2="130"
                stroke="#fde047"
                strokeWidth="6"
                strokeLinecap="round"
                className="tf2-blast-streak"
              />
              <line
                x1="230"
                y1="650"
                x2="130"
                y2="75"
                stroke="#facc15"
                strokeWidth="7"
                strokeLinecap="round"
                className="tf2-blast-streak"
              />
              <line
                x1="252"
                y1="650"
                x2="235"
                y2="45"
                stroke="#fef08a"
                strokeWidth="8"
                strokeLinecap="round"
                className="tf2-blast-streak"
              />
              <line
                x1="272"
                y1="650"
                x2="335"
                y2="60"
                stroke="#facc15"
                strokeWidth="7"
                strokeLinecap="round"
                className="tf2-blast-streak"
              />
              <line
                x1="292"
                y1="650"
                x2="430"
                y2="115"
                stroke="#fde047"
                strokeWidth="6"
                strokeLinecap="round"
                className="tf2-blast-streak"
              />
              <line
                x1="305"
                y1="650"
                x2="485"
                y2="210"
                stroke="#fb923c"
                strokeWidth="5"
                strokeLinecap="round"
                className="tf2-blast-streak"
              />

              <defs>
                <linearGradient id="tf2FlameOuter" x1="260" y1="650" x2="260" y2="95" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="30%" stopColor="#f97316" />
                  <stop offset="75%" stopColor="#dc2626" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#991b1b" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="tf2FlameInner" x1="260" y1="650" x2="260" y2="190" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="35%" stopColor="#fde047" />
                  <stop offset="85%" stopColor="#ea580c" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>

            <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
              <div className="h-16 w-44 rounded-full bg-yellow-100 shadow-[0_0_90px_40px_rgba(255,155,0,0.98)]" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}