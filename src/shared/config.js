/**
 * The configuration of the extension.
 *
 * The defaults follow the original extension: bing as the engine, the dual
 * mode (the source stays visible, the translation comes behind it), zh-CN as
 * the target language and the quote style as the theme.
 */
export const DEFAULT_CONFIG = {
  /** "dual" (the source stays) or "translation" (only the translation). */
  translationMode: "dual",
  /** The engine: bing, google, azure, deepl or a custom service. */
  translationService: "bing",
  /** The language the page is translated into. */
  targetLanguage: "zh-CN",
  /** "after" (the translation behind the source) or "before". */
  translationPosition: "after",
  /** The style of the translation: blockquote, dashedBorder, solidBorder, … */
  translationTheme: "blockquote",
  /** "smart" (only a long text gets a line of its own) or "always". */
  translationLineBreak: "smart",
  /** The text of the page is translated as well, not only the paragraphs. */
  translateTitle: true,
  /** The own text of the page is translated as well. */
  forceTranslateAll: false,
  /** The inline markup (bold, links) is sent to the engine as markup. */
  richTranslate: false,
  /** The translations of the parts below the screen wait for the screen. */
  deferredRender: true,
  /** The terms that are never translated. */
  glossary: [],
  /** The sites that are not translated. */
  disableSites: [],
  /** The custom services the user added. */
  customServices: [],
  /** The keys and the endpoints of the services that need them. */
  services: {}
};

/** Read the configuration of the user, with the defaults filled in. */
export async function readConfig(storage) {
  const stored = (await storage.get("mtConfig")) || {};
  return { ...DEFAULT_CONFIG, ...stored };
}

/** Write the configuration of the user. */
export async function writeConfig(storage, patch) {
  const current = await readConfig(storage);
  const next = { ...current, ...patch };
  await storage.set({ mtConfig: next });
  return next;
}
