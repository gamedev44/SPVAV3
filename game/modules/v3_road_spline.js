/**
 * V3 — road spline authoring API (scaffold; pieces snap end-to-end, obstacles at parameter t).
 */
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function v3(x, y, z) {
    return { x: x || 0, y: y || 0, z: z || 0 };
  }

  function dist(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function lerpV(a, b, t) {
    return v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  }

  /**
   * @typedef {{ id:string, a:Vector3, b:Vector3, width:number, kind:string }} Segment
   */

  function createGraph() {
    const nodes = new Map();
    const segments = [];
    let nextId = 1;

    function addNode(pos, id) {
      const nid = id || `n${nextId++}`;
      nodes.set(nid, { id: nid, pos: v3(pos.x, pos.y, pos.z), tangent: null });
      return nid;
    }

    function connect(nodeA, nodeB, opts) {
      opts = opts || {};
      const a = nodes.get(nodeA);
      const b = nodes.get(nodeB);
      if (!a || !b) return null;
      const seg = {
        id: `s${nextId++}`,
        a: nodeA,
        b: nodeB,
        width: opts.width || 16,
        kind: opts.kind || 'tarmac',
        obstacles: [],
      };
      segments.push(seg);
      const dir = v3(b.pos.x - a.pos.x, b.pos.y - a.pos.y, b.pos.z - a.pos.z);
      const len = dist(a.pos, b.pos) || 1;
      a.tangent = v3(dir.x / len, dir.y / len, dir.z / len);
      b.tangent = a.tangent;
      return seg.id;
    }

    /** Snap world point to nearest open node endpoint within radius. */
    function snapPoint(p, radius) {
      radius = radius || 8;
      let best = null;
      let bd = radius * radius;
      nodes.forEach((n) => {
        const d = dist(n.pos, p);
        if (d * d < bd) {
          bd = d * d;
          best = n;
        }
      });
      return best;
    }

    /** Append segment from node along heading (professional chain snap). */
    function extendFrom(nodeId, headingRad, length, opts) {
      const n = nodes.get(nodeId);
      if (!n) return null;
      const end = v3(
        n.pos.x + Math.sin(headingRad) * length,
        n.pos.y,
        n.pos.z - Math.cos(headingRad) * length
      );
      const endId = addNode(end);
      return connect(nodeId, endId, opts);
    }

    function samplePolyline(step) {
      step = step || 2;
      const pts = [];
      for (const s of segments) {
        const a = nodes.get(s.a).pos;
        const b = nodes.get(s.b).pos;
        const len = dist(a, b);
        const n = Math.max(1, Math.ceil(len / step));
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          pts.push({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            z: a.z + (b.z - a.z) * t,
            width: s.width,
            kind: s.kind,
            segId: s.id,
            t,
          });
        }
      }
      return pts;
    }

    function placeObstacle(segId, t, type, params) {
      const seg = segments.find((s) => s.id === segId);
      if (!seg) return false;
      seg.obstacles = seg.obstacles || [];
      seg.obstacles.push({ t: clamp(t, 0, 1), type, params: params || {} });
      return true;
    }

    /** Seed graph from V18 arena landmarks (stub — matches cockpit loop/ramp centers). */
    function loadV18ArenaPreset() {
      nodes.clear();
      segments.length = 0;
      nextId = 1;
      const n0 = addNode(v3(0, 0, 20));
      const n1 = addNode(v3(0, 0, -140));
      connect(n0, n1, { width: 18, kind: 'tarmac' });
      const nLoop1 = addNode(v3(0, 0, -140));
      connect(n1, nLoop1, { width: 20, kind: 'tarmac' });
      placeObstacle(segments[1].id, 0.5, 'loop', { radius: 34, steps: 24 });
      const nRamp = addNode(v3(24, 0, -260));
      connect(nLoop1, nRamp, { width: 16, kind: 'tarmac' });
      placeObstacle(segments[2].id, 0.4, 'ramp', { rise: 48, width: 22 });
      return { nodes: [...nodes.values()], segments: segments.slice() };
    }

    return {
      addNode,
      connect,
      snapPoint,
      extendFrom,
      samplePolyline,
      placeObstacle,
      loadV18ArenaPreset,
      get segments() { return segments.slice(); },
      get nodes() { return [...nodes.values()]; },
    };
  }

  global.SPVV3RoadSpline = { createGraph, v3 };
})(typeof window !== 'undefined' ? window : globalThis);