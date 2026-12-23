const REGIONAL_INDICATOR_MIN = 0x1f1e6;
const REGIONAL_INDICATOR_MAX = 0x1f1ff;
const ASCII_ALPHA_START = 0x41;
const FLAG_EMOJI_RE = /[\u{1F1E6}-\u{1F1FF}]{2}/gu;
// v1.0.30 第五轮：英格兰/苏格兰/威尔士旗是黑旗+标签字符序列
// （U+1F3F4 + gbeng/gbsct/gbwls 标签 + U+E007F 取消符），没有区域
// 指示符，此前解析不出、节点归 UN 桶地图不点亮；统一归 GB。
const SUBDIVISION_FLAG_RE = /\u{1F3F4}([\u{E0061}-\u{E007A}]+)\u{E007F}/u;
const ISO_CODE_RE = /\b[A-Z]{2}\b/g;

const ISO_3166_ALPHA2 = new Set(
  (
    "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
    "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET EU FI FJ FK FM " +
    "FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT " +
    "JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN " +
    "MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT " +
    "PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL " +
    "TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
  ).split(" "),
);

// v1.0.36 第十轮：地区文本统一归一化——小写、去重音符号（Türkiye→
// turkiye、Côte d’Ivoire→cote d ivoire）、& 转 and、标点转空格
// （U.S.A.→u s a、刚果（金）→刚果 金）。别名表与输入走同一套归一化，
// Intl 生成的全量国家名才能与用户写法对上。
function normalizeRegionText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\u3400-\u9fff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const REGION_ALIASES: Record<string, string> = {
  argentina: "AR",
  america: "US",
  australia: "AU",
  austria: "AT",
  belgium: "BE",
  brazil: "BR",
  britain: "GB",
  canada: "CA",
  chile: "CL",
  china: "CN",
  cn: "CN",
  denmark: "DK",
  de: "DE",
  deutschland: "DE",
  europa: "EU",
  europe: "EU",
  france: "FR",
  germany: "DE",
  hk: "HK",
  hongkong: "HK",
  "hong kong": "HK",
  india: "IN",
  indonesia: "ID",
  ireland: "IE",
  israel: "IL",
  italy: "IT",
  japan: "JP",
  korea: "KR",
  malaysia: "MY",
  mexico: "MX",
  netherlands: "NL",
  norway: "NO",
  philippines: "PH",
  poland: "PL",
  portugal: "PT",
  russia: "RU",
  singapore: "SG",
  spain: "ES",
  sweden: "SE",
  switzerland: "CH",
  taiwan: "TW",
  thailand: "TH",
  turkey: "TR",
  // v1.0.31 第六轮：补常见 VPS 国家英文名（此前只有十几个，地区写
  // 「Ukraine」「New Zealand」等时地图不点亮、胶囊归 UN）。
  ukraine: "UA",
  "new zealand": "NZ",
  "czech republic": "CZ",
  czechia: "CZ",
  finland: "FI",
  estonia: "EE",
  latvia: "LV",
  lithuania: "LT",
  luxembourg: "LU",
  iceland: "IS",
  greece: "GR",
  romania: "RO",
  bulgaria: "BG",
  croatia: "HR",
  hungary: "HU",
  slovakia: "SK",
  slovenia: "SI",
  serbia: "RS",
  belarus: "BY",
  moldova: "MD",
  albania: "AL",
  montenegro: "ME",
  "north macedonia": "MK",
  macedonia: "MK",
  bosnia: "BA",
  malta: "MT",
  cyprus: "CY",
  "saudi arabia": "SA",
  qatar: "QA",
  bahrain: "BH",
  kuwait: "KW",
  oman: "OM",
  jordan: "JO",
  lebanon: "LB",
  egypt: "EG",
  "south africa": "ZA",
  nigeria: "NG",
  kenya: "KE",
  morocco: "MA",
  algeria: "DZ",
  tunisia: "TN",
  peru: "PE",
  colombia: "CO",
  ecuador: "EC",
  uruguay: "UY",
  paraguay: "PY",
  bolivia: "BO",
  venezuela: "VE",
  panama: "PA",
  "costa rica": "CR",
  guatemala: "GT",
  "dominican republic": "DO",
  "puerto rico": "PR",
  jamaica: "JM",
  cuba: "CU",
  kazakhstan: "KZ",
  uzbekistan: "UZ",
  georgia: "GE",
  armenia: "AM",
  azerbaijan: "AZ",
  mongolia: "MN",
  nepal: "NP",
  bangladesh: "BD",
  "sri lanka": "LK",
  pakistan: "PK",
  myanmar: "MM",
  cambodia: "KH",
  laos: "LA",
  brunei: "BN",
  mauritius: "MU",
  seychelles: "SC",
  maldives: "MV",
  bhutan: "BT",
  fiji: "FJ",
  guam: "GU",
  "north korea": "KP",
  "south korea": "KR",
  uk: "GB",
  uae: "AE",
  "united arab emirates": "AE",
  unitedkingdom: "GB",
  unitedstates: "US",
  us: "US",
  usa: "US",
  vietnam: "VN",
  阿根廷: "AR",
  奥地利: "AT",
  奧地利: "AT",
  比利时: "BE",
  比利時: "BE",
  巴西: "BR",
  中国: "CN",
  中國: "CN",
  台湾: "TW",
  台灣: "TW",
  香港: "HK",
  澳门: "MO",
  澳門: "MO",
  日本: "JP",
  韩国: "KR",
  韓國: "KR",
  新加坡: "SG",
  印度: "IN",
  印尼: "ID",
  印度尼西亚: "ID",
  印度尼西亞: "ID",
  马来西亚: "MY",
  馬來西亞: "MY",
  美国: "US",
  美國: "US",
  英国: "GB",
  英國: "GB",
  德国: "DE",
  德國: "DE",
  法国: "FR",
  法國: "FR",
  加拿大: "CA",
  澳大利亚: "AU",
  澳大利亞: "AU",
  澳洲: "AU",
  荷兰: "NL",
  荷蘭: "NL",
  爱尔兰: "IE",
  愛爾蘭: "IE",
  意大利: "IT",
  西班牙: "ES",
  葡萄牙: "PT",
  瑞典: "SE",
  瑞士: "CH",
  挪威: "NO",
  丹麦: "DK",
  丹麥: "DK",
  波兰: "PL",
  波蘭: "PL",
  俄罗斯: "RU",
  俄羅斯: "RU",
  土耳其: "TR",
  泰国: "TH",
  泰國: "TH",
  越南: "VN",
  菲律宾: "PH",
  菲律賓: "PH",
  墨西哥: "MX",
  智利: "CL",
  以色列: "IL",
  阿联酋: "AE",
  阿聯酋: "AE",
  欧洲: "EU",
  歐洲: "EU",
  // v1.0.31 第六轮：补常见 VPS 国家中文名（乌克兰/新西兰等此前无别名，
  // 地区只写中文名时地图不点亮）。含城市后缀的串靠下方子串匹配命中。
  乌克兰: "UA",
  烏克蘭: "UA",
  新西兰: "NZ",
  新西蘭: "NZ",
  捷克: "CZ",
  芬兰: "FI",
  芬蘭: "FI",
  爱沙尼亚: "EE",
  愛沙尼亞: "EE",
  拉脱维亚: "LV",
  拉脫維亞: "LV",
  立陶宛: "LT",
  卢森堡: "LU",
  盧森堡: "LU",
  冰岛: "IS",
  冰島: "IS",
  希腊: "GR",
  希臘: "GR",
  罗马尼亚: "RO",
  羅馬尼亞: "RO",
  保加利亚: "BG",
  保加利亞: "BG",
  克罗地亚: "HR",
  克羅地亞: "HR",
  匈牙利: "HU",
  斯洛伐克: "SK",
  斯洛文尼亚: "SI",
  斯洛文尼亞: "SI",
  塞尔维亚: "RS",
  塞爾維亞: "RS",
  白俄罗斯: "BY",
  白俄羅斯: "BY",
  摩尔多瓦: "MD",
  摩爾多瓦: "MD",
  阿尔巴尼亚: "AL",
  阿爾巴尼亞: "AL",
  黑山: "ME",
  北马其顿: "MK",
  北馬其頓: "MK",
  波黑: "BA",
  波黑共和国: "BA",
  马耳他: "MT",
  馬耳他: "MT",
  塞浦路斯: "CY",
  沙特: "SA",
  沙特阿拉伯: "SA",
  卡塔尔: "QA",
  卡塔爾: "QA",
  巴林: "BH",
  科威特: "KW",
  阿曼: "OM",
  约旦: "JO",
  約旦: "JO",
  黎巴嫩: "LB",
  埃及: "EG",
  南非: "ZA",
  尼日利亚: "NG",
  尼日利亞: "NG",
  肯尼亚: "KE",
  肯尼亞: "KE",
  摩洛哥: "MA",
  阿尔及利亚: "DZ",
  阿爾及利亞: "DZ",
  突尼斯: "TN",
  秘鲁: "PE",
  秘魯: "PE",
  哥伦比亚: "CO",
  哥倫比亞: "CO",
  厄瓜多尔: "EC",
  厄瓜多爾: "EC",
  乌拉圭: "UY",
  烏拉圭: "UY",
  巴拉圭: "PY",
  玻利维亚: "BO",
  玻利維亞: "BO",
  委内瑞拉: "VE",
  委內瑞拉: "VE",
  巴拿马: "PA",
  巴拿馬: "PA",
  哥斯达黎加: "CR",
  哥斯達黎加: "CR",
  危地马拉: "GT",
  危地馬拉: "GT",
  多米尼加: "DO",
  波多黎各: "PR",
  牙买加: "JM",
  牙買加: "JM",
  古巴: "CU",
  哈萨克斯坦: "KZ",
  哈薩克斯坦: "KZ",
  乌兹别克斯坦: "UZ",
  烏茲別克斯坦: "UZ",
  格鲁吉亚: "GE",
  格魯吉亞: "GE",
  亚美尼亚: "AM",
  亞美尼亞: "AM",
  阿塞拜疆: "AZ",
  蒙古: "MN",
  尼泊尔: "NP",
  尼泊爾: "NP",
  孟加拉: "BD",
  孟加拉国: "BD",
  斯里兰卡: "LK",
  斯里蘭卡: "LK",
  巴基斯坦: "PK",
  缅甸: "MM",
  緬甸: "MM",
  柬埔寨: "KH",
  老挝: "LA",
  老撾: "LA",
  文莱: "BN",
  文萊: "BN",
  毛里求斯: "MU",
  塞舌尔: "SC",
  塞舌爾: "SC",
  马尔代夫: "MV",
  馬爾代夫: "MV",
  不丹: "BT",
  斐济: "FJ",
  斐濟: "FJ",
  关岛: "GU",
  關島: "GU",
  朝鲜: "KP",
  朝鮮: "KP",
  北韩: "KP",
  北韓: "KP",
  南韩: "KR",
  南韓: "KR",
  // v1.0.36 第十轮：Intl 全量国家名之外的常用写法——英伦四地归 GB
  // （Northern Ireland 此前被 ireland 子串误判成 IE，England/Scotland/
  // Wales 此前归 UN）、澳门英文 Macao/Macau、欧盟、刚果金/布简称、
  // 点分缩写 U.S.A./U.K.（归一化后为 u s a / u k）。
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "northern ireland": "GB",
  macao: "MO",
  macau: "MO",
  holland: "NL",
  burma: "MM",
  "east timor": "TL",
  "russian federation": "RU",
  "european union": "EU",
  "dr congo": "CD",
  "democratic republic of the congo": "CD",
  "republic of the congo": "CG",
  "u s a": "US",
  "u s": "US",
  "u k": "GB",
  欧盟: "EU",
  中非: "CF",
  刚果金: "CD",
  刚果布: "CG",
  刚果民主共和国: "CD",
  刚果共和国: "CG",
  南极: "AQ",
};

