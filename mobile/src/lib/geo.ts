export type LatLon = { lat: number; lon: number };

const RAD = Math.PI / 180;

/** Metres. A flat approximation, accurate to well under 1% across a city. */
export function distance(a: LatLon, b: LatLon) {
  const x = (b.lon - a.lon) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD);
  const y = (b.lat - a.lat) * RAD;
  return Math.sqrt(x * x + y * y) * 6371000;
}

/** Streets are longer than straight lines; 1.3 is the usual detour factor. */
export const walkSeconds = (metres: number) => Math.round((metres * 1.3) / 1.2);

export function decodePolyline(text: string): LatLon[] {
  const out: LatLon[] = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  const next = () => {
    let shift = 0;
    let v = 0;
    let b: number;
    do {
      b = text.charCodeAt(i++) - 63;
      v |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    return v & 1 ? ~(v >> 1) : v >> 1;
  };
  while (i < text.length) {
    lat += next();
    lon += next();
    out.push({ lat: lat / 1e5, lon: lon / 1e5 });
  }
  return out;
}

export type Path = { points: LatLon[]; along: number[] };

export function buildPath(points: LatLon[], step = 25): Path {
  const dense: LatLon[] = points.length ? [points[0]] : [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const n = Math.max(1, Math.ceil(distance(a, b) / step));
    for (let k = 1; k <= n; k++) {
      dense.push({ lat: a.lat + ((b.lat - a.lat) * k) / n, lon: a.lon + ((b.lon - a.lon) * k) / n });
    }
  }
  const along = [0];
  for (let i = 1; i < dense.length; i++) along.push(along[i - 1] + distance(dense[i - 1], dense[i]));
  return { points: dense, along };
}

/**
 * Index of each stop along the path. Stops must stay in order, which matters on loop lines where the
 * bus passes the same corner twice, so this minimises total distance rather than snapping greedily.
 */
export function snapStops(path: Path, stops: LatLon[]): number[] {
  const n = path.points.length;
  const back: Int32Array[] = [];
  let cost = new Float64Array(n);
  for (const stop of stops) {
    const from = new Int32Array(n);
    const next = new Float64Array(n);
    let best = 0;
    for (let j = 0; j < n; j++) {
      if (cost[j] < cost[best]) best = j;
      from[j] = best;
      const d = distance(stop, path.points[j]);
      next[j] = cost[best] + d * d;
    }
    back.push(from);
    cost = next;
  }
  let j = 0;
  for (let k = 1; k < n; k++) if (cost[k] < cost[j]) j = k;
  const out = new Array<number>(stops.length);
  for (let s = stops.length - 1; s >= 0; s--) {
    out[s] = j;
    j = back[s][j];
  }
  return out;
}

export function pointBetween(path: Path, fromIndex: number, toIndex: number, fraction: number): LatLon {
  const target = path.along[fromIndex] + (path.along[toIndex] - path.along[fromIndex]) * fraction;
  let lo = fromIndex;
  let hi = toIndex;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path.along[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = path.along[hi] - path.along[lo];
  const f = span > 0 ? (target - path.along[lo]) / span : 0;
  const a = path.points[lo];
  const b = path.points[hi];
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
}

export type Bounds = [west: number, south: number, east: number, north: number];

export function boundsOf(points: LatLon[]): Bounds {
  const b: Bounds = [180, 90, -180, -90];
  for (const p of points) {
    b[0] = Math.min(b[0], p.lon);
    b[1] = Math.min(b[1], p.lat);
    b[2] = Math.max(b[2], p.lon);
    b[3] = Math.max(b[3], p.lat);
  }
  return b;
}
