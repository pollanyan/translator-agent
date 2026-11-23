/**
 * **语言名数据表**（原版 128 个语言码 × 6 套本地化名 + `<all>`，**自动生成，勿手改**）。
 *
 * 生成命令：`node scripts/gen-languages-data.mjs`
 *
 * 数据源（原版 v1.34.4）：
 * - 语言码表 `ni`：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/Qi.js`
 *   （与 `options/Zi.js` 的 `mi`、`popup/popup.js:10005` 的 `Kr` 逐项一致）
 * - 语言名：`options/Zi.js` 的 `Xj`（原生）/ `v1`（英文）/ `T1`（简体中文）
 *   / `x1`（繁体中文）/ `S1`（日文）/ `C1`（韩文）
 *
 * 标签合成规则复刻原版 `Ht()`（`options/nn.js:28-58`）与 popup 的同名副本
 * `Xi()`（`popup/popup.js:55335`）：界面语言命中 6 种本地化时用该语言的名称，
 * 且语言码 ≠ 界面语言时追加「(原生名)」；否则用英文名 + 「(原生名)」。
 */

export interface LanguageNameEntry {
  /** 语言码（如 `zh-CN`）。 */
  code: string
  /** 原生名（`Xj`）。 */
  native: string
  /** 英文名（`v1`）。 */
  en: string
  /** 简体中文名（`T1`）。 */
  zhCN: string
  /** 繁体中文名（`x1`，`zh-TW` 与 `zh-HK` 共用）。 */
  zhTW: string
  /** 日文名（`S1`）。 */
  ja: string
  /** 韩文名（`C1`）。 */
  ko: string
}

