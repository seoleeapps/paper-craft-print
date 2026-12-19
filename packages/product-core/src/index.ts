export type Pattern =
  "plain" | "dots" | "stripes" | "grid" | "waves" | "stars" | "diamonds";
export const FREE: Pattern[] = ["plain", "dots", "stripes", "grid"];
export const PATTERNS: Pattern[] = [...FREE, "waves", "stars", "diamonds"];
export type Face = {
  text: string;
  photo?: {
    uri: string;
    width: number;
    height: number;
    zoom: number;
    x: number;
    y: number;
  };
};
export type TemplateKind =
  | "envelope"
  | "tuckBox"
  | "card"
  | "giftTag"
  | "bookmark"
  | "paperBag"
  | "giftTray"
  | "triangleGiftBox"
  | "cornerBookmark"
  | "photoStrip"
  | "placeCard"
  | "pennant"
  | "heartCard"
  | "explosionBox"
  | "lidBox"
  | "matchbox"
  | "chocolateWrapper"
  | "hexagonBox";
export const TEMPLATE_KINDS: TemplateKind[] = [
  "envelope",
  "tuckBox",
  "card",
  "giftTag",
  "bookmark",
  "paperBag",
  "giftTray",
  "triangleGiftBox",
  "cornerBookmark",
  "photoStrip",
  "placeCard",
  "pennant",
  "heartCard",
  "explosionBox",
  "lidBox",
  "matchbox",
  "chocolateWrapper",
  "hexagonBox",
];
export type Dimension = "width" | "height" | "depth";
export type Size = Record<Dimension, number>;
export type CraftProject = Size & {
  id: string;
  kind: TemplateKind;
  name: string;
  pattern: Pattern;
  front: Face;
  back: Face;
  updatedAt: number;
};
export type Rect = { x: number; y: number; width: number; height: number };
export type Line = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: "cut" | "fold";
};
export type Net = {
  width: number;
  height: number;
  // Faces carry the user's photo and note; panels only show the pattern.
  faces: Record<"front" | "back", Rect>;
  // Rotation around the center of the printed face; the editor stays upright.
  faceRotation?: Partial<Record<"front" | "back", 180>>;
  panels: Rect[];
  glue: Rect[];
  lines: Line[];
};
export type PageLayout = {
  width: number;
  height: number;
  rotated: boolean;
  copies: number;
  placements: { x: number; y: number }[];
  net: Net;
};
export interface ProjectRepository {
  list(): Promise<CraftProject[]>;
  save(p: CraftProject): Promise<void>;
  remove(id: string): Promise<void>;
  grant(id: string, pattern: Pattern, eventId: string): Promise<void>;
  rights(id: string): Promise<Pattern[]>;
}
export interface ExportPort {
  create(
    project: CraftProject,
    paper: "A4" | "Letter",
    repeat: boolean,
  ): Promise<string>;
}
export interface RewardPort {
  unlock(projectId: string, pattern: Pattern): Promise<void>;
}
type Segment = [number, number, number, number];
function lines(cuts: Segment[], folds: Segment[]): Line[] {
  const of =
    (kind: Line["kind"]) =>
    ([x1, y1, x2, y2]: Segment) => ({
      x1,
      y1,
      x2,
      y2,
      kind,
    });
  return [...cuts.map(of("cut")), ...folds.map(of("fold"))];
}
const ENVELOPE_TAB = 10;
function envelopeNet({ width, height }: Size): Net {
  const tab = ENVELOPE_TAB,
    w = width * 2 + tab,
    h = height + tab * 2;
  return {
    width: w,
    height: h,
    faces: {
      front: { x: 0, y: tab, width, height },
      back: { x: width, y: tab, width, height },
    },
    panels: [],
    glue: [
      { x: width * 2, y: tab, width: tab, height },
      { x: width, y: tab + height, width, height: tab },
    ],
    lines: lines(
      [
        [0, tab, width, tab],
        [width, tab, width, 0],
        [width, 0, width * 2, 0],
        [width * 2, 0, width * 2, tab],
        [width * 2, tab, w, tab],
        [w, tab, w, tab + height],
        [w, tab + height, width * 2, tab + height],
        [width * 2, tab + height, width * 2, h],
        [width * 2, h, width, h],
        [width, h, width, tab + height],
        [width, tab + height, 0, tab + height],
        [0, tab + height, 0, tab],
      ],
      [
        [width, tab, width, tab + height],
        [width, tab, width * 2, tab],
        [width, tab + height, width * 2, tab + height],
        [width * 2, tab, width * 2, tab + height],
      ],
    ),
  };
}
const BOX_GLUE = 10;
// Straight tuck end box: glue | front | side | back | side, with the lid and
// the bottom both hinged on the back panel and dust flaps on the sides.
function tuckBoxNet({ width: W, height: H, depth: D }: Size): Net {
  const G = BOX_GLUE,
    tuck = Math.min(15, Math.round(D * 0.6)),
    dust = Math.min(20, Math.round(W * 0.4)),
    dustInset = Math.min(D / 3, dust * 0.6),
    tuckInset = Math.min(tuck, W / 4);
  const a = G,
    b = a + W,
    c = b + D,
    d = c + W,
    e = d + D;
  const top = tuck + D,
    bottom = top + H,
    h = bottom + D + tuck;
  // Mirror a segment drawn above the body to the matching one below it.
  const below = ([x1, y1, x2, y2]: Segment): Segment => [
    x1,
    top + bottom - y1,
    x2,
    top + bottom - y2,
  ];
  const dustFlap = (x0: number, x1: number): Segment[] => [
    [x0, top, x0 + dustInset, top - dust],
    [x0 + dustInset, top - dust, x1 - dustInset, top - dust],
    [x1 - dustInset, top - dust, x1, top],
  ];
  const closureCuts: Segment[] = [
    [a, top, b, top],
    ...dustFlap(b, c),
    [c, top, c, tuck],
    [c, tuck, c + tuckInset, 0],
    [c + tuckInset, 0, d - tuckInset, 0],
    [d - tuckInset, 0, d, tuck],
    [d, tuck, d, top],
    ...dustFlap(d, e),
  ];
  const closureFolds: Segment[] = [
    [b, top, c, top],
    [c, top, d, top],
    [c, tuck, d, tuck],
    [d, top, e, top],
  ];
  return {
    width: e,
    height: h,
    faces: {
      front: { x: a, y: top, width: W, height: H },
      back: { x: c, y: top, width: W, height: H },
    },
    panels: [
      { x: b, y: top, width: D, height: H },
      { x: d, y: top, width: D, height: H },
      { x: c, y: tuck, width: W, height: D },
      { x: c, y: bottom, width: W, height: D },
    ],
    glue: [{ x: 0, y: top + 2, width: G, height: H - 4 }],
    lines: lines(
      [
        [a, top, 0, top + 2],
        [0, top + 2, 0, bottom - 2],
        [0, bottom - 2, a, bottom],
        [e, top, e, bottom],
        ...closureCuts,
        ...closureCuts.map(below),
      ],
      [
        [a, top, a, bottom],
        [b, top, b, bottom],
        [c, top, c, bottom],
        [d, top, d, bottom],
        ...closureFolds,
        ...closureFolds.map(below),
      ],
    ),
  };
}
// Half-fold card printed on one side: back cover | front cover, folded in the
// middle so the blank inside is left for a handwritten message.
function cardNet({ width: W, height: H }: Size): Net {
  return {
    width: W * 2,
    height: H,
    faces: {
      back: { x: 0, y: 0, width: W, height: H },
      front: { x: W, y: 0, width: W, height: H },
    },
    panels: [],
    glue: [],
    lines: lines(
      [
        [0, 0, W * 2, 0],
        [W * 2, 0, W * 2, H],
        [W * 2, H, 0, H],
        [0, H, 0, 0],
      ],
      [[W, 0, W, H]],
    ),
  };
}
// Four body panels with a side seam, inward top rim and overlapping bottom flaps.
function paperBagNet({ width: W, height: H, depth: D }: Size): Net {
  const a = 10,
    b = a + W,
    c = b + D,
    d = c + W,
    e = d + D;
  const rim = 10,
    bottom = rim + H,
    h = bottom + D,
    sideBottom = bottom + D / 2;
  const outline: [number, number][] = [
    [0, 0],
    [e, 0],
    [e, sideBottom],
    [d + 0.5, sideBottom],
    [d + 0.5, bottom],
    [d - 0.5, bottom],
    [d - 0.5, h],
    [c + 0.5, h],
    [c + 0.5, bottom],
    [c - 0.5, bottom],
    [c - 0.5, sideBottom],
    [b + 0.5, sideBottom],
    [b + 0.5, bottom],
    [b - 0.5, bottom],
    [b - 0.5, h],
    [a, h],
    [a, bottom],
    [0, bottom],
    [0, 0],
  ];
  return {
    width: e,
    height: h,
    faces: {
      front: { x: a, y: rim, width: W, height: H },
      back: { x: c, y: rim, width: W, height: H },
    },
    panels: [
      { x: b, y: rim, width: D, height: H },
      { x: d, y: rim, width: D, height: H },
      { x: a, y: 0, width: e - a, height: rim },
      { x: a, y: bottom, width: W, height: D },
      { x: b, y: bottom, width: D, height: D / 2 },
      { x: c, y: bottom, width: W, height: D },
      { x: d, y: bottom, width: D, height: D / 2 },
    ],
    glue: [
      { x: 0, y: 0, width: a, height: bottom },
      { x: a + 2, y: bottom + D / 2, width: W - 4, height: D / 2 - 2 },
      { x: a + 2, y: 1, width: e - a - 4, height: rim - 2 },
    ],
    lines: lines(
      outline.slice(1).map((pt, i) => [...outline[i], ...pt] as Segment),
      [
        ...[a, b, c, d].map((x) => [x, 0, x, bottom] as Segment),
        [a, rim, e, rim],
        [a, bottom, b - 0.5, bottom],
        [b + 0.5, bottom, c - 0.5, bottom],
        [c + 0.5, bottom, d - 0.5, bottom],
        [d + 0.5, bottom, e, bottom],
        [b + D / 2, rim, b + D / 2, bottom],
        [d + D / 2, rim, d + D / 2, bottom],
      ],
    ),
  };
}
function closedOutline(
  points: [number, number][],
  folds: Segment[] = [],
): Line[] {
  return lines(
    points.map(([x, y], index) => {
      const [nextX, nextY] = points[(index + 1) % points.length];
      return [x, y, nextX, nextY];
    }),
    folds,
  );
}
type TrayPiece = {
  width: number;
  height: number;
  floor: Rect;
  walls: Record<"top" | "bottom" | "left" | "right", Rect>;
  glue: Rect[];
  lines: Line[];
};
// Open tray drawn from (x, y): floor, four walls and corner tabs on the top and
// bottom walls that glue inside the side walls.
function trayPiece(
  x: number,
  y: number,
  width: number,
  depth: number,
  wall: number,
): TrayPiece {
  const left = x + wall;
  const right = left + width;
  const top = y + wall;
  const bottom = top + depth;
  const farRight = right + wall;
  const farBottom = bottom + wall;
  const tab = Math.min(12, wall * 0.6);
  return {
    width: farRight - x,
    height: farBottom - y,
    floor: { x: left, y: top, width, height: depth },
    walls: {
      top: { x: left, y, width, height: wall },
      bottom: { x: left, y: bottom, width, height: wall },
      left: { x, y: top, width: wall, height: depth },
      right: { x: right, y: top, width: wall, height: depth },
    },
    glue: [left - tab + 1, right + 1].flatMap((gx) =>
      [y + 3, bottom + 3].map((gy) => ({
        x: gx,
        y: gy,
        width: tab - 2,
        height: wall - 6,
      })),
    ),
    lines: closedOutline(
      [
        [left, y],
        [right, y],
        [right + tab, y + 2],
        [right + tab, top - 2],
        [right, top],
        [farRight, top],
        [farRight, bottom],
        [right, bottom],
        [right + tab, bottom + 2],
        [right + tab, farBottom - 2],
        [right, farBottom],
        [left, farBottom],
        [left - tab, farBottom - 2],
        [left - tab, bottom + 2],
        [left, bottom],
        [x, bottom],
        [x, top],
        [left, top],
        [left - tab, top - 2],
        [left - tab, y + 2],
      ],
      [
        [left, top, right, top],
        [right, top, right, bottom],
        [right, bottom, left, bottom],
        [left, bottom, left, top],
        [left, y, left, top],
        [right, y, right, top],
        [left, bottom, left, farBottom],
        [right, bottom, right, farBottom],
      ],
    ),
  };
}
function giftTrayNet({ width, depth, height: wall }: Size): Net {
  const tray = trayPiece(0, 0, width, depth, wall);
  return {
    width: tray.width,
    height: tray.height,
    faces: { front: tray.walls.bottom, back: tray.walls.top },
    faceRotation: { front: 180 },
    panels: [tray.floor, tray.walls.left, tray.walls.right],
    glue: tray.glue,
    lines: tray.lines,
  };
}
function triangleGiftBoxNet({ width: side, height: length }: Size): Net {
  const seam = 10;
  const middle = seam + side;
  const right = middle + side;
  const farRight = right + side;
  const tip = middle + side / 2;
  const top = (Math.sqrt(3) * side) / 2;
  const bottom = top + length;
  const farBottom = bottom + top;
  const tab = Math.min(9, side / 7);
  // The 30-degree bevel leaves space for the adjacent flap at each 60-degree corner.
  const bevel = Math.sqrt(3) * tab;
  const endEdge = (y: number, direction: -1 | 1): [number, number][] => [
    [seam, y],
    [seam + bevel, y + direction * tab],
    [middle - bevel, y + direction * tab],
    [middle, y],
    [tip, y + direction * top],
    [right, y],
    [right + bevel, y + direction * tab],
    [farRight - bevel, y + direction * tab],
    [farRight, y],
  ];
  return {
    width: farRight,
    height: farBottom,
    faces: {
      front: { x: seam, y: top, width: side, height: length },
      back: { x: right, y: top, width: side, height: length },
    },
    panels: [{ x: middle, y: top, width: side, height: length }],
    glue: [
      { x: 0, y: top, width: seam, height: length },
      ...[seam + bevel, right + bevel].flatMap((x) =>
        [top - tab + 0.5, bottom + 0.5].map((y) => ({
          x,
          y,
          width: side - 2 * bevel,
          height: tab - 1,
        })),
      ),
    ],
    lines: closedOutline(
      [
        [0, top],
        ...endEdge(top, -1),
        ...endEdge(bottom, 1).reverse(),
        [0, bottom],
      ],
      [
        [seam, top, seam, bottom],
        [middle, top, middle, bottom],
        [right, top, right, bottom],
        [seam, top, middle, top],
        [middle, top, right, top],
        [right, top, farRight, top],
        [seam, bottom, middle, bottom],
        [middle, bottom, right, bottom],
        [right, bottom, farRight, bottom],
      ],
    ),
  };
}
function cornerBookmarkNet({ width: side }: Size): Net {
  const tab = 8;
  const artwork = { y: side * 0.51, width: side * 0.45, height: side * 0.44 };
  return {
    width: side * 2,
    height: side + tab,
    faces: {
      front: { x: side * 1.03, ...artwork },
      back: { x: side * 0.52, ...artwork },
    },
    panels: [],
    glue: [
      {
        x: side + tab + 1,
        y: side + 1,
        width: side - 2 * (tab + 1),
        height: tab - 2,
      },
    ],
    lines: closedOutline(
      [
        [side, 0],
        [2 * side, side],
        [2 * side - tab, side + tab],
        [side + tab, side + tab],
        [side, side],
        [0, side],
      ],
      [
        [side, 0, side, side],
        [side, side, 2 * side, side],
      ],
    ),
  };
}
function photoStripNet({ width, height }: Size): Net {
  const gutter = 4;
  const totalHeight = 2 * height + gutter;
  return {
    width,
    height: totalHeight,
    faces: {
      front: { x: 0, y: 0, width, height },
      back: { x: 0, y: height + gutter, width, height },
    },
    panels: [],
    glue: [],
    lines: closedOutline([
      [0, 0],
      [width, 0],
      [width, totalHeight],
      [0, totalHeight],
    ]),
  };
}
function placeCardNet({ width, height }: Size): Net {
  const totalHeight = 2 * height;
  return {
    width,
    height: totalHeight,
    faces: {
      front: { x: 0, y: height, width, height },
      back: { x: 0, y: 0, width, height },
    },
    faceRotation: { back: 180 },
    panels: [],
    glue: [],
    lines: closedOutline(
      [
        [0, 0],
        [width, 0],
        [width, totalHeight],
        [0, totalHeight],
      ],
      [[0, height, width, height]],
    ),
  };
}
function pennantNet({ width, height }: Size): Net {
  const artwork = {
    x: width * 0.25,
    width: width * 0.5,
    height: height * 0.36,
  };
  return {
    width,
    height: 2 * height,
    faces: {
      front: { ...artwork, y: height * 1.1 },
      back: { ...artwork, y: height * 0.54 },
    },
    faceRotation: { back: 180 },
    panels: [],
    glue: [],
    lines: closedOutline(
      [
        [width / 2, 0],
        [width, height],
        [width / 2, 2 * height],
        [0, height],
      ],
      [[0, height, width, height]],
    ),
  };
}
// Separate pieces printed on one sheet keep this much paper between them.
const PIECE_GAP = 6;
// Classic parametric heart, 32 units wide: x = 16 sin^3 t. t = 0 is the
// notch between the lobes and t = PI the bottom tip.
const heartX = (t: number) => 16 * Math.sin(t) ** 3;
const heartY = (t: number) =>
  -(
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t)
  );