// v1.0.32 第七轮：常见 ISO alpha-3 代码——地区写「JPN/HKG/DEU」或
// 机房命名「sgp-1」此前认不出，地图不点亮、胶囊归 UN。只收常见
// VPS 国家/地区，大写嵌入串或小写整串/带分隔符时才认，不扫普通英文词。
const ISO_ALPHA3: Record<string, string> = {
  USA: "US", GBR: "GB", DEU: "DE", FRA: "FR", JPN: "JP", KOR: "KR", PRK: "KP",
  HKG: "HK", TWN: "TW", MAC: "MO", SGP: "SG", AUS: "AU", NZL: "NZ", CAN: "CA",
  NLD: "NL", CHE: "CH", SWE: "SE", NOR: "NO", DNK: "DK", FIN: "FI", POL: "PL",
  ESP: "ES", ITA: "IT", PRT: "PT", IRL: "IE", BEL: "BE", AUT: "AT", CZE: "CZ",
  SVK: "SK", HUN: "HU", ROU: "RO", BGR: "BG", HRV: "HR", SRB: "RS", SVN: "SI",
  EST: "EE", LVA: "LV", LTU: "LT", LUX: "LU", ISL: "IS", GRC: "GR", UKR: "UA",
  RUS: "RU", TUR: "TR", ISR: "IL", ARE: "AE", SAU: "SA", QAT: "QA", BHR: "BH",
  KWT: "KW", OMN: "OM", JOR: "JO", LBN: "LB", EGY: "EG", ZAF: "ZA", NGA: "NG",
  KEN: "KE", MAR: "MA", DZA: "DZ", TUN: "TN", IND: "IN", IDN: "ID", MYS: "MY",
  THA: "TH", VNM: "VN", PHL: "PH", CHN: "CN", BRA: "BR", MEX: "MX", ARG: "AR",
  CHL: "CL", PER: "PE", COL: "CO", ECU: "EC", URY: "UY", PRY: "PY", BOL: "BO",
  VEN: "VE", PAN: "PA", CRI: "CR", GTM: "GT", DOM: "DO", PRI: "PR", JAM: "JM",
  CUB: "CU", KAZ: "KZ", UZB: "UZ", GEO: "GE", ARM: "AM", AZE: "AZ", MNG: "MN",
  NPL: "NP", BGD: "BD", LKA: "LK", PAK: "PK", MMR: "MM", KHM: "KH", LAO: "LA",
  BRN: "BN", MUS: "MU", SYC: "SC", MDV: "MV", BTN: "BT", FJI: "FJ", GUM: "GU",
  ALB: "AL", MNE: "ME", MKD: "MK", BIH: "BA", MLT: "MT", CYP: "CY",
};