/** 原版标准语言码表（`ni`，含 `auto`）。 */
export const LANGUAGE_NAME_DATA: readonly LanguageNameEntry[] = Object.freeze([
  { code: "auto", native: "Auto Detect", en: "Auto Detect", zhCN: "自动检测", zhTW: "自動檢測", ja: "自動検出", ko: "자동 감지" },
  { code: "zh-CN", native: "简体中文", en: "Simplified Chinese", zhCN: "简体中文", zhTW: "簡體中文", ja: "中国語 (簡体字)", ko: "중국어(간체)" },
  { code: "zh-TW", native: "繁體中文-台湾", en: "Traditional Chinese (Taiwan)", zhCN: "繁体中文-台湾", zhTW: "繁體中文-台灣", ja: "中国語 (繁体字・台湾)", ko: "중국어(번체, 대만)" },
  { code: "zh-HK", native: "繁體中文-香港", en: "Traditional Chinese (Hong Kong)", zhCN: "繁体中文-香港", zhTW: "繁體中文-香港", ja: "中国語 (繁体字・香港)", ko: "중국어(번체, 홍콩)" },
  { code: "en", native: "English", en: "English", zhCN: "英语", zhTW: "英語", ja: "英語", ko: "영어" },
  { code: "ja", native: "日本語", en: "Japanese", zhCN: "日语", zhTW: "日語", ja: "日本語", ko: "일본어" },
  { code: "ko", native: "한국어", en: "Korean", zhCN: "韩语", zhTW: "韓語", ja: "韓国語", ko: "한국어" },
  { code: "es", native: "Español", en: "Spanish", zhCN: "西班牙语", zhTW: "西班牙語", ja: "スペイン語", ko: "스페인어" },
  { code: "de", native: "Deutsch", en: "German", zhCN: "德语", zhTW: "德語", ja: "ドイツ語", ko: "독일어" },
  { code: "fr", native: "Français", en: "French", zhCN: "法语", zhTW: "法語", ja: "フランス語", ko: "프랑스어" },
  { code: "pt", native: "Português", en: "Portuguese", zhCN: "葡萄牙语", zhTW: "葡萄牙語", ja: "ポルトガル語", ko: "포르투갈어" },
  { code: "pt-br", native: "Português (Brasil)", en: "Portuguese (Brazil)", zhCN: "葡萄牙语（巴西）", zhTW: "葡萄牙語（巴西）", ja: "ポルトガル語 (ブラジル)", ko: "포르투갈어(브라질)" },
  { code: "ru", native: "Русский", en: "Russian", zhCN: "俄语", zhTW: "俄語", ja: "ロシア語", ko: "러시아어" },
  { code: "yue", native: "粵語", en: "Cantonese (Traditional)", zhCN: "粤语", zhTW: "廣東話 (傳統)", ja: "広東語", ko: "광둥어" },
  { code: "ar", native: "العربية", en: "Arabic", zhCN: "阿拉伯语", zhTW: "阿拉伯語", ja: "アラビア語", ko: "아랍어" },
  { code: "it", native: "Italiano", en: "Italian", zhCN: "意大利语", zhTW: "意大利語", ja: "イタリア語", ko: "이탈리아어" },
  { code: "ms", native: "Bahasa Melayu", en: "Malay", zhCN: "马来语", zhTW: "馬來語", ja: "マレー語", ko: "말레이어" },
  { code: "id", native: "Bahasa Indonesia", en: "Indonesian", zhCN: "印度尼西亚语", zhTW: "印尼語", ja: "インドネシア語", ko: "인도네시아어" },
  { code: "vi", native: "Tiếng Việt", en: "Vietnamese", zhCN: "越南语", zhTW: "越南語", ja: "ベトナム語", ko: "베트남어" },
  { code: "af", native: "Afrikaans", en: "Afrikaans", zhCN: "南非荷兰语", zhTW: "阿非利卡語", ja: "アフリカーンス語", ko: "아프리칸스어" },
  { code: "th", native: "ไทย", en: "Thai", zhCN: "泰语", zhTW: "泰語", ja: "タイ語", ko: "태국어" },
  { code: "ur", native: "اردو", en: "Urdu", zhCN: "乌尔都语", zhTW: "烏爾都語", ja: "ウルドゥー語", ko: "우르두어" },
  { code: "zh-CN-NE", native: "東北官話", en: "Northeastern Chinese", zhCN: "东北话", zhTW: "東北話", ja: "中国東北方言", ko: "중국 동북 방언" },
  { code: "bo", native: "བོད་ཡིག", en: "Tibetan", zhCN: "藏语", zhTW: "藏語", ja: "チベット語", ko: "티베트어" },
  { code: "wyw", native: "文言文", en: "Classical Chinese", zhCN: "文言文", zhTW: "文言文", ja: "漢文", ko: "고문 중국어" },
  { code: "am", native: "አማርኛ", en: "Amharic", zhCN: "阿姆哈拉语", zhTW: "阿姆哈拉語", ja: "アムハラ語", ko: "암하라어" },
  { code: "az", native: "Azərbaycanca", en: "Azerbaijani", zhCN: "阿塞拜疆语", zhTW: "阿塞拜疆語", ja: "アゼルバイジャン語", ko: "아제르바이잔어" },
  { code: "be", native: "Беларуская", en: "Belarusian", zhCN: "白俄罗斯语", zhTW: "白俄羅斯語", ja: "ベラルーシ語", ko: "벨라루스어" },
  { code: "ber-Latn", native: "Tamazight", en: "Tamazight", zhCN: "塔马齐格特语", zhTW: "塔馬齊格特語", ja: "タマジクト語", ko: "타마지트어" },
  { code: "ber-Tfng", native: "ⵜⴰⵎⴰⵣⵉⵖⵜ", en: "Tamazight (Tifinagh)", zhCN: "塔马齐格特语（提非纳文）", zhTW: "塔馬齊格特語（提非納文）", ja: "タマジクト語 (ティフィナグ文字)", ko: "타마지트어(티피나그 문자)" },
  { code: "bg", native: "Български", en: "Bulgarian", zhCN: "保加利亚语", zhTW: "保加利亞語", ja: "ブルガリア語", ko: "불가리아어" },
  { code: "bn", native: "বাংলা", en: "Bengali", zhCN: "孟加拉语", zhTW: "孟加拉語", ja: "ベンガル語", ko: "벵골어" },
  { code: "bs", native: "Bosanski", en: "Bosnian", zhCN: "波斯尼亚语", zhTW: "波斯尼亞語", ja: "ボスニア語", ko: "보스니아어" },
  { code: "ca", native: "Català", en: "Catalan", zhCN: "加泰罗尼亚语", zhTW: "加泰蘭語", ja: "カタロニア語", ko: "카탈로니아어" },
  { code: "ceb", native: "Binisaya", en: "Cebuano", zhCN: "宿务语", zhTW: "宿霧語", ja: "セブアノ語", ko: "세부아노어" },
  { code: "co", native: "Corsu", en: "Corsican", zhCN: "科西嘉语", zhTW: "科西嘉語", ja: "コルシカ語", ko: "코르시카어" },
  { code: "cs", native: "Čeština", en: "Czech", zhCN: "捷克语", zhTW: "捷克語", ja: "チェコ語", ko: "체코어" },
  { code: "cy", native: "Cymraeg", en: "Welsh", zhCN: "威尔士语", zhTW: "威爾斯語", ja: "ウェールズ語", ko: "웨일스어" },
  { code: "da", native: "Dansk", en: "Danish", zhCN: "丹麦语", zhTW: "丹麥語", ja: "デンマーク語", ko: "덴마크어" },
  { code: "nl", native: "Nederlands", en: "Dutch", zhCN: "荷兰语", zhTW: "荷蘭語", ja: "オランダ語", ko: "네덜란드어" },
  { code: "el", native: "Ελληνικά", en: "Greek", zhCN: "希腊语", zhTW: "希臘語", ja: "ギリシャ語", ko: "그리스어" },
  { code: "eo", native: "Esperanto", en: "Esperanto", zhCN: "世界语", zhTW: "世界語", ja: "エスペラント語", ko: "에스페란토어" },
  { code: "et", native: "Eesti", en: "Estonian", zhCN: "爱沙尼亚语", zhTW: "愛沙尼亞語", ja: "エストニア語", ko: "에스토니아어" },
  { code: "eu", native: "Euskara", en: "Basque", zhCN: "巴斯克语", zhTW: "巴斯克語", ja: "バスク語", ko: "바스크어" },
  { code: "fa", native: "فارسی", en: "Persian", zhCN: "波斯语", zhTW: "波斯語", ja: "ペルシア語", ko: "페르시아어" },
  { code: "fi", native: "Suomi", en: "Finnish", zhCN: "芬兰语", zhTW: "芬蘭語", ja: "フィンランド語", ko: "핀란드어" },
  { code: "fil", native: "Filipino", en: "Filipino", zhCN: "菲律宾语", zhTW: "菲律賓語", ja: "フィリピン語", ko: "필리핀어" },
  { code: "fj", native: "Na Vosa Vakaviti", en: "Fijian", zhCN: "斐济语", zhTW: "斐濟語", ja: "フィジー語", ko: "피지어" },
  { code: "fy", native: "Frysk", en: "Frisian", zhCN: "弗里斯兰语", zhTW: "弗里西語", ja: "西フリジア語", ko: "서부 프리지아어" },
  { code: "ga", native: "Gaeilge", en: "Irish", zhCN: "爱尔兰语", zhTW: "愛爾蘭語", ja: "アイルランド語", ko: "아일랜드어" },
  { code: "gd", native: "Gàidhlig", en: "Scottish Gaelic", zhCN: "苏格兰盖尔语", zhTW: "蘇格蘭蓋爾語", ja: "スコットランド・ゲール語", ko: "스코틀랜드 게일어" },
  { code: "gl", native: "Galego", en: "Galician", zhCN: "加利西亚语", zhTW: "加利西亞語", ja: "ガリシア語", ko: "갈리시아어" },
  { code: "gu", native: "ગુજરાતી", en: "Gujarati", zhCN: "古吉拉特语", zhTW: "古吉拉特語", ja: "グジャラート語", ko: "구자라트어" },
  { code: "ha", native: "Hausa", en: "Hausa", zhCN: "豪萨语", zhTW: "豪撒語", ja: "ハウサ語", ko: "하우사어" },
  { code: "haw", native: "ʻŌlelo Hawaiʻi", en: "Hawaiian", zhCN: "夏威夷语", zhTW: "夏威夷語", ja: "ハワイ語", ko: "하와이어" },
  { code: "he", native: "עברית", en: "Hebrew", zhCN: "希伯来语", zhTW: "希伯來語", ja: "ヘブライ語", ko: "히브리어" },
  { code: "hi", native: "हिन्दी", en: "Hindi", zhCN: "印地语", zhTW: "印地語", ja: "ヒンディー語", ko: "힌디어" },
  { code: "hmn", native: "Hmoob", en: "Hmong", zhCN: "苗语", zhTW: "苗語", ja: "ミャオ語", ko: "먀오어" },
  { code: "hr", native: "Hrvatski", en: "Croatian", zhCN: "克罗地亚语", zhTW: "克羅地亞語", ja: "クロアチア語", ko: "크로아티아어" },
  { code: "ht", native: "Kreyòl Ayisyen", en: "Haitian Creole", zhCN: "海地克里奥尔语", zhTW: "海地克里奧爾語", ja: "ハイチ・クレオール語", ko: "아이티 크리올어" },
  { code: "hu", native: "Magyar", en: "Hungarian", zhCN: "匈牙利语", zhTW: "匈牙利語", ja: "ハンガリー語", ko: "헝가리어" },
  { code: "hy", native: "Հայերեն", en: "Armenian", zhCN: "亚美尼亚语", zhTW: "亞美尼亞語", ja: "アルメニア語", ko: "아르메니아어" },
  { code: "ig", native: "Asụsụ Igbo", en: "Igbo", zhCN: "伊博语", zhTW: "伊博語", ja: "イボ語", ko: "이그보어" },
  { code: "is", native: "Íslenska", en: "Icelandic", zhCN: "冰岛语", zhTW: "冰島語", ja: "アイスランド語", ko: "아이슬란드어" },
  { code: "jw", native: "Basa Jawa", en: "Javanese", zhCN: "爪哇语", zhTW: "爪哇語", ja: "ジャワ語", ko: "자바어" },
  { code: "ka", native: "ქართული", en: "Georgian", zhCN: "格鲁吉亚语", zhTW: "喬治亞語", ja: "ジョージア語", ko: "조지아어" },
  { code: "kk", native: "Қазақ Тілі", en: "Kazakh", zhCN: "哈萨克语", zhTW: "哈薩克語", ja: "カザフ語", ko: "카자흐어" },
  { code: "km", native: "ភាសាខ្មែរ", en: "Khmer", zhCN: "高棉语", zhTW: "高棉語", ja: "クメール語", ko: "크메르어" },
  { code: "kn", native: "ಕನ್ನಡ", en: "Kannada", zhCN: "卡纳达语", zhTW: "坎納達語", ja: "カンナダ語", ko: "칸나다어" },
  { code: "ku", native: "Kurmancî", en: "Kurdish (Kurmanji)", zhCN: "库尔德语（库尔曼吉语）", zhTW: "庫爾德語（庫爾曼吉語）", ja: "クルド語（クルマンジー）", ko: "쿠르드어(쿠르만지)" },
  { code: "ckb", native: "کوردیی سۆرانی", en: "Kurdish (Sorani)", zhCN: "库尔德语（索拉尼语）", zhTW: "庫爾德語（索拉尼語）", ja: "クルド語（ソラニー）", ko: "쿠르드어(소라니)" },
  { code: "ky", native: "Кыргызча", en: "Kyrgyz", zhCN: "吉尔吉斯语", zhTW: "吉爾吉斯語", ja: "キルギス語", ko: "키르기스어" },
  { code: "la", native: "Latina", en: "Latin", zhCN: "拉丁语", zhTW: "拉丁語", ja: "ラテン語", ko: "라틴어" },
  { code: "lb", native: "Lëtzebuergesch", en: "Luxembourgish", zhCN: "卢森堡语", zhTW: "盧森堡語", ja: "ルクセンブルク語", ko: "룩셈부르크어" },
  { code: "lo", native: "ລາວ", en: "Lao", zhCN: "老挝语", zhTW: "老撾語", ja: "ラオ語", ko: "라오어" },
  { code: "lt", native: "Lietuvių", en: "Lithuanian", zhCN: "立陶宛语", zhTW: "立陶宛語", ja: "リトアニア語", ko: "리투아니아어" },
  { code: "lv", native: "Latviešu", en: "Latvian", zhCN: "拉脱维亚语", zhTW: "拉脫維亞語", ja: "ラトビア語", ko: "라트비아어" },
  { code: "mg", native: "Malagasy", en: "Malagasy", zhCN: "马拉加斯语", zhTW: "馬拉加斯語", ja: "マダガスカル語", ko: "말라가시어" },
  { code: "mi", native: "Māori", en: "Maori", zhCN: "毛利语", zhTW: "毛利語", ja: "マオリ語", ko: "마오리어" },
  { code: "mk", native: "Македонски", en: "Macedonian", zhCN: "马其顿语", zhTW: "馬其頓語", ja: "マケドニア語", ko: "마케도니아어" },
  { code: "ml", native: "മലയാളം", en: "Malayalam", zhCN: "马拉雅拉姆语", zhTW: "馬拉雅拉姆語", ja: "マラヤーラム語", ko: "말라얄람어" },
  { code: "mn", native: "Монгол (Кирилл)", en: "Mongolian (Cyrillic)", zhCN: "蒙古语（西里尔文）", zhTW: "蒙古語（西里爾文）", ja: "モンゴル語（キリル文字）", ko: "몽골어(키릴 문자)" },
  { code: "mn-Mong", native: "ᠮᠣᠩᠭᠣᠯ", en: "Mongolian (Traditional Script)", zhCN: "蒙古语（传统蒙古文）", zhTW: "蒙古語（傳統蒙古文）", ja: "モンゴル語（伝統モンゴル文字）", ko: "몽골어(전통 몽골 문자)" },
  { code: "mr", native: "मराठी", en: "Marathi", zhCN: "马拉地语", zhTW: "馬拉地語", ja: "マラーティー語", ko: "마라티어" },
  { code: "mt", native: "Malti", en: "Maltese", zhCN: "马耳他语", zhTW: "馬爾他語", ja: "マルタ語", ko: "몰타어" },
  { code: "mww", native: "Hmong Daw", en: "Hmong Daw", zhCN: "白苗语", zhTW: "白苗語", ja: "白モン語", ko: "몽 다우어" },
  { code: "my", native: "မြန်မာစာ", en: "Burmese", zhCN: "缅甸语", zhTW: "緬甸語", ja: "ミャンマー語", ko: "버마어" },
  { code: "ne", native: "नेपाली", en: "Nepali", zhCN: "尼泊尔语", zhTW: "尼泊爾語", ja: "ネパール語", ko: "네팔어" },
  { code: "no", native: "Norsk", en: "Norwegian", zhCN: "挪威语", zhTW: "挪威語", ja: "ノルウェー語", ko: "노르웨이어" },
  { code: "ny", native: "Chichewa", en: "Chichewa", zhCN: "齐切瓦语（尼扬贾语）", zhTW: "齊切瓦語", ja: "ニャンジャ語", ko: "냔자어" },
  { code: "otq", native: "Hñähñu", en: "Querétaro Otomi", zhCN: "克雷塔罗奥托米语", zhTW: "奎雷塔羅奧托米語", ja: "ケレタロ・オトミ語", ko: "케레타로 오토미어" },
  { code: "pa", native: "ਪੰਜਾਬੀ", en: "Punjabi", zhCN: "旁遮普语", zhTW: "旁遮普語", ja: "パンジャブ語", ko: "펀자브어" },
  { code: "pl", native: "Polski", en: "Polish", zhCN: "波兰语", zhTW: "波蘭語", ja: "ポーランド語", ko: "폴란드어" },
  { code: "ps", native: "پښتو", en: "Pashto", zhCN: "普什图语", zhTW: "普什圖語", ja: "パシュトゥー語", ko: "파슈토어" },
  { code: "ro", native: "Română", en: "Romanian", zhCN: "罗马尼亚语", zhTW: "羅馬尼亞語", ja: "ルーマニア語", ko: "루마니아어" },
  { code: "sa", native: "संस्कृतम्", en: "Sanskrit", zhCN: "梵语", zhTW: "梵語", ja: "サンスクリット語", ko: "산스크리트어" },
  { code: "sd", native: "سنڌي", en: "Sindhi", zhCN: "信德语", zhTW: "信德語", ja: "シンド語", ko: "신디어" },
  { code: "si", native: "සිංහල", en: "Sinhala", zhCN: "僧伽罗语", zhTW: "僧伽羅語", ja: "シンハラ語", ko: "싱할라어" },
  { code: "sk", native: "Slovenčina", en: "Slovak", zhCN: "斯洛伐克语", zhTW: "斯洛伐克語", ja: "スロバキア語", ko: "슬로바키아어" },
  { code: "sl", native: "Slovenščina", en: "Slovenian", zhCN: "斯洛文尼亚语", zhTW: "斯洛維尼亞語", ja: "スロベニア語", ko: "슬로베니아어" },
  { code: "sm", native: "Gagana Samoa", en: "Samoan", zhCN: "萨摩亚语", zhTW: "薩摩亞語", ja: "サモア語", ko: "사모아어" },
  { code: "sn", native: "ChiShona", en: "Shona", zhCN: "修纳语", zhTW: "紹納語", ja: "ショナ語", ko: "쇼나어" },
  { code: "so", native: "Soomaali", en: "Somali", zhCN: "索马里语", zhTW: "索馬里語", ja: "ソマリ語", ko: "소말리아어" },
  { code: "sq", native: "Shqip", en: "Albanian", zhCN: "阿尔巴尼亚语", zhTW: "阿爾巴尼亞語", ja: "アルバニア語", ko: "알바니아어" },
  { code: "sr", native: "Српски", en: "Serbian", zhCN: "塞尔维亚语", zhTW: "塞爾維亞語", ja: "セルビア語", ko: "세르비아어" },
  { code: "sr-Cyrl", native: "Српски (Ћирилица)", en: "Serbian (Cyrillic)", zhCN: "塞尔维亚语（西里尔文）", zhTW: "塞爾維亞語 (西里爾文)", ja: "セルビア語 (キリル文字)", ko: "세르비아어(키릴 문자)" },
  { code: "sr-Latn", native: "Srpski (Latinica)", en: "Serbian (Latin)", zhCN: "塞尔维亚语（拉丁文）", zhTW: "塞爾維亞語 (拉丁文)", ja: "セルビア語 (ラテン文字)", ko: "세르비아어(로마자)" },
  { code: "st", native: "Sesotho", en: "Sesotho", zhCN: "塞索托语", zhTW: "塞索托語", ja: "南部ソト語", ko: "남부 소토어" },
  { code: "su", native: "Basa Sunda", en: "Sundanese", zhCN: "巽他语", zhTW: "巽他語", ja: "スンダ語", ko: "순다어" },
  { code: "sv", native: "Svenska", en: "Swedish", zhCN: "瑞典语", zhTW: "瑞典語", ja: "スウェーデン語", ko: "스웨덴어" },
  { code: "sw", native: "Kiswahili", en: "Swahili", zhCN: "斯瓦希里语", zhTW: "斯瓦希里語", ja: "スワヒリ語", ko: "스와힐리어" },
  { code: "ta", native: "தமிழ்", en: "Tamil", zhCN: "泰米尔语", zhTW: "泰米爾語", ja: "タミル語", ko: "타밀어" },
  { code: "te", native: "తెలుగు", en: "Telugu", zhCN: "泰卢固语", zhTW: "泰盧固語", ja: "テルグ語", ko: "텔루구어" },
  { code: "tg", native: "Тоҷикӣ", en: "Tajik", zhCN: "塔吉克语", zhTW: "塔吉克語", ja: "タジク語", ko: "타지크어" },
  { code: "tlh", native: "tlhIngan Hol", en: "Klingon", zhCN: "克林贡语", zhTW: "克林貢語", ja: "クリンゴン語", ko: "클링온어" },
  { code: "tlh-Qaak", native: "tlhIngan Hol (pIqaD)", en: "Klingon (piqaD)", zhCN: "克林贡语（piqaD）", zhTW: "克林貢語 (piqaD)", ja: "クリンゴン語 (pIqaD)", ko: "클링온어(pIqaD)" },
  { code: "to", native: "lea fakatonga", en: "Tongan", zhCN: "汤加语", zhTW: "東加語", ja: "トンガ語", ko: "통가어" },
  { code: "tr", native: "Türkçe", en: "Turkish", zhCN: "土耳其语", zhTW: "土耳其語", ja: "トルコ語", ko: "터키어" },
  { code: "ty", native: "Reo Tahiti", en: "Tahitian", zhCN: "塔希提语", zhTW: "塔希提語", ja: "タヒチ語", ko: "타히티어" },
  { code: "ug", native: "ئۇيغۇرچە", en: "Uyghur", zhCN: "维吾尔语", zhTW: "維吾爾語", ja: "ウイグル語", ko: "위구르어" },
  { code: "uk", native: "Українська", en: "Ukrainian", zhCN: "乌克兰语", zhTW: "烏克蘭語", ja: "ウクライナ語", ko: "우크라이나어" },
  { code: "uz", native: "Oʻzbek", en: "Uzbek", zhCN: "乌兹别克语", zhTW: "烏茲別克語", ja: "ウズベク語", ko: "우즈베크어" },
  { code: "xh", native: "isiXhosa", en: "Xhosa", zhCN: "班图语", zhTW: "科薩語", ja: "コサ語", ko: "코사어" },
  { code: "yi", native: "ייִדיש", en: "Yiddish", zhCN: "意第绪语", zhTW: "意第緒語", ja: "イディッシュ語", ko: "이디시어" },
  { code: "yo", native: "Èdè Yorùbá", en: "Yoruba", zhCN: "约鲁巴语", zhTW: "約魯巴語", ja: "ヨルバ語", ko: "요루바어" },
  { code: "yua", native: "Màaya T'àan", en: "Yucatec Maya", zhCN: "尤卡坦玛雅语", zhTW: "尤加敦馬雅語", ja: "ユカテコ語", ko: "유카텍 마야어" },
  { code: "zu", native: "isiZulu", en: "Zulu", zhCN: "祖鲁语", zhTW: "祖魯語", ja: "ズールー語", ko: "줄루어" },
  { code: "ur-roman", native: "Roman Urdu", en: "Roman Urdu", zhCN: "罗马乌尔都语", zhTW: "罗马乌爾都語", ja: "ローマ字ウルドゥー語", ko: "로마자 우르두어" },
  { code: "<all>", native: "All Languages", en: "All Languages", zhCN: "所有语言", zhTW: "所有語言", ja: "すべての言語", ko: "모든 언어" },
])
