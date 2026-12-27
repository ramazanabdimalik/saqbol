// Мәтіндегі сілтемелерді тауып, жалған сайтқа ұқсайтын белгілерін іздейді.
// Finds links in a text and looks for signs of a fake site. Nothing is opened or requested.

// Ресми домендер. Осы тізімдегі домен (және оның ішкі домендері) күмәнді деп саналмайды.
export const OFFICIAL_DOMAINS = [
  'kaspi.kz', 'halykbank.kz', 'homebank.kz', 'forte.kz', 'bcc.kz', 'berekebank.kz',
  'eubank.kz', 'bankffin.kz', 'homecredit.kz', 'nationalbank.kz', 'egov.kz', 'gov.kz',
  'enpf.kz', 'antifraud.kz', 'post.kz', 'olx.kz', 'kolesa.kz', 'krisha.kz', 'beeline.kz',
  'kcell.kz', 'activ.kz', 'tele2.kz', 'altel.kz', 'wildberries.ru', 'ozon.ru', 'ozon.kz',
];

// Сервистің өзі шын, бірақ ар жағында кез келген адам отыруы мүмкін.
const CHAT_HOSTS = ['t.me', 'wa.me', 'chat.whatsapp.com', 'instagram.com', 'www.instagram.com'];

// Алаяқтар атын жиі пайдаланатын ұйымдар.
const BRANDS = [
  'kaspi', 'halyk', 'homebank', 'fortebank', 'jusan', 'bereke', 'egov', 'enpf', 'qazpost',
  'kazpost', 'olx', 'kolesa', 'krisha', 'beeline', 'kcell', 'tele2', 'wildberries', 'ozon',
  'whatsapp', 'telegram', 'instagram',
];

const SHORTENERS = [
  'bit.ly', 'clck.ru', 'tinyurl.com', 'goo.su', 'is.gd', 'cutt.ly', 'vk.cc', 'u.to',
  'shorturl.at', 'rb.gy', 't.ly', 'ow.ly',
];

const RISKY_TLDS = [
  'top', 'xyz', 'icu', 'click', 'buzz', 'cyou', 'cfd', 'sbs', 'live', 'site', 'online',
  'shop', 'club', 'vip', 'win', 'bid', 'loan', 'rest', 'monster', 'quest', 'fun', 'space',
];

const BARE_TLDS = [
  'kz', 'ru', 'com', 'net', 'org', 'info', 'io', 'me', 'ly', 'su', 'cc', 'gd', 'gy', 'at',
  'to', 'ws', 'pro', 'app', 'bank', 'link', 'digital', ...RISKY_TLDS,
];

const LINK_RE = new RegExp(
  '(?:https?:\\/\\/[^\\s<>"«»]+)' +
  `|(?:(?<![\\p{L}\\p{N}@._-])(?:[\\p{L}\\p{N}-]+\\.)+(?:${BARE_TLDS.join('|')})(?![\\p{L}\\p{N}-])(?:\\/[^\\s<>"«»]*)?)`,
  'giu',
);

/** @returns {{start:number,end:number,raw:string,host:string}[]} */
export function findLinks(text) {
  const links = [];
  for (const match of text.matchAll(LINK_RE)) {
    const raw = match[0].replace(/[.,!?;:)\]]+$/u, '');
    const rest = raw.replace(/^https?:\/\//iu, '');
    const authority = rest.split(/[/?#]/u)[0];
    const host = authority.split('@').pop().replace(/:\d+$/u, '').toLowerCase();
    if (!host) continue;
    links.push({ start: match.index, end: match.index + raw.length, raw, host, authority });
  }
  return links;
}

export function isOfficial(host) {
  return OFFICIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

/** kaspi -> kaspl, kasp1, kaapi сияқты бір әріптік айырманы табады. */
export function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = row;
  }
  return prev[b.length];
}

function imitatedBrand(host) {
  const parts = host.split(/[.-]/u).slice(0, -1);
  for (const brand of BRANDS) {
    for (const part of parts) {
      if (part.includes(brand)) return brand;
      // Қысқа сөздерде кездейсоқ ұқсастық көп, сондықтан тек 5+ әріп.
      if (brand.length >= 5 && Math.abs(part.length - brand.length) <= 1
          && editDistance(part, brand) === 1) return brand;
    }
  }
  return null;
}

/** Сілтеменің ең маңызды бір белгісін қайтарады немесе null. */
export function judgeLink(link) {
  const { host, authority } = link;
  // https://kaspi.kz@evil.top: браузер @ белгісінен кейінгі сайтты ашады.
  if (authority.includes('@')) return { id: 'link_hidden' };
  if (/^\d{1,3}(\.\d{1,3}){3}$/u.test(host)) return { id: 'link_hidden' };
  if (host.includes('xn--') || (/[a-z]/u.test(host) && /[а-яёәғқңөұүһі]/u.test(host))) {
    return { id: 'link_hidden' };
  }
  if (isOfficial(host)) return null;
  if (CHAT_HOSTS.includes(host)) return { id: 'link_chat' };
  const brand = imitatedBrand(host);
  if (brand) return { id: 'link_fake_brand', brand };
  if (SHORTENERS.includes(host)) return { id: 'link_short' };
  if (RISKY_TLDS.includes(host.split('.').pop())) return { id: 'link_risky' };
  return { id: 'link_unknown' };
}