// The top of the lobes: minimize heartY on the right lobe by golden section.
const HEART_TOP = (() => {
  let [a, b] = [0.3, 1.4];
  const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 200; i++) {
    const c = b - g * (b - a),
      d = a + g * (b - a);
    if (heartY(c) < heartY(d)) b = d;
    else a = c;
  }
  return heartY((a + b) / 2);
})();
// Point on a heart of the given width in mm: x from its vertical axis, y down
// from the top of the lobes.
export function heartPoint(t: number, width: number): [number, number] {
  const k = width / 32;
  return [heartX(t) * k, (heartY(t) - HEART_TOP) * k];
}
// Units cut off each touching lobe so two hearts share a straight fold.
const HEART_CLIP = 1.2;
const HEART_SAMPLES = 2400;
// Keeps the fewest dense points so every piece is at most maxLength long and
// no skipped point is farther than tolerance from it.
function simplify(
  points: [number, number][],
  maxLength: number,
  tolerance: number,
): [number, number][] {
  const fits = (i: number, j: number) => {
    const [x1, y1] = points[i],
      [x2, y2] = points[j],
      length = Math.hypot(x2 - x1, y2 - y1);
    if (length > maxLength) return false;
    for (let m = i + 1; m < j; m++) {
      const [x, y] = points[m];
      const distance =
        length === 0
          ? Math.hypot(x - x1, y - y1)
          : Math.abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / length;
      if (distance > tolerance) return false;
    }
    return true;
  };
  const out = [points[0]];
  for (let i = 0; i < points.length - 1;) {
    let j = i + 1;
    while (j + 1 < points.length && fits(i, j + 1)) j++;
    out.push(points[j]);
    i = j;
  }
  return out;
}
const heartCache = new Map<number, Net>();
// Two hearts joined by a straight fold through their touching lobes: back on
// the left, front on the right, the inside left blank for handwriting.
function heartCardNet({ width: W }: Size): Net {
  const cached = heartCache.get(W);
  if (cached) return cached;
  const k = W / 32,
    clip = HEART_CLIP * k,
    foldX = W - clip,
    rightCenter = foldX + W / 2 - clip;
  // The right heart loses the outer part of its left lobe between these angles.
  const a = Math.asin(Math.cbrt((16 - HEART_CLIP) / 16));
  const low = Math.PI + a,
    high = 2 * Math.PI - a;
  const upperY = heartPoint(high, W)[1],
    lowerY = heartPoint(low, W)[1];
  const dense: [number, number][] = [];
  for (let i = 0; i <= HEART_SAMPLES; i++) {
    const t = high + (i / HEART_SAMPLES) * (low + 2 * Math.PI - high);
    const [x, y] = heartPoint(t, W);
    dense.push([rightCenter + x, y]);
  }
  dense[0] = [foldX, upperY];
  dense[HEART_SAMPLES] = [foldX, lowerY];
  // From the upper end of the fold around the right heart to its lower end.
  const right = simplify(dense, 2, 0.1);
  // The left heart mirrors it across the fold, walked back up to the start.
  const left = right
    .slice(1, -1)
    .map(([x, y]): [number, number] => [2 * foldX - x, y])
    .reverse();
  const face = (center: number): Rect => ({
    x: center - 0.225 * W,
    y: 0.25 * W,
    width: 0.45 * W,
    height: 0.3375 * W,
  });
  const g: Net = {
    width: rightCenter + W / 2,
    height: (17 - HEART_TOP) * k,
    faces: { front: face(rightCenter), back: face(W / 2) },
    panels: [],
    glue: [],
    lines: closedOutline([...right, ...left], [[foldX, upperY, foldX, lowerY]]),
  };
  if (heartCache.size > 32) heartCache.clear();
  heartCache.set(W, g);
  return g;
}
// Cross of floor and four walls that fall open, with a lid that holds them up.
function explosionBoxNet({ width: side }: Size): Net {
  const s = side,
    lidWall = 10,
    lidSide = s + 2;
  const lid = trayPiece(
    (3 * s - lidSide - 2 * lidWall) / 2,
    3 * s + PIECE_GAP,
    lidSide,
    lidSide,
    lidWall,
  );
  const wall = (x: number, y: number): Rect => ({
    x,
    y,
    width: s,
    height: s,
  });
  return {
    width: 3 * s,
    height: 3 * s + PIECE_GAP + lid.height,
    faces: { front: lid.floor, back: wall(s, s) },
    panels: [
      wall(s, 0),
      wall(0, s),
      wall(2 * s, s),
      wall(s, 2 * s),
      lid.walls.top,
      lid.walls.bottom,
      lid.walls.left,
      lid.walls.right,
    ],
    glue: lid.glue,
    lines: [
      ...closedOutline(
        [
          [s, 0],
          [2 * s, 0],
          [2 * s, s],
          [3 * s, s],
          [3 * s, 2 * s],
          [2 * s, 2 * s],
          [2 * s, 3 * s],
          [s, 3 * s],
          [s, 2 * s],
          [0, 2 * s],
          [0, s],
          [s, s],
        ],
        [
          [s, s, 2 * s, s],
          [2 * s, s, 2 * s, 2 * s],
          [2 * s, 2 * s, s, 2 * s],
          [s, 2 * s, s, s],
        ],
      ),
      ...lid.lines,
    ],
  };
}
// Base tray and a full-height lid tray 2 mm larger inside.
function lidBoxNet({ width: W, depth: D, height: H }: Size): Net {
  const base = trayPiece(1, 0, W, D, H);
  const lid = trayPiece(0, base.height + PIECE_GAP, W + 2, D + 2, H);
  return {
    width: lid.width,
    height: base.height + PIECE_GAP + lid.height,
    // The lid sits opening down, so its near wall reads upright as printed.
    faces: { front: lid.floor, back: lid.walls.bottom },
    panels: [
      base.floor,
      base.walls.top,
      base.walls.bottom,
      base.walls.left,
      base.walls.right,
      lid.walls.top,
      lid.walls.left,
      lid.walls.right,
    ],
    glue: [...base.glue, ...lid.glue],
    lines: [...base.lines, ...lid.lines],
  };
}
// Sleeve wrapped around a drawer tray, 1.5 mm roomier than the drawer.
function matchboxNet({ width: W, depth: L, height: H }: Size): Net {
  const across = W + 1.5,
    side = H + 1.5,
    seam = 8;
  const folds = [across, across + side, 2 * across + side, 2 * (across + side)];
  const end = folds[3] + seam;
  const drawer = trayPiece(L + PIECE_GAP, 0, W, L, H);
  return {
    width: L + PIECE_GAP + drawer.width,
    height: Math.max(end, drawer.height),
    faces: {
      front: { x: 0, y: 0, width: L, height: across },
      back: { x: 0, y: folds[1], width: L, height: across },
    },
    panels: [
      { x: 0, y: folds[0], width: L, height: side },
      { x: 0, y: folds[2], width: L, height: side },
      drawer.floor,
      drawer.walls.top,
      drawer.walls.bottom,
      drawer.walls.left,
      drawer.walls.right,
    ],
    glue: [
      { x: 2, y: folds[3] + 1, width: L - 4, height: seam - 2 },
      ...drawer.glue,
    ],
    lines: [
      ...closedOutline(
        [
          [0, 0],
          [L, 0],
          [L, folds[3]],
          [L - 2, end],
          [2, end],
          [0, folds[3]],
        ],
        folds.map((y): Segment => [0, y, L, y]),
      ),
      ...drawer.lines,
    ],
  };
}
// Open-ended sleeve: glue | back | side | front | side.
function chocolateWrapperNet({ width: W, height: L, depth: T }: Size): Net {
  const seam = 10,
    end = seam + 2 * (W + T);
  const folds = [seam, seam + W, seam + W + T, seam + 2 * W + T];
  return {
    width: end,
    height: L,
    faces: {
      front: { x: folds[2], y: 0, width: W, height: L },
      back: { x: seam, y: 0, width: W, height: L },
    },
    panels: [
      { x: folds[1], y: 0, width: T, height: L },
      { x: folds[3], y: 0, width: T, height: L },
    ],
    glue: [{ x: 1, y: 4, width: seam - 2, height: L - 8 }],
    lines: closedOutline(
      [
        [seam, 0],
        [end, 0],
        [end, L],
        [seam, L],
        [0, L - 3],
        [0, 3],
      ],
      folds.map((x): Segment => [x, 0, x, L]),
    ),
  };
}
// Six sides with a seam, a hexagon lid with a tuck flap on side 1 and a
// hexagon bottom on side 4 glued onto the flaps of the other sides.
function hexagonBoxNet({ width: s, height: h }: Size): Net {
  const seam = 8,
    tuck = Math.min(12, 0.45 * s),
    flap = 0.35 * s,
    rise = Math.sqrt(3) * s,
    // Beside a hexagon a flap leans 1 mm more than its 60-degree edge.
    lean = flap / Math.sqrt(3) + 1,
    inset = flap / 2;
  const top = tuck + rise,
    bottom = top + h;
  const x = (i: number) => seam + i * s;
  const lid = 1,
    base = 4;
  const outline: [number, number][] = [[x(0), top]];
  for (let i = 0; i < 6; i++) {
    const a = x(i),
      b = x(i + 1);
    if (i === lid)
      outline.push(
        [a - s / 2, tuck + rise / 2],
        [a, tuck],
        [a + 2, 0],
        [b - 2, 0],
        [b, tuck],
        [b + s / 2, tuck + rise / 2],
        [b, top],
      );
    else
      outline.push(
        [a + (i === lid + 1 ? lean : inset), top - flap],
        [b - (i === lid - 1 ? lean : inset), top - flap],
        [b, top],
      );
  }
  outline.push([x(6), bottom]);
  const glue: Rect[] = [{ x: 1, y: top + 4, width: seam - 2, height: h - 8 }];
  for (let i = 5; i >= 0; i--) {
    const a = x(i),
      b = x(i + 1);
    if (i === base)
      outline.push(
        [b + s / 2, bottom + rise / 2],
        [b, bottom + rise],
        [a, bottom + rise],
        [a - s / 2, bottom + rise / 2],
        [a, bottom],
      );
    else {
      const left = i === base + 1 ? lean : inset,
        right = i === base - 1 ? lean : inset;
      outline.push(
        [b - right, bottom + flap],
        [a + left, bottom + flap],
        [a, bottom],
      );
      glue.push({
        x: a + left + 0.5,
        y: bottom + 0.5,
        width: s - left - right - 1,
        height: flap - 1,
      });
    }
  }
  outline.push([0, bottom - 3], [0, top + 3]);
  const side = (i: number): Rect => ({ x: x(i), y: top, width: s, height: h });
  return {
    width: x(6),
    height: bottom + rise,
    faces: {
      front: { x: x(lid), y: tuck, width: s, height: rise },
      back: side(base),
    },
    panels: [side(0), side(lid), side(2), side(3), side(5)],
    glue,
    lines: closedOutline(outline, [
      ...[0, 1, 2, 3, 4, 5].map((i): Segment => [x(i), top, x(i), bottom]),
      ...[0, 1, 2, 3, 4, 5].flatMap((i): Segment[] => [
        [x(i), top, x(i + 1), top],
        [x(i), bottom, x(i + 1), bottom],
      ]),
      [x(lid), tuck, x(lid + 1), tuck],
    ]),
  };
}
export const ASSEMBLY: Record<
  TemplateKind,
  { en: string; ko: string; pdf: string }