// v1.0.33 第九轮：常见云厂商区域代码——地区直接写 AWS「ap-northeast-1」/
// GCP「asia-northeast1」/ Oracle「eu-frankfurt-1」/ Azure「japaneast」时
// 此前全归 UN、地图不点亮（eu-west-1 还会被小写代码规则误判成 EU，
// 实际在爱尔兰）。键为归一化串（连字符/下划线已转空格），按整词边界
// 匹配，长键优先；城市名单独出现仍不猜（server in Frankfurt 保持 null）。
// East Asia / West Europe 等分写短语有通用读法，只认连写代码 eastasia/
// westeurope，分写仍走国家别名（West Europe 归 EU 不猜荷兰）。
const CLOUD_REGION_ALIASES: Record<string, string> = {
  // AWS
  "ap northeast 1": "JP", "ap northeast 2": "KR", "ap northeast 3": "JP",
  "ap southeast 1": "SG", "ap southeast 2": "AU", "ap southeast 3": "ID",
  "ap southeast 4": "AU", "ap southeast 5": "MY", "ap southeast 6": "NZ",
  "ap southeast 7": "TH", "ap south 1": "IN", "ap south 2": "IN",
  "ap east 1": "HK", "ap east 2": "TW",
  "eu west 1": "IE", "eu west 2": "GB", "eu west 3": "FR",
  "eu central 1": "DE", "eu central 2": "CH", "eu north 1": "SE",
  "eu south 1": "IT", "eu south 2": "ES",
  "me south 1": "BH", "me central 1": "AE", "af south 1": "ZA",
  "sa east 1": "BR", "ca central 1": "CA", "ca west 1": "CA",
  "il central 1": "IL", "mx central 1": "MX",
  "us gov east 1": "US", "us gov west 1": "US",
  // GCP
  "asia northeast1": "JP", "asia northeast2": "JP", "asia northeast3": "KR",
  "asia east1": "TW", "asia east2": "HK",
  "asia southeast1": "SG", "asia southeast2": "ID",
  "asia south1": "IN", "asia south2": "IN",
  "australia southeast1": "AU", "australia southeast2": "AU",
  "europe west1": "BE", "europe west2": "GB", "europe west3": "DE",
  "europe west4": "NL", "europe west6": "CH", "europe west8": "IT",
  "europe west9": "FR", "europe west10": "DE", "europe west12": "IT",
  "europe north1": "FI", "europe north2": "SE", "europe central2": "PL",
  "europe southwest1": "ES",
  "northamerica northeast1": "CA", "northamerica northeast2": "CA",
  "northamerica south1": "MX",
  "southamerica east1": "BR", "southamerica west1": "CL",
  "me west1": "IL", "me central1": "QA", "me central2": "SA",
  "africa south1": "ZA",
  // v1.0.36 第十轮：GCP 美国区此前整表漏掉（us-central1/us-east1 等
  // 归 UN），Azure australiacentral2 同补。
  "us central1": "US", "us east1": "US", "us east4": "US", "us east5": "US",
  "us west1": "US", "us west2": "US", "us west3": "US", "us west4": "US",
  "us south1": "US", australiacentral2: "AU",
  // Oracle
  "ap tokyo 1": "JP", "ap osaka 1": "JP", "ap seoul 1": "KR",
  "ap chuncheon 1": "KR", "ap sydney 1": "AU", "ap melbourne 1": "AU",
  "ap mumbai 1": "IN", "ap hyderabad 1": "IN",
  "ap singapore 1": "SG", "ap singapore 2": "SG",
  "ap batam 1": "ID", "ap kulai 1": "MY",
  "eu frankfurt 1": "DE", "eu zurich 1": "CH", "eu amsterdam 1": "NL",
  "eu paris 1": "FR", "eu marseille 1": "FR", "eu milan 1": "IT",
  "eu madrid 1": "ES", "eu madrid 3": "ES", "eu stockholm 1": "SE",
  "eu jovanovac 1": "RS", "uk london 1": "GB", "uk cardiff 1": "GB",
  "us ashburn 1": "US", "us phoenix 1": "US", "us chicago 1": "US",
  "us sanjose 1": "US", "us saltlake 2": "US",
  "ca toronto 1": "CA", "ca montreal 1": "CA",
  "sa saopaulo 1": "BR", "sa vinhedo 1": "BR", "sa santiago 1": "CL",
  "sa bogota 1": "CO", "sa valparaiso 1": "CL",
  "me dubai 1": "AE", "me abudhabi 1": "AE",
  "me jeddah 1": "SA", "me riyadh 1": "SA",
  "af johannesburg 1": "ZA", "il jerusalem 1": "IL",
  "mx queretaro 1": "MX", "mx monterrey 1": "MX",
  // Azure（连写与分写两种）
  eastasia: "HK", southeastasia: "SG", japaneast: "JP", japanwest: "JP",
  koreacentral: "KR", koreasouth: "KR",
  australiaeast: "AU", australiasoutheast: "AU", australiacentral: "AU",
  canadacentral: "CA", canadaeast: "CA",
  brazilsouth: "BR", brazilsoutheast: "BR",
  southafricanorth: "ZA", southafricawest: "ZA",
  uaenorth: "AE", uaecentral: "AE", qatarcentral: "QA", israelcentral: "IL",
  swedencentral: "SE", swedensouth: "SE", norwayeast: "NO", norwaywest: "NO",
  switzerlandnorth: "CH", switzerlandwest: "CH",
  germanywestcentral: "DE", germanynorth: "DE",
  francecentral: "FR", francesouth: "FR", uksouth: "GB", ukwest: "GB",
  westeurope: "NL", northeurope: "IE", polandcentral: "PL",
  italynorth: "IT", spaincentral: "ES",
  centralindia: "IN", southindia: "IN", westindia: "IN",
  indonesiacentral: "ID", malaysiawest: "MY", newzealandnorth: "NZ",
  chilecentral: "CL", mexicocentral: "MX",
  eastus: "US", eastus2: "US", westus: "US", westus2: "US", westus3: "US",
  centralus: "US", northcentralus: "US", southcentralus: "US", westcentralus: "US",
  "japan east": "JP",
  "korea central": "KR", "australia east": "AU", "canada central": "CA",
  "brazil south": "BR", "south africa north": "ZA",
  "germany west central": "DE", "france central": "FR",
  "switzerland north": "CH", "sweden central": "SE", "norway east": "NO",
  "poland central": "PL", "italy north": "IT", "spain central": "ES",
  "central india": "IN", "south india": "IN", "qatar central": "QA",
  "israel central": "IL", "new zealand north": "NZ",
  "chile central": "CL", "mexico central": "MX",
  "uk south": "GB",
  "east us": "US", "west us": "US", "central us": "US",
};

