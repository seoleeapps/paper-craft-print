import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  net,
  createProject,
  sizeError,
  TEMPLATES,
  TEMPLATE_KINDS,
  heartPoint,
  Line,
  Net,
  Rect,
  Size,
  TemplateKind,
} from "../src/index";

const valentine = [
  "heartCard",
  "explosionBox",
  "lidBox",
  "matchbox",
  "chocolateWrapper",
  "hexagonBox",
] as const;
const original = TEMPLATE_KINDS.slice(0, 12);
const make = (kind: TemplateKind, size: Partial<Size> = {}) =>
  net({ ...createProject("qa", kind), ...size });
const cuts = (g: Net) => g.lines.filter((l) => l.kind === "cut");
const folds = (g: Net) => g.lines.filter((l) => l.kind === "fold");
const length = (l: Line) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
const near = (a: number, b: number, tolerance = 1e-6) =>
  Math.abs(a - b) <= tolerance;

// Ray casting over every cut segment; pieces are disjoint so their loops add up.
function insideCut(g: Net, x: number, y: number) {
  let inside = false;
  for (const l of cuts(g))
    if (
      l.y1 > y !== l.y2 > y &&
      x < ((l.x2 - l.x1) * (y - l.y1)) / (l.y2 - l.y1) + l.x1
    )
      inside = !inside;
  return inside;
}
function assertRectInside(g: Net, r: Rect, label: string) {
  const e = 0.01;
  for (const [x, y] of [
    [r.x + e, r.y + e],
    [r.x + r.width - e, r.y + e],
    [r.x + e, r.y + r.height - e],
    [r.x + r.width - e, r.y + r.height - e],
    [r.x + r.width / 2, r.y + r.height / 2],
  ])
    assert.ok(insideCut(g, x, y), `${label} (${x}, ${y})`);
}
// Groups cut segments that share endpoints into separate pieces.
function pieces(g: Net) {
  const key = (x: number, y: number) => `${x},${y}`;
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    while (parent.get(k) !== k) k = parent.get(k)!;
    return k;
  };
  for (const l of cuts(g))
    for (const k of [key(l.x1, l.y1), key(l.x2, l.y2)])
      if (!parent.has(k)) parent.set(k, k);
  for (const l of cuts(g))
    parent.set(find(key(l.x1, l.y1)), find(key(l.x2, l.y2)));
  const boxes = new Map<string, [number, number, number, number]>();
  for (const l of cuts(g)) {
    const root = find(key(l.x1, l.y1));
    const b = boxes.get(root) ?? [Infinity, Infinity, -Infinity, -Infinity];
    boxes.set(root, [
      Math.min(b[0], l.x1, l.x2),
      Math.min(b[1], l.y1, l.y2),
      Math.max(b[2], l.x1, l.x2),
      Math.max(b[3], l.y1, l.y2),
    ]);
  }
  return [...boxes.values()];
}
function sizesOf(kind: TemplateKind) {
  const spec = TEMPLATES[kind];
  const sizes: Size[] = [spec.defaults, ...spec.presets];
  for (const width of spec.limits.width!)
    for (const height of spec.limits.height ?? [0])
      for (const depth of spec.limits.depth ?? [0])
        sizes.push({ width, height, depth });
  return sizes;
}

test("the catalog appends the six valentine templates after the twelve existing ones", () => {
  assert.deepEqual(TEMPLATE_KINDS.slice(12), [...valentine]);
  assert.equal(TEMPLATE_KINDS.length, 18);
});