> = {
  envelope: {
    en: "Cut, fold the sides, glue the side tab and bottom. Leave the top open.",
    ko: "자르고 옆면을 접은 뒤 옆 탭과 바닥을 붙이세요. 윗부분은 열어 두세요.",
    pdf: "Fold sides; glue seam and bottom. Leave top open.",
  },
  tuckBox: {
    en: "Cut and fold. Glue the side tab, fold the small flaps in, then tuck the lids.",
    ko: "자르고 접어 옆 탭을 붙이세요. 작은 날개를 안으로 접고 뚜껑을 끼우세요.",
    pdf: "Glue side seam. Fold small flaps in; tuck lids.",
  },
  card: {
    en: "Cut the outline and fold the middle with the printed covers outside. Write inside.",
    ko: "테두리를 자르고 인쇄면이 바깥으로 오게 가운데를 접으세요. 안쪽에 손글씨를 쓰세요.",
    pdf: "Fold center with print outside. Write inside.",
  },
  giftTag: {
    en: "Cut and fold with print outside. Glue the entire blank backs together. Punch a hole after drying if needed.",
    ko: "자르고 인쇄면이 바깥으로 오게 접어 빈 뒷면 전체를 붙이세요. 마르면 필요에 따라 구멍을 뚫으세요.",
    pdf: "Fold print out; glue entire blank backs together.",
  },
  bookmark: {
    en: "Cut and fold with print outside. Glue the entire blank backs together and press flat to dry.",
    ko: "자르고 인쇄면이 바깥으로 오게 접어 빈 뒷면 전체를 붙이세요. 납작하게 눌러 말리세요.",
    pdf: "Fold print out; glue entire blank backs. Press flat.",
  },
  paperBag: {
    en: "Glue the side seam, fold the rim inward and glue. Fold small bottom flaps in, then the marked front flap. Glue its printed area and fold the back flap onto it. No handles.",
    ko: "옆 탭을 붙이고 윗단을 안으로 접어 붙이세요. 바닥의 작은 날개와 접착 표시가 있는 앞 날개를 차례로 접으세요. 표시한 인쇄면에 풀을 바르고 뒷 날개를 겹쳐 붙이세요. 손잡이는 없어요.",
    pdf: "Glue seam and rim. Fold small base flaps, then front; glue marked print to blank back flap.",
  },
  giftTray: {
    en: "With the print outside, raise the four walls. Fold the marked tabs in and glue them to the inside of the short walls.",
    ko: "인쇄면이 바깥으로 오게 네 벽을 세우세요. 빗금 친 탭을 안으로 접어 짧은 벽 안쪽에 붙이세요.",
    pdf: "Raise walls with print out. Glue marked tabs inside short walls.",
  },
  triangleGiftBox: {
    en: "Fold the three long panels with the print outside and glue the seam. Fold the small end tabs inward. Glue the printed tabs and press each blank-backed triangle onto them.",
    ko: "인쇄면이 바깥으로 오게 긴 면 세 개를 접고 옆 탭을 붙이세요. 양끝의 작은 탭을 안으로 접은 뒤 빗금에 풀을 발라 삼각 덮개를 붙이세요.",
    pdf: "Glue long seam. Fold end tabs in, glue marked sides, then close triangles.",
  },
  cornerBookmark: {
    en: "Fold the glued tab in and fold the two triangles back to back, with print outside. Slide a page corner into the open diagonal.",
    ko: "빗금 친 탭을 안으로 접고, 인쇄면이 바깥으로 오게 삼각형 두 장을 겹쳐 붙이세요. 열린 대각선에 책장 모서리를 끼우세요.",
    pdf: "Fold tab in. Glue triangles print out. Leave diagonal open.",
  },
  photoStrip: {
    en: "Cut around the outside. Keep the two photos together on the strip.",
    ko: "바깥 테두리를 자르세요. 사진 두 칸을 한 줄로 이어 둡니다.",
    pdf: "Cut around the outside to keep both photos together.",
  },
  placeCard: {
    en: "Cut the outline. Fold along the middle with the print facing out and stand it on the table.",
    ko: "테두리를 자르고 인쇄면이 바깥으로 오게 가운데를 접어 테이블에 세우세요.",
    pdf: "Fold center with print outside. Stand the card on the table.",
  },
  pennant: {
    en: "Cut the diamond. Fold it over a string with the print outside, then glue the blank backs together.",
    ko: "마름모 테두리를 자르세요. 가운데에 끈을 대고 인쇄면이 바깥으로 오게 접어 빈 뒷면끼리 붙이세요.",
    pdf: "Fold print out over string. Glue the blank backs together.",
  },
  heartCard: {
    en: "Cut around both hearts. Fold along the straight line with the print outside. Write inside.",
    ko: "두 하트의 테두리를 자르세요. 인쇄면이 바깥으로 오게 가운데 직선을 접고 안쪽에 손글씨를 쓰세요.",
    pdf: "Cut both hearts. Fold the straight line, print out.",
  },
  explosionBox: {
    en: "Cut both pieces. Raise the four walls with the print inside and do not glue them. Glue the lid tabs with the print outside and set the lid over the walls.",
    ko: "두 조각을 자르세요. 인쇄면이 안쪽으로 오게 네 벽을 세우고 붙이지 마세요. 뚜껑은 인쇄면이 바깥으로 오게 탭을 붙여 벽 위에 덮으세요.",
    pdf: "Walls print in, no glue. Glue lid tabs; cover the walls.",
  },
  lidBox: {
    en: "Cut both pieces. Fold the base with the print inside and the lid with the print outside, gluing the corner tabs inside the walls. Slide the lid over the base.",
    ko: "두 조각을 자르세요. 본체는 인쇄면이 안쪽, 뚜껑은 바깥으로 오게 접고 모서리 탭을 벽 안쪽에 붙이세요. 뚜껑을 본체에 끝까지 덮으세요.",
    pdf: "Base print in, lid print out. Glue tabs inside walls.",
  },
  matchbox: {
    en: "Fold the drawer with the print inside and glue its corner tabs. Wrap the sleeve with the print outside, glue the tab under the last side, then slide the drawer in.",
    ko: "서랍은 인쇄면이 안쪽으로 오게 접어 모서리 탭을 붙이세요. 슬리브는 인쇄면이 바깥으로 오게 감아 탭을 붙인 뒤 서랍을 밀어 넣으세요.",
    pdf: "Drawer print in. Wrap sleeve print out; slide drawer in.",
  },
  chocolateWrapper: {
    en: "Wrap it around the bar with the print outside and glue the side tab under the last edge. Leave both ends open.",
    ko: "인쇄면이 바깥으로 오게 초콜릿을 감싸고 옆 탭을 붙이세요. 양끝은 열어 두세요.",
    pdf: "Wrap the bar print out; glue the tab. Ends stay open.",
  },
  hexagonBox: {
    en: "Fold the six sides with the print outside and glue the side tab. Fold the marked bottom flaps in and glue the hexagon onto them. Fold the top flaps in and tuck the lid.",
    ko: "인쇄면이 바깥으로 오게 옆면 여섯 장을 접어 옆 탭을 붙이세요. 빗금 친 바닥 날개를 안으로 접어 육각 바닥을 붙인 뒤, 윗날개를 접고 뚜껑을 끼우세요.",
    pdf: "Glue side seam. Glue hexagon base to flaps; tuck lid.",
  },
};
export type TemplateSpec = {
  // Input order shown in the editor; omitted dimensions are unused.
  dims: Dimension[];
  limits: Partial<Record<Dimension, [number, number]>>;
  presets: Size[];
  defaults: Size;
  // Usable inside space, in the same order as `dims`, for containers.
  inside?(size: Size): number[];
  net(size: Size): Net;
};
export const TEMPLATES: Record<TemplateKind, TemplateSpec> = {
  envelope: {
    dims: ["width", "height"],
    limits: { width: [40, 85], height: [60, 160] },
    presets: [
      { width: 60, height: 90, depth: 0 },
      { width: 80, height: 120, depth: 0 },
      { width: 85, height: 150, depth: 0 },
    ],
    defaults: { width: 80, height: 120, depth: 0 },
    inside: ({ width, height }) => [
      width - ENVELOPE_TAB,
      height - 2 * ENVELOPE_TAB,
    ],
    net: envelopeNet,
  },
  tuckBox: {
    dims: ["width", "depth", "height"],
    limits: { width: [30, 90], depth: [15, 60], height: [30, 120] },
    presets: [
      { width: 40, depth: 40, height: 40 },
      { width: 50, depth: 50, height: 50 },
      { width: 60, depth: 30, height: 90 },
    ],
    defaults: { width: 50, depth: 50, height: 50 },
    inside: ({ width, depth, height }) => [width, depth, height],
    net: tuckBoxNet,
  },
  giftTag: {
    dims: ["width", "height"],
    limits: { width: [30, 70], height: [40, 100] },
    presets: [
      { width: 35, height: 50, depth: 0 },
      { width: 45, height: 65, depth: 0 },
      { width: 60, height: 80, depth: 0 },
    ],
    defaults: { width: 45, height: 65, depth: 0 },
    net: cardNet,
  },
  bookmark: {
    dims: ["width", "height"],
    limits: { width: [25, 60], height: [90, 200] },
    presets: [
      { width: 30, height: 120, depth: 0 },
      { width: 40, height: 150, depth: 0 },
      { width: 50, height: 180, depth: 0 },
    ],
    defaults: { width: 40, height: 150, depth: 0 },
    net: cardNet,
  },
  paperBag: {
    dims: ["width", "depth", "height"],
    limits: { width: [30, 80], depth: [15, 40], height: [40, 150] },
    presets: [
      { width: 40, depth: 20, height: 60 },
      { width: 50, depth: 25, height: 85 },
      { width: 60, depth: 25, height: 110 },
    ],
    defaults: { width: 50, depth: 25, height: 85 },
    inside: ({ width, depth, height }) => [width, depth, height],
    net: paperBagNet,
  },
  card: {
    dims: ["width", "height"],
    limits: { width: [40, 100], height: [50, 140] },
    // Folded sizes that slip into the envelope presets.
    presets: [
      { width: 50, height: 70, depth: 0 },
      { width: 70, height: 100, depth: 0 },
      { width: 75, height: 130, depth: 0 },
    ],
    defaults: { width: 70, height: 100, depth: 0 },
    net: cardNet,
  },
  giftTray: {
    dims: ["width", "depth", "height"],
    limits: { width: [55, 110], depth: [40, 80], height: [18, 32] },
    presets: [
      { width: 65, depth: 45, height: 20 },
      { width: 85, depth: 60, height: 24 },
      { width: 110, depth: 80, height: 30 },
    ],
    defaults: { width: 85, depth: 60, height: 24 },
    net: giftTrayNet,
  },
  triangleGiftBox: {
    dims: ["width", "height"],
    limits: { width: [30, 55], height: [45, 100] },
    presets: [
      { width: 35, height: 55, depth: 0 },
      { width: 45, height: 70, depth: 0 },
      { width: 55, height: 90, depth: 0 },
    ],
    defaults: { width: 45, height: 70, depth: 0 },
    net: triangleGiftBoxNet,
  },
  cornerBookmark: {
    dims: ["width"],
    limits: { width: [40, 68] },
    presets: [
      { width: 42, height: 0, depth: 0 },
      { width: 52, height: 0, depth: 0 },
      { width: 64, height: 0, depth: 0 },
    ],
    defaults: { width: 52, height: 0, depth: 0 },
    net: cornerBookmarkNet,
  },
  photoStrip: {
    dims: ["width", "height"],
    limits: { width: [30, 70], height: [35, 95] },
    presets: [
      { width: 36, height: 42, depth: 0 },
      { width: 45, height: 55, depth: 0 },
      { width: 60, height: 70, depth: 0 },
    ],
    defaults: { width: 45, height: 55, depth: 0 },
    net: photoStripNet,
  },
  placeCard: {
    dims: ["width", "height"],
    limits: { width: [55, 105], height: [28, 60] },
    presets: [
      { width: 65, height: 32, depth: 0 },
      { width: 85, height: 45, depth: 0 },
      { width: 100, height: 55, depth: 0 },
    ],
    defaults: { width: 85, height: 45, depth: 0 },
    net: placeCardNet,
  },
  pennant: {
    dims: ["width", "height"],
    limits: { width: [60, 115], height: [48, 95] },
    presets: [
      { width: 60, height: 48, depth: 0 },
      { width: 80, height: 62, depth: 0 },
      { width: 105, height: 85, depth: 0 },
    ],
    defaults: { width: 80, height: 62, depth: 0 },
    net: pennantNet,
  },
  heartCard: {
    dims: ["width"],
    limits: { width: [60, 110] },
    presets: [
      { width: 65, height: 0, depth: 0 },
      { width: 85, height: 0, depth: 0 },
      { width: 105, height: 0, depth: 0 },
    ],
    defaults: { width: 85, height: 0, depth: 0 },
    net: heartCardNet,
  },
  explosionBox: {
    dims: ["width"],
    limits: { width: [40, 50] },
    presets: [
      { width: 40, height: 0, depth: 0 },
      { width: 48, height: 0, depth: 0 },
      { width: 50, height: 0, depth: 0 },
    ],
    defaults: { width: 48, height: 0, depth: 0 },
    inside: ({ width }) => [width, width, width],
    net: explosionBoxNet,
  },
  lidBox: {
    dims: ["width", "depth", "height"],
    limits: { width: [40, 55], depth: [40, 55], height: [15, 28] },
    presets: [
      { width: 40, depth: 40, height: 15 },
      { width: 50, depth: 50, height: 22 },
      { width: 55, depth: 55, height: 28 },
    ],
    defaults: { width: 50, depth: 50, height: 22 },
    inside: ({ width, depth, height }) => [width, depth, height],
    net: lidBoxNet,
  },
  matchbox: {
    dims: ["width", "depth", "height"],
    limits: { width: [40, 60], depth: [50, 85], height: [12, 25] },
    presets: [
      { width: 40, depth: 55, height: 14 },
      { width: 50, depth: 70, height: 18 },
      { width: 60, depth: 85, height: 25 },
    ],
    defaults: { width: 50, depth: 70, height: 18 },
    inside: ({ width, depth, height }) => [width, depth, height],
    net: matchboxNet,
  },
  chocolateWrapper: {
    dims: ["width", "height", "depth"],
    limits: { width: [40, 85], height: [60, 170], depth: [5, 15] },
    presets: [
      { width: 45, height: 100, depth: 8 },
      { width: 60, height: 140, depth: 8 },
      { width: 80, height: 160, depth: 10 },
    ],
    defaults: { width: 60, height: 140, depth: 8 },
    net: chocolateWrapperNet,
  },
  hexagonBox: {
    dims: ["width", "height"],
    limits: { width: [18, 28], height: [25, 80] },
    presets: [
      { width: 18, height: 35, depth: 0 },
      { width: 24, height: 50, depth: 0 },
      { width: 28, height: 70, depth: 0 },
    ],
    defaults: { width: 24, height: 50, depth: 0 },
    net: hexagonBoxNet,
  },
};
// The smallest envelope preset whose inner space holds a folded card.
export function envelopeFor({ width, height }: Size): Size | undefined {
  const envelope = TEMPLATES.envelope;
  return envelope.presets.find((preset) => {
    const [w, h] = envelope.inside!(preset);
    return width <= w && height <= h;
  });
}
export function createProject(
  id: string,
  kind: TemplateKind = "envelope",
  now = Date.now(),
): CraftProject {
  return {
    id,
    kind,
    name: "",
    ...TEMPLATES[kind].defaults,
    pattern: "plain",
    front: { text: "" },
    back: { text: "" },
    updatedAt: now,
  };
}
// Drafts saved before templates existed have no kind and carry a `tab` field.
export function normalizeProject(raw: unknown): CraftProject {
  const { tab: _tab, ...p } = raw as Partial<CraftProject> & { tab?: number };
  const kind = p.kind && TEMPLATE_KINDS.includes(p.kind) ? p.kind : "envelope";
  return { ...TEMPLATES[kind].defaults, ...p, kind } as CraftProject;
}
function inRange(p: Pick<CraftProject, Dimension | "kind">) {
  const spec = TEMPLATES[p.kind];
  return spec.dims.every((dim) => {
    const [min, max] = spec.limits[dim]!;
    return Number.isFinite(p[dim]) && p[dim] >= min && p[dim] <= max;
  });
}
export function net(p: Pick<CraftProject, Dimension | "kind">): Net {
  if (!inRange(p)) throw new Error("SIZE");
  return TEMPLATES[p.kind].net(p);
}
export const sizeLabel = (p: Pick<CraftProject, Dimension | "kind">) =>
  TEMPLATES[p.kind].dims.map((dim) => p[dim]).join(" × ");
