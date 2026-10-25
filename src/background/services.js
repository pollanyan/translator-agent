/**
 * The translation services.
 *
 * The endpoints, the language maps, the rate limits and the batch sizes are
 * the ones of the original extension (see `recovery/` and `docs/RULES.md`).
 *
 * A request is never longer than `maxTextLengthPerRequest` characters and
 * never carries more texts than the batch size of the service - the original
 * splits the same way, so the engine sees the same texts.
 */

/** The maximum number of characters of one request. */
export const MAX_TEXT_LENGTH_PER_REQUEST = 1800;

/** How many requests a service may send per interval. */
export const LIMITS = {
  google: { limit: 20, interval: 1250 },
  bing: { limit: 20, interval: 1250 },
  azure: { limit: 7, interval: 1250 },
  deepl: { limit: 10, interval: 1250 }
};

/** How many texts one request may carry. */
export const BATCHES = {
  google: 50,
  bing: 20,
  azure: 20,
  deepl: 20
};

/** The language map of bing (the original's jS.js). */
const BING_LANGUAGES = new Map([
  ["auto", ""], ["zh-CN", "zh-Hans"], ["zh-TW", "zh-Hant"], ["zh-HK", "zh-Hant"],
  ["zh-Hans", "zh-Hans"], ["zh-Hant", "zh-Hant"], ["zh", "zh-Hans"],
  ["pt-br", "pt"], ["pt", "pt-PT"], ["pt-PT", "pt-PT"], ["no", "nb"], ["wyw", "lzh"],
  ["fil", "fil"], ["tl", "fil"], ["bs", "bs-Latn"], ["bn", "bn-BD"], ["hmn", "mww"],
  ["ku", "kmr"], ["ckb", "ku"], ["sr-Latn", "sr-Latn"], ["sr-Cyrl", "sr-Cyrl"],
  ["yue", "yue"], ["jw", "jw"], ["iw", "he"], ["he", "he"], ["in", "id"], ["id", "id"],
  ["nb", "nb"], ["nn", "nb"], ["ms", "ms"], ["tl", "fil"], ["my", "my"], ["km", "km"],
  ["lo", "lo"], ["ka", "ka"], ["hy", "hy"], ["az", "az"], ["uz", "uz"], ["kk", "kk"],
  ["ky", "ky"], ["mn", "mn"], ["ne", "ne"], ["si", "si"], ["ta", "ta"], ["te", "te"],
  ["ml", "ml"], ["kn", "kn"], ["gu", "gu"], ["mr", "mr"], ["pa", "pa"], ["or", "or"],
  ["bn", "bn-BD"], ["am", "am"], ["yi", "yi"], ["so", "so"], ["st", "st"], ["tn", "tn"],
  ["ts", "ts"], ["ss", "ss"], ["ve", "ve"], ["nr", "nr"], ["nso", "nso"], ["nbl", "nbl"]
]);

/** The language map of google (the original's YI.js). */
const GOOGLE_LANGUAGES = new Map([
  ["auto", "auto"], ["zh-CN", "zh-CN"], ["zh-TW", "zh-TW"], ["zh", "zh-CN"],
  ["en", "en"], ["ja", "ja"], ["ko", "ko"], ["fr", "fr"], ["de", "de"], ["es", "es"],
  ["pt", "pt"], ["ru", "ru"], ["it", "it"], ["ar", "ar"], ["hi", "hi"], ["id", "id"],
  ["th", "th"], ["vi", "vi"], ["tr", "tr"], ["pl", "pl"], ["nl", "nl"], ["uk", "uk"]
]);

/**
 * The rate limiter of a service: at most `limit` requests per `interval`
 * milliseconds (the original's formatRateLimit).
 */
export class RateLimiter {
  constructor(limit, interval) {
    this.limit = limit < 1 ? 1 : limit;
    this.interval = limit < 1 ? Math.round(1000 / limit) : interval;
    this.queue = [];
    this.sent = 0;
    this.startedAt = 0;
  }