test("the twelve v1.1.0 templates unfold exactly as before", () => {
  const frozen = JSON.parse(
    readFileSync(new URL("nets-v1.1.0.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(Object.keys(frozen), original);
  for (const kind of original)
    assert.deepEqual(
      JSON.parse(JSON.stringify(sizesOf(kind).map((s) => make(kind, s)))),
      frozen[kind],
      kind,
    );
});

test("valentine sizes follow the approved defaults, presets and ranges", () => {
  const approved: Record<
    (typeof valentine)[number],
    {
      limits: Partial<Record<keyof Size, [number, number]>>;
      presets: number[][];
    }
  > = {
    heartCard: { limits: { width: [60, 110] }, presets: [[65], [85], [105]] },
    explosionBox: { limits: { width: [40, 50] }, presets: [[40], [48], [50]] },
    lidBox: {
      limits: { width: [40, 55], depth: [40, 55], height: [15, 28] },
      presets: [
        [40, 40, 15],
        [50, 50, 22],
        [55, 55, 28],
      ],
    },
    matchbox: {
      limits: { width: [40, 60], depth: [50, 85], height: [12, 25] },
      presets: [
        [40, 55, 14],
        [50, 70, 18],
        [60, 85, 25],
      ],
    },
    chocolateWrapper: {
      limits: { width: [40, 85], height: [60, 170], depth: [5, 15] },
      presets: [
        [45, 100, 8],
        [60, 140, 8],
        [80, 160, 10],
      ],
    },
    hexagonBox: {
      limits: { width: [18, 28], height: [25, 80] },
      presets: [
        [18, 35],
        [24, 50],
        [28, 70],
      ],
    },
  };
  for (const kind of valentine) {
    const spec = TEMPLATES[kind];
    assert.deepEqual(spec.limits, approved[kind].limits, kind);
    assert.deepEqual(
      spec.presets.map((p) => spec.dims.map((d) => p[d])),
      approved[kind].presets,
      kind,
    );
    assert.deepEqual(spec.defaults, spec.presets[1], kind);
  }
});

test("every valentine size fits both papers with faces and glue inside separate pieces", () => {
  const expectedPieces: Record<string, number> = {
    heartCard: 1,
    explosionBox: 2,
    lidBox: 2,
    matchbox: 2,
    chocolateWrapper: 1,
    hexagonBox: 1,
  };
  for (const kind of valentine)
    for (const size of sizesOf(kind)) {
      const p = { ...createProject("qa", kind), ...size };
      const label = `${kind} ${JSON.stringify(size)}`;
      assert.equal(sizeError(p), null, label);
      const g = net(p);
      assert.equal(g.faceRotation, undefined, label);
      for (const l of g.lines)
        for (const [x, y] of [
          [l.x1, l.y1],
          [l.x2, l.y2],
        ])
          assert.ok(
            x >= -1e-9 &&
              x <= g.width + 1e-9 &&
              y >= -1e-9 &&
              y <= g.height + 1e-9,
            label,
          );
      assertRectInside(g, g.faces.front, `${label} front`);
      assertRectInside(g, g.faces.back, `${label} back`);
      for (const r of g.glue) assertRectInside(g, r, `${label} glue`);
      const boxes = pieces(g);
      assert.equal(boxes.length, expectedPieces[kind], label);
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i], boxes[j]];
          const gap = Math.max(
            b[0] - a[2],
            a[0] - b[2],
            b[1] - a[3],
            a[1] - b[3],
          );
          assert.ok(gap >= 6 - 1e-9, `${label} gap ${gap}`);
        }
    }
});