const CLOUD_REGION_ENTRIES = Object.entries(CLOUD_REGION_ALIASES).sort(
  ([a], [b]) => b.length - a.length,
);

function matchCloudRegion(normalized: string): string | null {
  for (const [key, code] of CLOUD_REGION_ENTRIES) {
    // v1.0.36 第十轮：可用区后缀字母（AWS ap-northeast-1a/eu-west-1a、
    // GCP asia-east1a）此前让整串匹配失败，还会被下方小写代码规则
    // 误判前缀——eu-west-1a 归 EU（实际爱尔兰）、me-south-1a 归 ME
    // 黑山（实际巴林）、af-south-1a 归 AF、sa-east-1a 归 SA。
    // 数字结尾的区域键允许紧跟一个可用区字母再接边界。
    const azSuffix = /\d$/.test(key) ? "(?:[a-z](?=[^a-z0-9]|$))?" : "";
    if (new RegExp(`(^|[^a-z0-9])${key.replace(/ /g, "\\s+")}${azSuffix}([^a-z0-9]|$)`).test(normalized)) {
      return code;
    }
  }
  return null;
}

function countryCodeFromFlagEmoji(input: string): string | null {
  const chars = Array.from(input);
  if (chars.length !== 2) return null;

  const first = chars[0].codePointAt(0) ?? 0;
  const second = chars[1].codePointAt(0) ?? 0;
  const valid =
    first >= REGIONAL_INDICATOR_MIN &&
    first <= REGIONAL_INDICATOR_MAX &&
    second >= REGIONAL_INDICATOR_MIN &&
    second <= REGIONAL_INDICATOR_MAX;

  if (!valid) return null;

  return String.fromCodePoint(
    first - REGIONAL_INDICATOR_MIN + ASCII_ALPHA_START,
    second - REGIONAL_INDICATOR_MIN + ASCII_ALPHA_START,
  );
}