export function layout(
  p: Pick<CraftProject, Dimension | "kind">,
  paper: "A4" | "Letter",
  repeat = false,
): PageLayout {
  const g = net(p);
  const [width, height] = paper === "A4" ? [210, 297] : [215.9, 279.4];
  // Reserve assembly guidance below the net and enough width for the 50 mm line.
  const choices = [false, true].map((rotated) => {
    const w = Math.max(65, rotated ? g.height : g.width),
      h = (rotated ? g.width : g.height) + 24;
    return {
      rotated,
      w,
      h,
      cols: Math.floor((width - 20) / (w + 4)),
      rows: Math.floor((height - 20) / (h + 4)),
    };
  });
  const best = choices.sort((a, b) => b.cols * b.rows - a.cols * a.rows)[0];
  if (best.cols * best.rows < 1) throw new Error("DOES_NOT_FIT");
  const count = repeat ? best.cols * best.rows : 1;
  return {
    width,
    height,
    rotated: best.rotated,
    copies: count,
    net: g,
    placements: Array.from({ length: count }, (_, i) => ({
      x: 10 + (i % best.cols) * (best.w + 4),
      y: 10 + Math.floor(i / best.cols) * (best.h + 4),
    })),
  };
}
export function sizeError(
  p: Pick<CraftProject, Dimension | "kind">,
): "range" | "does_not_fit" | null {
  if (!inRange(p)) return "range";
  try {
    for (const paper of ["A4", "Letter"] as const) layout(p, paper);
  } catch {
    return "does_not_fit";
  }
  return null;
}
export function photoCrop(
  photo: NonNullable<Face["photo"]>,
  width: number,
  height: number,
): Rect {
  const ratio = width / height;
  const baseW = Math.min(photo.width, photo.height * ratio),
    baseH = baseW / ratio;
  const zoom = Math.max(1, Math.min(4, photo.zoom));
  const w = baseW / zoom,
    h = baseH / zoom;
  return {
    x: Math.round((photo.width - w) * Math.max(0, Math.min(1, photo.x))),
    y: Math.round((photo.height - h) * Math.max(0, Math.min(1, photo.y))),
    width: Math.max(1, Math.floor(w)),
    height: Math.max(1, Math.floor(h)),
  };
}
export function textError(
  text: string,
  faceWidth: number,
  measure: (s: string) => number,
  supports: (s: string) => boolean,
): "length" | "glyph" | "width" | null {
  if (Array.from(text).length > 30) return "length";
  if (!supports(text)) return "glyph";
  if (measure(text) > faceWidth - 8) return "width";
  return null;
}

