import type { TemplateKind } from "../packages/product-core/src/index";
// Korean and English notes printed on each sample PDF; narrow faces get short ones.
export function sampleNotes(kind: TemplateKind): [string, string] {
  if (kind === "cornerBookmark") return ["봄", "Hi"];
  if (kind === "hexagonBox") return ["작은 선물", "Love"];
  return ["작은 선물", "Made with love"];
}