// v1.0.36 第十轮：全量国家名别名由 Intl 生成（简体/繁体/英文三套，
// 覆盖全部 ISO 地区）——此前手工表只收常见 VPS 国家，地区写「伊朗/
// 坦桑尼亚/科索沃/Chad/Kosovo/Iran」等全归 UN、地图不点亮。手工别名
// 覆盖同名生成项（常用写法优先）；环境不支持 Intl 时退回手工表。
function intlRegionAliases(): Record<string, string> {
  const aliases: Record<string, string> = {};
  try {
    for (const locale of ["zh-CN", "zh-Hant", "en"]) {
      const display = new Intl.DisplayNames([locale], { type: "region" });
      for (const code of ISO_3166_ALPHA2) {
        const key = normalizeRegionText(display.of(code) ?? "");
        if (key && !(key in aliases)) aliases[key] = code;
      }
    }
  } catch {
    // Intl 不可用时只用手工别名表。
  }
  return aliases;
}

const ALL_REGION_ALIASES: Record<string, string> = {
  ...intlRegionAliases(),
  ...REGION_ALIASES,
};

// v1.0.31 第六轮：别名子串匹配表（见 getCountryCodeFromRegion 内注释）。
// 预排序：长别名优先，同长港/澳/台优先于中国（中国香港→HK）。
// v1.0.36 第十轮：英文别名的词边界正则预编译——别名表扩到七百余项后，
// 每次解析逐项 new RegExp 会让每台节点的地区判定明显变慢。
const ALIAS_ENTRIES = Object.entries(ALL_REGION_ALIASES)
  .sort(([a, codeA], [b, codeB]) => {
    if (b.length !== a.length) return b.length - a.length;
    const rank = (code: string) => (code === "HK" || code === "MO" || code === "TW" ? 0 : code === "CN" ? 2 : 1);
    return rank(codeA) - rank(codeB);
  })
  .map(([alias, code]) => ({
    alias,
    code,
    // 英文别名按词边界匹配；两字母代码别名（us/de/hk 等）只在整串
    // 精确匹配时认，子串阶段跳过，免得普通英文词误判。
    regex:
      /^[a-z ]+$/.test(alias) && alias.length > 2
        ? new RegExp(`\\b${alias.replace(/ /g, "\\s+")}\\b`)
        : null,
  }));