  async take() {
    const now = Date.now();
    if (now - this.startedAt >= this.interval) {
      this.startedAt = now;
      this.sent = 0;
    }
    if (this.sent < this.limit) {
      this.sent++;
      return;
    }
    await delay(this.interval - (now - this.startedAt) + 1);
    this.startedAt = Date.now();
    this.sent = 1;
  }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const limiters = new Map();

export function limiterFor(service) {
  if (!limiters.has(service)) {
    const { limit, interval } = LIMITS[service] || LIMITS.bing;
    limiters.set(service, new RateLimiter(limit, interval));
  }
  return limiters.get(service);
}

/**
 * Split the texts into the requests of a service: a request carries at most
 * the texts of the batch size and at most `maxTextLengthPerRequest`
 * characters.
 */
export function splitIntoRequests(texts, service) {
  const batch = BATCHES[service] || BATCHES.bing;
  const groups = [];
  let current = [];
  let length = 0;
  for (const text of texts) {
    const size = String(text || "").length;
    if (current.length && (current.length >= batch || length + size > MAX_TEXT_LENGTH_PER_REQUEST)) {
      groups.push(current);
      current = [];
      length = 0;
    }
    current.push(text);
    length += size;
  }
  if (current.length) groups.push(current);
  return groups;
}

/** The bing service (the keyless endpoint of Edge). */
async function translateBing(texts, from, to) {
  const url = new URL("https://edge.microsoft.com/translate/translatetext");
  const source = BING_LANGUAGES.get(from) ?? "";
  const target = BING_LANGUAGES.get(to) || to;
  if (source && source !== "auto") url.searchParams.set("from", source);
  url.searchParams.set("to", target);
  url.searchParams.set("isEnterpriseClient", "false");
  const response = await fetch(url.toString(), {
    method: "POST",
    headers: { accept: "*/*", "content-type": "application/json" },
    body: JSON.stringify(texts),
    credentials: "omit"
  });
  if (!response.ok) throw new Error("bing: HTTP " + response.status);
  const data = await response.json();
  if (!Array.isArray(data) || data.length !== texts.length) {
    throw new Error("bing: the answer has " + (Array.isArray(data) ? data.length : 0) + " texts, " + texts.length + " were sent");
  }
  return data.map((entry) => entry?.translations?.[0]?.text ?? "");
}

/** The google service (the free endpoint of the browser). */
async function translateGoogle(texts, from, to) {
  const url = new URL("https://translate.googleapis.com/translate_a/t");
  url.searchParams.set("client", "gtx");
  url.searchParams.set("sl", GOOGLE_LANGUAGES.get(from) || from || "auto");
  url.searchParams.set("tl", GOOGLE_LANGUAGES.get(to) || to);
  url.searchParams.set("dt", "t");
  const response = await fetch(url.toString(), {
    method: "GET",
    headers: { accept: "*/*" },
    credentials: "omit"
  });
  if (!response.ok) throw new Error("google: HTTP " + response.status);
  const data = await response.json();
  const out = [];
  for (const part of data[0] || []) {
    if (part && part[0]) out.push(String(part[0]));
  }
  if (out.length !== texts.length) {
    throw new Error("google: the answer has " + out.length + " texts, " + texts.length + " were sent");
  }
  return out;
}

/**
 * A service the user added: the OpenAI compatible protocol (the original's
 * "custom" services).
 */
async function translateOpenAiCompatible(texts, from, to, config) {
  const url = String(config.apiUrl || "").replace(/\/chat\/completions$/, "") + "/chat/completions";
  const headers = { "content-type": "application/json" };
  if (config.apiKey || config.APIKEY) headers.authorization = "Bearer " + (config.apiKey || config.APIKEY);
  const body = {
    model: config.model || "gpt-4o-mini",
    messages: [
      { role: "system", content: "Translate the text of the user into " + to + ". Keep the markers (@0#, @1#) as they are." },
      { role: "user", content: texts.join("\n\n%%\n\n") }
    ],
    stream: false
  };
  const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content ?? "";
  const parts = String(content).split("\n\n%%\n\n");
  if (parts.length !== texts.length) {
    throw new Error("服务返回了 " + parts.length + " 段，应当是 " + texts.length + " 段");
  }
  return parts;
}

/**
 * Translate a list of texts with one service.
 *
 * The texts are split the way the original splits them, every request waits
 * for the rate limiter of the service.
 */
export async function translate(texts, { service, from = "auto", to = "zh-CN", config = {} } = {}) {
  if (!texts.length) return [];
  const limiter = limiterFor(service);
  const groups = splitIntoRequests(texts, service);
  const answers = [];
  for (const group of groups) {
    await limiter.take();
    let result;
    if (service === "google") result = await translateGoogle(group, from, to);
    else if (service === "bing") result = await translateBing(group, from, to);
    else if (config.apiUrl) result = await translateOpenAiCompatible(group, from, to, config);
    else throw new Error("未知的翻译服务: " + service);
    answers.push(...result);
  }
  return answers;
}
