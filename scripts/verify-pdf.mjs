import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { TEMPLATE_KINDS } from "../packages/product-core/src/index.ts";
const samples = TEMPLATE_KINDS.flatMap((kind) =>
  ["A4", "Letter"].map((paper) => ({
    kind,
    name: kind === "envelope" ? paper : `${kind}-${paper}`,
  })),
);
for (const { kind, name } of samples) {
  const path = `artifacts/pdf/${name}.pdf`;
  const text = execFileSync("pdftotext", [path, "-"], { encoding: "utf8" });
  assert.ok(
    text
      .replace(/\s/g, "")
      .includes(kind === "cornerBookmark" ? "봄" : "작은선물"),
    name,
  );
  assert.ok(
    text.includes(kind === "cornerBookmark" ? "Hi" : "Made with love"),
    name,
  );
  assert.ok(text.includes("100%") && text.includes("50 mm"));
  execFileSync("pdftocairo", ["-svg", path, `artifacts/pdf/${name}.svg`]);
  const svg = readFileSync(`artifacts/pdf/${name}.svg`, "utf8");
  const lines = [
    ...svg.matchAll(
      /<path[^>]*stroke-width="0.7"[^>]*d="M ([\d.]+) ([\d.]+) L ([\d.]+) ([\d.]+) /g,
    ),
  ];
  assert.ok(
    lines.some(
      (m) => Math.abs((Number(m[3]) - Number(m[1])) / (72 / 25.4) - 50) < 0.01,
    ),
  );
  console.log(
    `${name}: Korean, English, calibration text, 50 mm vector line verified`,
  );
}
