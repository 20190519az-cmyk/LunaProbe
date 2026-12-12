import { landBands } from "./earth";
import type { AgentLocation } from "../types/agents";

const rad = Math.PI / 180;
type Vector = [number, number, number];

export interface GlobeNode extends AgentLocation {
  id: number;
  name: string;
  online: boolean;
}

function vector(lat: number, lng: number): Vector {
  const cos = Math.cos(lat * rad);
  return [cos * Math.sin(lng * rad), Math.sin(lat * rad), cos * Math.cos(lng * rad)];
}

const land: Vector[] = [];
for (const [lat, count, ...runs] of landBands) {
  for (let i = 0; i < runs.length; i += 2) {
    for (let x = runs[i]; x < runs[i + 1]; x++) {
      land.push(vector(lat, x / count * 360 - 180));
    }
  }
}

// 球面大圆路径。局部坐标系也适用于日期变更线两侧和对跖点。
function route(from: GlobeNode, to: GlobeNode) {
  const a = vector(from.latitude, from.longitude);
  const b = vector(to.latitude, to.longitude);
  const dot = Math.min(1, Math.max(-1, a[0]*b[0] + a[1]*b[1] + a[2]*b[2]));
  const angle = Math.acos(dot);
  if (angle < 0.001) return [];
  const tangent = b.map((value, i) => value - dot * a[i]);
  const length = Math.hypot(...tangent);
  const direction = length > 1e-6 ? tangent.map(value => value / length)
    : vector(0, from.longitude + 90);
  return Array.from({ length: 81 }, (_, i) => {
    const t = i / 80;
    const height = 1 + Math.sin(Math.PI * t) * Math.min(0.29, angle * 0.23);
    return a.map((v, k) => height * (v * Math.cos(angle*t) + direction[k] * Math.sin(angle*t))) as Vector;
  });
}

const grid: Vector[][] = [];
for (let lat = -75; lat <= 75; lat += 15) {
  grid.push(Array.from({ length: 121 }, (_, i) => vector(lat, i * 3)));
}
for (let lng = 0; lng < 360; lng += 15) {
  grid.push(Array.from({ length: 61 }, (_, i) => vector(i * 3 - 90, lng)));
}

// 以球面平均方向选取中心，跨越国际日期变更线的节点也能正确聚合。
export function centralNode(nodes: GlobeNode[]) {
  const center = [0, 0, 0];
  const points = nodes.map(node => vector(node.latitude, node.longitude));
  for (const point of points) point.forEach((value, i) => { center[i] += value; });
  let best = -Infinity;
  let hub: GlobeNode | undefined;
  const anyOnline = nodes.some(node => node.online);
  nodes.forEach((node, i) => {
    if (anyOnline && !node.online) return;
    const score = points[i].reduce((sum, value, k) => sum + value * center[k], 0);
    if (score > best) { hub = node; best = score; }
  });
  return hub;
}

export function globeScene(nodes: GlobeNode[], hub?: GlobeNode) {
  const markers = nodes.map(node => ({ node, point: vector(node.latitude, node.longitude) }));
  const countries = new Map<string, GlobeNode>();
  for (const node of nodes) {
    if (!countries.has(node.country) || node.online) countries.set(node.country, node);
  }
  const paths = hub ? Array.from(countries.values())
    .filter(node => node.country !== hub.country)
    .map(node => route(hub, node)).filter(path => path.length > 0) : [];

  return (ctx: CanvasRenderingContext2D, radius: number, lat: number, lng: number, time: number) => {
    const s = Math.sin(lng * rad);
    const c = Math.cos(lng * rad);
    const u = Math.sin(lat * rad);
    const v = Math.cos(lat * rad);
    const project = ([x, y, z]: Vector): Vector => {
      const depth = x*s + z*c;
      return [(x*c - z*s) * radius, (depth*u - y*v) * radius, y*u + depth*v];
    };

    const ocean = ctx.createRadialGradient(-radius*.35, -radius*.55, 0, 0, 0, radius);
    ocean.addColorStop(0, "#124970");
    ocean.addColorStop(.6, "#09294c");
    ocean.addColorStop(.94, "#061c39");
    ocean.addColorStop(1, "#14648a");
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = ocean;
    ctx.shadowColor = "#34c9ff70";
    ctx.shadowBlur = 32;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#69e2ffb3";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = "#72cef529";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (const line of grid) {
      let start = true;
      for (const point of line) {
        const [x, y, z] = project(point);
        if (z <= 0) { start = true; continue; }
        if (start) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        start = false;
      }
    }
    ctx.stroke();
    const tint = ctx.createLinearGradient(0, -radius, radius * .6, radius);
    tint.addColorStop(0, "#64eff3");
    tint.addColorStop(.5, "#35a2da");
    tint.addColorStop(1, "#4367b1");
    ctx.fillStyle = tint;
    ctx.beginPath();
    for (const point of land) {
      const [x, y, depth] = project(point);
      if (depth <= 0) continue;
      const r = Math.max(.72, radius * .0079) * (.38 + .62 * Math.sqrt(depth));
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.lineWidth = 1.35;
    ctx.strokeStyle = "#69ffe6c2";
    ctx.shadowColor = "#33f9ec";
    ctx.shadowBlur = 6;
    for (const [index, path] of paths.entries()) {
      const progress = (time / 3200 + index * .39) % 1;
      const head = Math.floor(progress * (path.length - 1));
      let start = true;
      ctx.beginPath();
      for (const [i, point] of path.entries()) {
        const [x, y, z] = project(point);
        if (z < 0 && x*x + y*y < radius*radius) { start = true; continue; }
        if (start) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        if (i === head) {
          ctx.moveTo(x + 1.7, y);
          ctx.arc(x, y, 1.7, 0, Math.PI * 2);
          ctx.moveTo(x, y);
        }
        start = false;
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    const visible = [];
    for (const { node, point } of markers) {
      const [x, y, z] = project(point);
      if (z < 0) continue;
      visible.push({ node, x, y });
      const pulse = (time / 1900 + node.id * .27) % 1;
      const color = node.online ? "#67ffe4" : "#ff7386";
      ctx.beginPath();
      ctx.arc(x, y, 5 + pulse * 11, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 1 - pulse;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, node === hub ? 5 : 3.7, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
    return visible;
  };
}
