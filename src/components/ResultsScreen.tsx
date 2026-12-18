"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { EventChart, EventResults } from "@/lib/events";
import { TEXT_PRIMARY } from "@/components/theme";

// 「成果」滿版畫面（2026-12-18）：首頁活動畫面往下捲的下一屏，也是網站最後一屏（單位 LOGO 列跟著移到這裡）。
// 一個畫面放得下：上方標題＋四個大數字＋聽眾心得／提問輪播，中間活動照片跑馬燈，下方四組問卷長條。
// 動態「明顯但沉穩」：捲到畫面才開始——各區塊依序淡入、數字從 0 跳到實際值、長條依序長出來；
// 照片持續緩慢橫向捲動（滑鼠移上去暫停），心得每幾秒換一則。系統設定「減少動態」時全部直接顯示結果、不動。
// 問卷只放統計與不具名內容（見 lib/events.ts）。
export function ResultsScreen({ results: r, id, footer }: { results: EventResults; id: string; footer?: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const shown = useInView(ref);
  const muted = { color: "var(--foreground-muted)" };
  const border = { borderColor: "var(--border-subtle)" };
  // 依序淡入：第 n 個區塊晚 n×120ms
  const rise = (n: number) => ({
    className: `transition-all duration-700 ease-out motion-reduce:transition-none ${shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100"}`,
    style: { transitionDelay: shown ? `${n * 120}ms` : "0ms" },
  });
  const voices = [
    ...(r.quotes ?? []).map((text) => ({ kind: "聽眾心得", text: `「${text}」` })),
    ...(r.questions ?? []).map((text) => ({ kind: "聽眾提問", text: `「${text}」` })),
  ];

  return (
    <section
      ref={ref}
      id={id}
      className="flex min-h-[100dvh] w-full shrink-0 snap-start flex-col bg-[var(--background)] px-6 pt-20 pb-10 text-[var(--foreground)] sm:px-12 sm:pt-10 sm:pb-6 lg:px-20"
    >
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-6 lg:gap-5">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0">
            <div {...rise(0)}>
              {r.label && (
                <p className="font-mono text-[10px] tracking-[0.25em] uppercase sm:text-xs" style={muted}>
                  {r.label}
                </p>
              )}
              <h2 className="mt-3 font-serif-tc text-2xl font-medium sm:text-3xl">{r.title}</h2>
              {r.text && <p className="mt-2 max-w-3xl text-sm leading-relaxed sm:font-serif-tc sm:text-[15px]">{r.text}</p>}
            </div>
            {!!r.stats?.length && (
              <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border-t pt-4 sm:grid-cols-4" style={border}>
                {r.stats.map((s, i) => (
                  <div key={s.label} className={`group min-w-0 ${rise(1 + i).className}`} style={rise(1 + i).style}>
                    {/* （2026-12-18）大數字用強調色（events.json 的 results.accent），滑鼠移過去微微放大 */}
                    <p
                      className="w-fit origin-bottom-left font-serif-tc leading-none font-bold transition-transform duration-300 ease-out group-hover:scale-110 motion-reduce:transition-none"
                      style={{ color: r.accent || "var(--panel-text)" }}
                    >
                      <CountUp value={s.value} run={shown} className="text-4xl tabular-nums sm:text-5xl" />
                      {s.unit && <span className="ml-1 text-base sm:text-lg">{s.unit}</span>}
                    </p>
                    <p className={`mt-2 font-serif-tc text-sm font-bold ${TEXT_PRIMARY}`}>{s.label}</p>
                    {s.note && (
                      <p className="mt-0.5 text-xs leading-relaxed sm:text-[13px]" style={muted}>
                        {s.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          {voices.length > 0 && (
            <div {...rise(5)}>
              <Voices items={voices} run={shown} />
            </div>
          )}
        </div>

        {!!r.photos?.length && (
          <div {...rise(6)}>
            <PhotoMarquee photos={r.photos} />
          </div>
        )}

        {!!r.charts?.length && (
          <div className={`grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4 ${rise(7).className}`} style={rise(7).style}>
            {r.charts.map((c, i) => (
              <BarList key={c.title} chart={c} total={r.total} run={shown} delay={900 + i * 250} />
            ))}
          </div>
        )}
      </div>
      {footer}
    </section>
  );
}

// 捲到畫面（露出 25%）才觸發一次，之後不再重播
function useInView(ref: React.RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// 數字從 0 跳到實際值（1.4 秒、越接近越慢）；value 不是純數字時直接顯示
function CountUp({ value, run, className }: { value: string; run: boolean; className?: string }) {
  const target = Number(value);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run || !Number.isFinite(target)) return;
    if (prefersReducedMotion()) {
      setN(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min((t - start) / 1400, 1);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, target]);
  return <span className={className}>{Number.isFinite(target) ? n : value}</span>;
}

// 聽眾心得／提問輪播：每 5 秒淡出換下一則；下方小點可直接點選
function Voices({ items, run }: { items: { kind: string; text: string }[]; run: boolean }) {
  const [i, setI] = useState(0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!run || items.length < 2 || prefersReducedMotion()) return;
    const t = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setI((x) => (x + 1) % items.length);
        setVisible(true);
      }, 450);
    }, 5000);
    return () => clearInterval(t);
  }, [run, items.length]);
  const cur = items[i];
  return (
    <div className="flex h-full min-h-[9rem] flex-col justify-between border-l-2 pl-5 lg:pl-6" style={{ borderColor: "var(--border-subtle)" }}>
      <div className={`transition-opacity duration-500 ${visible ? "opacity-100" : "opacity-0"}`} aria-live="polite">
        <p className="font-mono text-[10px] tracking-[0.25em] uppercase sm:text-xs" style={{ color: "var(--foreground-muted)" }}>
          {cur.kind}
        </p>
        <p className={`mt-3 font-serif-tc text-lg leading-relaxed sm:text-xl ${TEXT_PRIMARY}`}>{cur.text}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {items.map((it, k) => (
          <button
            key={k}
            type="button"
            aria-label={`第 ${k + 1} 則`}
            onClick={() => {
              setI(k);
              setVisible(true);
            }}
            className="h-1.5 w-4 rounded-full transition-opacity"
            style={{ background: "var(--foreground)", opacity: k === i ? 0.8 : 0.18 }}
          />
        ))}
      </div>
    </div>
  );
}

// 活動照片跑馬燈：同一組照片接兩次、整條往左移一半再接回來，看起來無限循環；滑鼠移上去暫停。
// （2026-12-18）點照片在原畫面放大（燈箱），右上角叉叉、Esc、點照片外面都能關閉，左右箭頭／鍵盤方向鍵切換。
function PhotoMarquee({ photos }: { photos: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="group relative overflow-hidden" aria-label="講座活動照片">
      <div className={`results-marquee flex w-max gap-3 group-hover:[animation-play-state:paused] ${open !== null ? "[animation-play-state:paused]" : ""}`}>
        {[...photos, ...photos].map((src, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpen(i % photos.length)}
            aria-label={`放大第 ${(i % photos.length) + 1} 張照片`}
            aria-hidden={i >= photos.length || undefined}
            tabIndex={i >= photos.length ? -1 : undefined}
            className="block shrink-0 cursor-zoom-in transition-opacity hover:opacity-85"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={i < photos.length ? `講座活動照片 ${i + 1}` : ""} loading="lazy" className="block h-[clamp(100px,15vh,170px)] w-auto" />
          </button>
        ))}
      </div>
      {open !== null && <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Lightbox({ photos, index, onIndex, onClose }: { photos: string[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const n = photos.length;
  const go = (d: number) => onIndex((index + d + n) % n);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onIndex((index + 1) % n);
      else if (e.key === "ArrowLeft") onIndex((index - 1 + n) % n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, n, onIndex, onClose]);
  const btn = "absolute flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-2xl leading-none text-white transition-colors hover:bg-black/75";
  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 p-4 sm:p-10" role="dialog" aria-modal="true" aria-label="講座活動照片" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photos[index]} alt={`講座活動照片 ${index + 1}`} className="max-h-full max-w-full object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
      <button type="button" aria-label="關閉" onClick={onClose} className={`${btn} top-4 right-4`}>
        ×
      </button>
      {n > 1 && (
        <>
          <button type="button" aria-label="上一張" onClick={(e) => { e.stopPropagation(); go(-1); }} className={`${btn} top-1/2 left-3 -translate-y-1/2 sm:left-6`}>
            ‹
          </button>
          <button type="button" aria-label="下一張" onClick={(e) => { e.stopPropagation(); go(1); }} className={`${btn} top-1/2 right-3 -translate-y-1/2 sm:right-6`}>
            ›
          </button>
        </>
      )}
      <p className="absolute bottom-4 left-1/2 -translate-x-1/2 font-mono text-xs text-white/80">
        {index + 1} / {n}
      </p>
    </div>,
    document.body,
  );
}

// 問卷統計：一個問題一組，標籤＋人數一行、長條在下面（長度＝人數佔問卷總數），捲到畫面才依序長出來
function BarList({ chart: c, total, run, delay }: { chart: EventChart; total?: number; run: boolean; delay: number }) {
  const base = total || Math.max(...c.items.map((it) => it.value), 1);
  return (
    <div className="min-w-0">
      <p className={`font-serif-tc text-sm font-bold ${TEXT_PRIMARY}`}>{c.title}</p>
      {c.note && (
        <p className="mt-0.5 text-xs" style={{ color: "var(--foreground-muted)" }}>
          {c.note}
        </p>
      )}
      <ul className="mt-2 space-y-1">
        {c.items.map((it, k) => {
          const pct = Math.round((it.value / base) * 100);
          return (
            <li key={it.label} title={`${it.label}：${it.value} 人（${pct}%）`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-serif-tc text-xs leading-tight">{it.label}</span>
                <span className="shrink-0 font-mono text-[11px] leading-tight tabular-nums" style={{ color: "var(--foreground-muted)" }}>
                  {it.value} 人・{pct}%
                </span>
              </div>
              <span className="mt-0.5 block h-1">
                <span
                  className="block h-full rounded-r-[4px] bg-[var(--foreground)] opacity-70 transition-[width] duration-1000 ease-out motion-reduce:transition-none"
                  style={{ width: run ? `${Math.max(pct, 2)}%` : "0%", transitionDelay: run ? `${delay + k * 70}ms` : "0ms" }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