export type PatternMark =
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
  | { kind: "dot"; x: number; y: number; r: number };
export function patternMarks(pattern: Pattern, r: Rect): PatternMark[] {
  const marks: PatternMark[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    marks.push({ kind: "line", x1, y1, x2, y2 });
  for (let y = 5; y < r.height - 3; y += 8)
    for (let x = 5; x < r.width - 3; x += 8) {
      const px = r.x + x,
        py = r.y + y;
      switch (pattern) {
        case "dots":
          marks.push({ kind: "dot", x: px, y: py, r: 0.5 });
          break;
        case "grid":
          line(px - 3, py, px + 3, py);
          line(px, py - 3, px, py + 3);
          break;
        case "stripes":
          line(px - 3, py - 3, px + 3, py + 3);
          break;
        case "diamonds":
          line(px, py - 2, px + 2, py);
          line(px + 2, py, px, py + 2);
          line(px, py + 2, px - 2, py);
          line(px - 2, py, px, py - 2);
          break;
        case "stars":
          line(px - 2, py, px + 2, py);
          line(px, py - 2, px, py + 2);
          line(px - 1.5, py - 1.5, px + 1.5, py + 1.5);
          break;
        case "waves":
          line(px - 3, py, px, py - 2);
          line(px, py - 2, px + 3, py);
          break;
      }
    }
  return marks;
}