function matchAliasInText(normalized: string): string | null {
  // 内蒙古是国内地区，不被「蒙古」子串误判成蒙古国。
  if (normalized.includes("内蒙古") || normalized.includes("内蒙")) return "CN";
  for (const { alias, code, regex } of ALIAS_ENTRIES) {
    if (regex) {
      if (regex.test(normalized)) return code;
    } else if (!/^[a-z ]+$/.test(alias) && normalized.includes(alias)) {
      return code;
    }
  }
  return null;
}

export function getCountryCodeFromRegion(region: string | null | undefined): string | null {
  const raw = region?.trim();
  if (!raw) return null;

  const subdivision = raw.match(SUBDIVISION_FLAG_RE)?.[1];
  if (subdivision) {
    const tag = [...subdivision]
      .map((ch) => String.fromCodePoint((ch.codePointAt(0) ?? 0) - 0xe0000))
      .join("");
    if (tag === "gbeng" || tag === "gbsct" || tag === "gbwls") return "GB";
  }

  // Doraemon 定制 v1.0.30 追加：旗帜代码也要校验——🇺🇳/🇽🇽 等非 ISO
  // 组合此前原样返回，地区胶囊多出 UN/XX 怪桶、地图也不点亮；无效归 UN。
  // v1.0.32 第八轮：无效旗帜不再短路——「🇺🇳 日本」此前直接归 UN，
  // 后面的国家名根本没机会解析；多个旗帜取第一个有效的，无效的
  // 跳过继续走别名/代码解析（🇺🇳 单独仍归 UN）。
  for (const match of raw.matchAll(FLAG_EMOJI_RE)) {
    const code = countryCodeFromFlagEmoji(match[0]);
    if (code && ISO_3166_ALPHA2.has(code)) return code;
  }

  const normalized = normalizeRegionText(raw);
  const aliased = ALL_REGION_ALIASES[normalized] ?? ALL_REGION_ALIASES[normalized.replace(/\s+/g, "")];
  if (aliased) return aliased;

  // v1.0.33 第九轮：云区域代码比国家别名更具体，先于子串别名判定
  // （west europe 实际在荷兰、eu-west-1 在爱尔兰，不能被 europe/EU 抢）。
  const cloudRegion = matchCloudRegion(normalized);
  if (cloudRegion) return cloudRegion;

  // v1.0.31 第六轮：地区常写成「国家+城市」（日本东京 / 美国洛杉矶 /
  // Japan Tokyo / Germany Frankfurt），此前只认整串别名，这类串全归 UN、
  // 地图不点亮。中文别名按子串匹配（最长优先，印度尼西亚不被印度抢；
  // 同长时港/澳/台优先于中国，如「中国香港」归 HK）；英文别名按词边界
  // 匹配（Indiana 不误判印度、Japanese 不误判日本）。
  const aliasHit = matchAliasInText(normalized);
  if (aliasHit) return aliasHit;

  const upper = raw.toUpperCase();
  const resolveToken = (token: string) => (token === "UK" ? "GB" : token);
  const isValidToken = (token: string) =>
    token === "UK" || ISO_3166_ALPHA2.has(token);

  const whole = upper.match(/^[A-Z]{2}$/)?.[0];
  if (whole && isValidToken(whole)) return resolveToken(whole);

  for (const match of raw.matchAll(ISO_CODE_RE)) {
    const token = match[0];
    if (isValidToken(token)) return resolveToken(token);
  }

  // v1.0.31 第六轮：小写代码带编号/方位后缀（sg-1、us-west、eu-central-1
  // 这类机房命名）此前认不出。只认「代码-数字」或「代码-方位词」，
  // 不扫普通小写词（my-server / in frankfurt 不误判 MY/IN）。
  const lowerToken = raw
    .toLowerCase()
    .match(/(?:^|[\s/_-])([a-z]{2})[-_](?:\d|west|east|central|north|south|northeast|northwest|southeast|southwest)\b/)?.[1]
    ?.toUpperCase();
  if (lowerToken && isValidToken(lowerToken)) return resolveToken(lowerToken);

  // v1.0.32 第七轮：alpha-3 代码（JPN/HKG/DEU 大写嵌入、jpn 整串、
  // sgp-1 带分隔符）与两字母代码直接带编号（SG1/hk01/node-us2）——
  // 都是常见机房命名，此前全归 UN。编号式要求代码后紧跟数字且
  // 前后是串首/分隔符，不误判普通英文词（my-server 仍为 null）。
  const alpha3Upper = raw.match(/\b[A-Z]{3}\b/g)?.find((token) => ISO_ALPHA3[token]);
  if (alpha3Upper) return ISO_ALPHA3[alpha3Upper];
  // v1.0.32 第八轮：alpha-3 直接带编号（SGP1/sgp01/node-jpn2）——
  // 两字母带编号第七轮已认，三字母此前漏掉，机房命名 SGP1 归 UN。
  const alpha3Digit = raw
    .match(/(?:^|[\s/_-])([A-Za-z]{3})\d+(?=$|[\s/_-])/)?.[1]
    ?.toUpperCase();
  if (alpha3Digit && ISO_ALPHA3[alpha3Digit]) return ISO_ALPHA3[alpha3Digit];
  const alpha3Lower = raw
    .toLowerCase()
    .match(/(?:^|[\s/_-])([a-z]{3})(?=$|[\s/_-]\d|[-_]\d)/)?.[1]
    ?.toUpperCase();
  if (alpha3Lower && ISO_ALPHA3[alpha3Lower]) return ISO_ALPHA3[alpha3Lower];
  const digitToken = raw
    .match(/(?:^|[\s/_-])([A-Za-z]{2})\d+(?=$|[\s/_-])/)?.[1]
    ?.toUpperCase();
  if (digitToken && isValidToken(digitToken)) return resolveToken(digitToken);

  return null;
}

export function getDisplayRegionCode(region: string | null | undefined) {
  return getCountryCodeFromRegion(region) ?? "UN";
}
