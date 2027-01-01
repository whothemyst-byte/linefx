import type { FontMap } from "../compiler-core/assets.js";

export interface FontDefinition {
  family: string;
  weight: number;
  source: string;
}

export function loadLineFXFonts(
  assets: FontMap,
  definitions: FontDefinition[],
  cache: Map<string, Promise<void>>,
): Promise<void> {
  const browser = globalThis as typeof globalThis & {
    FontFace?: new (family: string, source: string, descriptors: { weight: string }) => {
      load(): Promise<unknown>;
    };
    document?: { fonts?: { add(face: unknown): void } };
  };
  const FontFaceConstructor = browser.FontFace;
  const fontSet = browser.document?.fonts;
  if (definitions.length === 0) return Promise.resolve();
  if (!FontFaceConstructor || !fontSet) {
    return Promise.reject(new Error("This browser cannot load local LineFX fonts."));
  }

  const pending = definitions.map((definition) => {
    const key = `${definition.family.toLowerCase()}:${definition.weight}`;
    let promise = cache.get(key);
    if (!promise) {
      const source = assets[definition.source];
      if (!source) return Promise.reject(new Error(`Missing embedded font asset "${definition.source}".`));
      const face = new FontFaceConstructor(
        definition.family,
        `url("${source}")`,
        { weight: String(definition.weight) },
      );
      promise = face.load().then((loaded) => {
        fontSet.add(loaded);
      });
      cache.set(key, promise);
    }
    return promise;
  });
  return Promise.all(pending).then(() => undefined);
}
