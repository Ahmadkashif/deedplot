/** Turns the many ways a deed writes numbers, degrees and directions into one plain form. The deed's own words are kept elsewhere. */
const small: Record<string, number> = { zero: 0, no: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const glyph: Record<string, string> = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6" };
const trim = (n: number) => String(Math.round(n * 1e6) / 1e6);
const W = Object.keys(small).filter((w) => w !== "no").join("|");
const run = new RegExp(`\\b(?:${W})(?:(?:[\\s-]+and[\\s-]+|[\\s,-]+)(?:${W}|hundred|thousand|hundredths?|tenths?|(?:a |one[ -])?half|(?:a |one[ -]|three[ -])?(?:quarters?|fourths?)|(?:one|two)[ -]thirds?))*\\b`, "gi");

function sayNumber(phrase: string): string {
  // "nine hundred seven and sixty-four hundredths", "one and a half"
  let s = phrase.toLowerCase().replace(/[-,]/g, " ").replace(/\s+/g, " ").trim(), extra = 0;
  const alone = s.match(/^(one|two|three) (half|quarters?|fourths?)$/); if (alone) return trim(small[alone[1]] / (alone[2] === "half" ? 2 : 4));
  const part = s.match(/^([a-z ]+?) (tenths?|hundredths?)$/); if (part && !/ and /.test(s)) return trim(whole(part[1]) / (part[2].startsWith("t") ? 10 : 100));
  const cut = (re: RegExp, f: (m: RegExpMatchArray) => number) => { const m = s.match(re); if (m) { extra += f(m); s = s.slice(0, m.index).replace(/ ?(and)?$/, "").trim(); } };
  cut(/(?:and )(?:a |one )?half$/, () => 0.5); cut(/(?:and )(?:a |one )?(?:quarter|fourth)$/, () => 0.25); cut(/(?:and )three (?:quarters|fourths)$/, () => 0.75); cut(/(?:and )one third$/, () => 1 / 3); cut(/(?:and )two thirds$/, () => 2 / 3);
  cut(/\band ((?:(?!\band\b)[a-z ])+?) hundredths?$/, (m) => whole(m[1]) / 100); cut(/\band ((?:(?!\band\b)[a-z ])+?) tenths?$/, (m) => whole(m[1]) / 10);
  return trim(whole(s) + extra);
}
/** "Lot number twenty-eight fifty-eight chains" holds two numbers, not one. Nobody says a small number and then a bigger one without "hundred" or "and". */
function inTwo(phrase: string): string[] {
  const bits = phrase.split(/([\s,-]+)/), out = [""]; let before = 0;
  for (const w of bits) { const n = small[w.toLowerCase()] ?? 0; if (n && before && (before < 20 || n >= 10)) out.push(""); out[out.length - 1] += w; if (!/^[\s,-]+$/.test(w)) before = n; }
  return out.map((x) => x.replace(/[\s,-]+$/, ""));
}
function whole(s: string) { let total = 0, part = 0; for (const w of s.split(" ")) { if (w === "hundred") part = (part || 1) * 100; else if (w === "thousand") { total += (part || 1) * 1000; part = 0; } else part += small[w] ?? 0; } return total + part; }

export function plain(text: string): string {
  let t = text.replace(/\b(?:hud?n?dred|fundred|bundred|hunderd|hundrd|hundered|huudred|hundrcd)\b(?: \[sic\])?/gi, "hundred").replace(/[\u00a0\s•]+/g, " ").replace(/\btbe\b/g, "the").replace(/(?<=\d ?)[I1|]ks\b/g, "lks").replace(/[’‘`´′]/g, "'").replace(/[“”″]/g, '"').replace(/''/g, '"').replace(/[–—−]/g, "-").replace(/º|˚|\bdegs?\b\.?|\bdegrees?\b/gi, "°").replace(/° ?'(?= )/g, "°").replace(/[½¼¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚]/g, (c) => ` ${glyph[c]}`);
  t = t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(one|two|three|four|five|six|seven|eight|nine)\b/gi, "$1-$2").replace(/(?<=\d ?(?:°|'|")) ?- ?(?=\d)/g, " ").replace(/\b(\d+) (\d)-(\d)(?= ?°)/g, "$1 $2/$3");
  t = t.replace(/\bone[- ]half of\b/gi, "half of").replace(/\b(\d+) ?- ?(?=\d\/\d)/g, "$1 ").replace(/(° ?\d{1,2}) ?\/ ?(?=(?:E|W|East|West)\b)/gi, "$1' ").replace(/ -\((?=\d)/g, " (").replace(run, (m) => inTwo(m).map(sayNumber).join(" ")).replace(/\bno °/gi, "0 °");
  t = t.replace(/\bminutes?\b|\bmins?\b\.?/gi, "'").replace(/(\d) *\b(?:seconds?|secs?)\b\.?/gi, '$1"');
  t = t.replace(/(\d+)\s+(\d{1,2})\s*\/\s*(\d{1,2})(?!\d)/g, (_, a, b, c) => trim(Number(a) + Number(b) / Number(c))).replace(/(\d+) (?:and|&) (\d)\/(\d)(?!\d)/g, (_, a, b, c) => trim(Number(a) + Number(b) / Number(c)));
  // "534 7-10 varas", "29 83-100 rods", "71 and one fourth links"
  t = t.replace(/\b(\d+)[ -](\d{1,2})[-\/ ](10|100)\b(?= ?[a-z()])/gi, (m, a, b, c) => (Number(b) < Number(c) ? trim(Number(a) + Number(b) / Number(c)) : m)).replace(/\b(\d+) and (0?\.\d+)\b/g, (_, a, b) => trim(Number(a) + Number(b)));
  t = t.replace(/\b(\d+) (?:and )?(\d{1,2}) ?\/ ?100\b/g, (_, a, b) => trim(Number(a) + Number(b) / 100));
  t = t.replace(/\b(\d+(?:\.\d+)?) (rods?|poles?|perches|chains?|varas?|feet|foot) (?:and )?0(\.\d+) of an? (?:rod|pole|perch|chain|vara|foot)\b/gi, (m, a, u, b) => (a.includes(".") ? m : `${a}${b} ${u}`));
  t = t.replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/° ?[,-]? ?(?:and )?(?=\d)/g, "° ").replace(/(\d) ?' ?(?:and|,) ?(?=\d+(?:\.\d+)? ?")/g, "$1' ");
  // Directions. "Northerly" stays as it is, because it is not a bearing.
  t = t.replace(/\bnorth\b/gi, "N").replace(/\bsouth\b/gi, "S").replace(/\beast\b/gi, "E").replace(/\bwest\b/gi, "W").replace(/\b([NSEW])\.(?=\d)/g, "$1 ").replace(/\b([NSEW])\.(?=[\s,;(-]|$)/g, "$1").replace(/\b([NS]) (?:about|approximately) (?=\d[\d.]* ?(?:°[^;,]{0,14})?[EW]\b)/g, "$1 ").replace(/\b([ns])\.? ?(?=\d+(?:\.\d+)? ?(?:°|'|[ew]\b))/g, (_, c) => c.toUpperCase());
  t = t.replace(/\b([NS]) ?, ?(?=\d[\d.]* ?(?:°[^;NSEW]{0,24}?)?[EW]\b)/g, "$1 ");
  // "N12-30-15E", the way field crews write it. A figure over 59 is not minutes, so it stays unread.
  t = t.replace(/\b([NS]) ?(\d{1,2})-([0-5]?\d)(?:-([0-5]?\d(?:\.\d+)?))? ?([EW])\b/gi, (_, a, d, m, x, b) => `${a.toUpperCase()} ${d}° ${m}' ${x ? `${x}" ` : ""}${b.toUpperCase()}`);
  return t.replace(/\s+/g, " ").trim();
}
