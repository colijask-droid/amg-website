// Shared name filter for the game leaderboard. Used by the page (instant feedback)
// and by the Netlify function (the check that actually counts).

const LEET = { "0": "o", "1": "i", "!": "i", "|": "i", "3": "e", "4": "a", "@": "a", "5": "s", "$": "s", "7": "t", "+": "t", "8": "b", "9": "g", "6": "g", "2": "z" };

// Blocked anywhere inside the name, after normalizing.
const ANYWHERE = [
  "fuck", "fuk", "fck", "fuq", "phuck", "shit", "bitch", "biatch", "cunt", "pussy", "puss1", "whore", "slut",
  "bastard", "nigg", "nigga", "niga", "negro", "faggot", "fagot", "retard", "twat", "wank", "porn", "penis", "vagina",
  "dildo", "boob", "tits", "titty", "cocksuck", "dickhead", "asshole", "arsehole", "jackass", "dumbass", "badass",
  "nazi", "hitler", "kkk", "chink", "kike", "tranny", "rapist", "molest", "pedo", "paedo", "cum shot", "cumshot",
  "blowjob", "handjob", "jizz", "semen", "orgasm", "horny", "milf", "anal", "clit", "scrotum", "testicle",
  "motherf", "mofo", "wtf", "stfu", "gtfo", "killyourself", "jihad", "heil", "goddamn", "damnit",
  "prick", "bollock", "wanker", "skank", "hoe", "thot", "sex", "fap", "nude", "naked", "spick", "wetback", "gook",
  "beaner", "raghead", "towelhead", "sandn", "coon", "dyke", "fag",
];

// Blocked only as a whole word, so ordinary names that contain these letters still pass
// (for example "Cassidy", "Hancock", "Grape", "Scunthorpe").
const WHOLE_WORD = ["ass", "arse", "cock", "dick", "cum", "rape", "anus", "tit", "spic", "damn", "hell", "crap", "piss", "poop", "butt", "nut", "nuts", "balls", "ho", "hoes", "hoe", "suck", "sucks", "die", "kill", "gay", "lesbo", "homo", "jew", "slave", "kys"];

// Letters-only words that would otherwise be caught by ANYWHERE.
const ALLOWED = ["cassidy", "classic", "glass", "grass", "pass", "bass", "mass", "brass", "assist", "hancock", "peacock", "sexton", "essex", "sussex", "middlesex", "dickens", "scunthorpe", "shitake", "shiitake", "analyst", "analog", "banal", "canal", "hoey", "hoeft", "shoe", "phoebe", "whoever", "therapist", "titan", "title", "petition", "constitution", "matsui", "cocktail", "cockpit", "snowshoe", "horseshoe", "cumming", "cumberland", "document", "circumstance", "scumble", "kaboom", "nigel", "pedro", "pedometer", "torpedo", "encyclopedia", "speedo", "sextant", "wanka", "skanky", "montenegro", "fukuda", "raccoon", "cocoon", "tycoon", "vandyke", "fagan", "isis"];

function normalize(s) {
  let out = "";
  for (const ch of s.toLowerCase()) out += LEET[ch] ?? ch;
  return out;
}

function squash(s) {
  // letters only, repeated letters collapsed ("fuuuck" -> "fuck")
  return s.replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
}

export const NAME_MAX = 12;

export function checkName(raw) {
  const name = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2) return { ok: false, reason: "Use at least 2 characters." };
  if (name.length > NAME_MAX) return { ok: false, reason: `Keep it to ${NAME_MAX} characters.` };
  if (!/^[A-Za-z0-9 _-]+$/.test(name)) return { ok: false, reason: "Letters, numbers, spaces, - and _ only." };

  const norm = normalize(name);
  const words = norm.split(/[\s_-]+/).filter(Boolean);
  const wordsSquashed = words.map(squash);
  const whole = squash(norm);
  const wholeRaw = norm.replace(/[^a-z]/g, "");

  const blockedWord = (w) => WHOLE_WORD.includes(w);
  if (wordsSquashed.some(blockedWord) || words.some((w) => blockedWord(w.replace(/[^a-z]/g, ""))) || blockedWord(whole)) {
    return { ok: false, reason: "Please pick a different name." };
  }

  // Remove allowed words before scanning for blocked text inside the name.
  let scan = wholeRaw;
  let scanSq = whole;
  for (const a of ALLOWED) {
    scan = scan.split(a).join("_");
    scanSq = scanSq.split(squash(a)).join("_");
  }
  const hit = ANYWHERE.some((b) => {
    const bb = b.replace(/[^a-z]/g, "");
    return scan.includes(bb) || scanSq.includes(squash(bb));
  });
  if (hit) return { ok: false, reason: "Please pick a different name." };

  return { ok: true, name };
}
