import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize, Minimize, Minus, Pause, Play, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { centralNode, globeScene, type GlobeNode } from "../lib/globe";
import { locationOf, locationText, flag } from "../lib/location";
import type { Agent } from "../types";

interface ServerGlobeProps { agents: Agent[] }

export default function ServerGlobe({ agents }: ServerGlobeProps) {
  const { t, i18n } = useTranslation();
  const nodes = useMemo(() => agents.flatMap(agent => {
    const geo = locationOf(agent);
    if (!geo || !Number.isFinite(geo.latitude) || !Number.isFinite(geo.longitude)) return [];
    return [{ ...geo, id: agent.id, name: agent.name, online: ["active", "online"].includes(agent.status) }];
  }), [agents]);
  const [focus, setFocus] = useState<number>();
  const hub = useMemo(() => nodes.find(node => node.id === focus) ?? centralNode(nodes), [focus, nodes]);
  const draw = useMemo(() => globeScene(nodes, hub), [nodes, hub]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const camera = useRef({ lat: hub?.latitude ?? 26, lng: hub?.longitude ?? 90 });
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [rotating, setRotating] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hover, setHover] = useState<GlobeNode>();
  const drag = useRef<{ x: number; y: number; moved: boolean }>();
  const hits = useRef<ReturnType<typeof draw>>([]);

  function select(node: GlobeNode) {
    setRotating(false);
    setFocus(node.id);
    camera.current = { lat: node.latitude, lng: node.longitude };
    setHover(node);
  }

  useEffect(() => {
    if (!expanded) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [expanded]);

  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    let frame = 0;
    let last = 0;
    let visible = true;
    let previousView = "";
    const animate = (time: number) => {
      frame = requestAnimationFrame(animate);
      if (!visible || time - last < 32) return;
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio, 2);
      if (element.width !== Math.round(w*scale) || element.height !== Math.round(h*scale)) {
        element.width = Math.round(w*scale);
        element.height = Math.round(h*scale);
      }
      if (rotating && !drag.current && !hover) {
        camera.current.lng += Math.min(time - last, 60) * .004;
      }
      last = time;
      const view = [w, h, scale, camera.current.lat, camera.current.lng].join(":");
      if (!rotating && previousView === view) return;
      previousView = view;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      hits.current = draw(ctx, Math.min(w, h) * (w < 460 ? .37 : .414) * zoom, camera.current.lat, camera.current.lng, rotating ? time : 0);
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(element);
    frame = requestAnimationFrame(animate);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [draw, zoom, rotating, hover]);

  function nearest(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    return hits.current.find(point => Math.hypot(point.x - x, point.y - y) < 14)?.node;
  }

  return (
    <section className={expanded ? "planet fixed inset-0 z-50" : "planet relative min-h-[360px] overflow-hidden rounded-2xl lg:row-span-2"}>
      <canvas ref={canvas} className={`absolute inset-0 size-full cursor-grab active:cursor-grabbing ${expanded ? "touch-none" : "touch-pan-y"}`}
        aria-label={t("geo.title")}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, moved: false };
        }}
        onPointerMove={event => {
          const prev = drag.current;
          if (!prev) { setHover(nearest(event)); return; }
          const dx = event.clientX - prev.x;
          const dy = event.clientY - prev.y;
          if (!prev.moved && Math.hypot(dx, dy) < 3) return;
          setHover(undefined);
          camera.current.lng -= dx * .38 / zoom;
          camera.current.lat = Math.max(-89, Math.min(89, camera.current.lat + dy * .38 / zoom));
          drag.current = { x: event.clientX, y: event.clientY, moved: true };
        }}
        onPointerLeave={() => setHover(undefined)}
        onPointerCancel={() => { drag.current = undefined; }}
        onPointerUp={event => {
          const node = nearest(event);
          if (!drag.current?.moved && node) select(node);
          drag.current = undefined;
        }}
      />
      <div className="pointer-events-none absolute left-5 top-4">
        <h2 className="hidden font-semibold sm:block">{t("geo.title")}</h2>
        <p className="mt-1 text-xs text-slate-300">
          {t("geo.nodes", { count: nodes.length })} · {t("geo.countries", { count: new Set(nodes.map(n => n.country)).size })}
        </p>
      </div>
      <div className="absolute right-3 top-3 flex gap-1">
        <button type="button" title={t(rotating ? "geo.stop" : "geo.rotate")} onClick={() => { setRotating(!rotating); setHover(undefined); }}>
          {rotating ? <Pause /> : <Play />}
        </button>
        <button type="button" title={t(expanded ? "geo.collapse" : "geo.expand")} onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize /> : <Maximize />}
        </button>
      </div>
      <div className="absolute bottom-4 right-3 flex gap-1">
        <button type="button" title={t("geo.zoomOut")} disabled={zoom <= .6} onClick={() => setZoom(Math.max(.6, zoom - .2))}><Minus /></button>
        <button type="button" title={t("geo.zoomIn")} disabled={zoom >= 3} onClick={() => setZoom(Math.min(3, zoom + .2))}><Plus /></button>
      </div>
      {!!nodes.length && (
        <select className="absolute bottom-4 left-4 h-9 max-w-[55%] truncate rounded-lg border border-white/15 bg-slate-900/80 px-2 text-xs text-white"
          aria-label={t("geo.focus")} value="" onChange={event => {
            const node = nodes.find(n => n.id === Number(event.target.value));
            if (node) select(node);
          }}>
          <option value="" disabled>{t("geo.focus")}</option>
          {nodes.map(node => <option key={node.id} value={node.id}>{flag(node.country)} {node.name}</option>)}
        </select>
      )}
      {hover && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 max-w-[85%] -translate-x-1/2 rounded-xl border border-white/20 bg-slate-950/90 px-4 py-2 text-center text-sm">
          <div className="truncate font-semibold">{flag(hover.country)} {hover.name}</div>
          <div className="truncate text-xs text-slate-300">{locationText(hover, i18n.language)}</div>
        </div>
      )}
    </section>
  );
}