test("lids, sleeves and wrappers mate with what they cover", () => {
  for (const size of sizesOf("lidBox")) {
    const g = make("lidBox", size);
    // The lid floor is 2 mm larger than the base floor and its walls cover the base.
    assert.ok(
      g.panels.some(
        (r) => near(r.width, size.width) && near(r.height, size.depth),
      ),
    );
    assert.ok(near(g.faces.front.width, size.width + 2));
    assert.ok(near(g.faces.front.height, size.depth + 2));
    assert.ok(near(g.faces.back.width, size.width + 2));
    assert.ok(near(g.faces.back.height, size.height));
  }
  for (const size of sizesOf("explosionBox")) {
    const g = make("explosionBox", size);
    assert.ok(near(g.faces.back.width, size.width));
    assert.ok(near(g.faces.back.height, size.width));
    assert.ok(near(g.faces.front.width, size.width + 2));
    assert.ok(near(g.faces.front.height, size.width + 2));
    // Four walls hinge on the floor and fall open: no glue on the cross.
    assert.equal(
      folds(g).filter((l) => near(length(l), size.width)).length >= 4,
      true,
    );
  }
  for (const size of sizesOf("matchbox")) {
    const g = make("matchbox", size);
    // The sleeve wraps the drawer with 1.5 mm to spare in width and height.
    for (const face of [g.faces.front, g.faces.back]) {
      assert.ok(near(face.width, size.depth));
      assert.ok(near(face.height, size.width + 1.5));
    }
    const sleeveFolds = folds(g)
      .filter((l) => near(l.y1, l.y2) && near(l.x1, 0))
      .map((l) => l.y1)
      .sort((a, b) => a - b);
    const gaps = sleeveFolds.slice(1).map((y, i) => y - sleeveFolds[i]);
    assert.deepEqual(
      gaps.map((v) => Math.round(v * 1000) / 1000),
      [size.height + 1.5, size.width + 1.5, size.height + 1.5],
    );
    assert.ok(
      g.panels.some(
        (r) => near(r.width, size.width) && near(r.height, size.depth),
      ),
    );
  }
  for (const size of sizesOf("chocolateWrapper")) {
    const g = make("chocolateWrapper", size);
    assert.ok(near(g.width, 10 + 2 * size.width + 2 * size.depth));
    assert.ok(near(g.height, size.height));
    for (const face of [g.faces.front, g.faces.back]) {
      assert.ok(near(face.width, size.width));
      assert.ok(near(face.height, size.height));
    }
    assert.equal(folds(g).length, 4);
  }
  for (const size of sizesOf("hexagonBox")) {
    const g = make("hexagonBox", size);
    const s = size.width;
    // Six side panels of the chosen side length, hinged lid and bottom of the same side.
    const vertical = folds(g).filter(
      (l) => near(l.x1, l.x2) && near(Math.abs(l.y2 - l.y1), size.height),
    );
    assert.equal(vertical.length, 6);
    const xs = vertical.map((l) => l.x1).sort((a, b) => a - b);
    xs.slice(1).forEach((x, i) => assert.ok(near(x - xs[i], s)));
    assert.ok(near(g.faces.front.width, s));
    assert.ok(near(g.faces.front.height, Math.sqrt(3) * s));
    assert.ok(near(g.faces.back.width, s));
    assert.ok(near(g.faces.back.height, size.height));
    const hexEdges = cuts(g).filter((l) => near(length(l), s, 1e-6));
    assert.ok(hexEdges.length >= 8, `${hexEdges.length}`);
  }
});

test("the heart outline follows the curve in short pieces around a wide fold", () => {
  for (const size of sizesOf("heartCard")) {
    const g = make("heartCard", size);
    const W = size.width;
    const outline = cuts(g);
    // Two hearts share the outline; each stays within 400 pieces.
    assert.ok(outline.length <= 800, `${outline.length}`);
    for (const l of outline) assert.ok(length(l) <= 2 + 1e-9);
    const [fold] = folds(g);
    assert.equal(folds(g).length, 1);
    assert.ok(near(fold.x1, fold.x2));
    assert.ok(length(fold) >= 0.2 * W, `${length(fold)}`);
    // Sample the true curve densely and check every segment midpoint stays close.
    const curve: [number, number][] = [];
    for (const center of [W / 2, fold.x1 + (fold.x1 - W / 2)])
      for (let i = 0; i <= 4000; i++) {
        const [x, y] = heartPoint((i / 4000) * 2 * Math.PI, W);
        curve.push([center + x, y]);
      }
    for (const l of outline) {
      const mx = (l.x1 + l.x2) / 2,
        my = (l.y1 + l.y2) / 2;
      if (near(mx, fold.x1, 1e-6)) continue;
      const d = Math.min(...curve.map(([x, y]) => Math.hypot(x - mx, y - my)));
      assert.ok(d <= 0.2, `${W}: ${d}`);
    }
    for (const face of [g.faces.front, g.faces.back])
      assert.ok(near(face.width / face.height, 4 / 3, 1e-6));
    assert.ok(g.faces.back.x + g.faces.back.width < fold.x1);
    assert.ok(g.faces.front.x > fold.x1);
  }
});
