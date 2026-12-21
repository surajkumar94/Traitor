import type { EventKind, Role } from '../game/types';

/**
 * Strips emojis and noisy symbols so TTS pronounces player names cleanly.
 */
export function speakableName(raw: string | null | undefined): string {
  if (!raw) return 'ek player';
  const cleaned = raw
    .replace(/[\p{Extended_Pictographic}\p{Symbol}]/gu, '')
    .replace(/[_@#*^~`|<>[\]{}!?.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : 'ek player';
}

/**
 * Shuffle-bag picker so the same joke never repeats until the whole deck is played.
 */
export class ScriptDeck {
  private bags = new Map<string, number[]>();

  pick(key: string, lines: readonly string[]): string {
    if (lines.length === 0) return '';
    if (lines.length === 1) return lines[0]!;
    let bag = this.bags.get(key);
    if (!bag || bag.length === 0) {
      bag = lines.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j]!, bag[i]!];
      }
      this.bags.set(key, bag);
    }
    const idx = bag.pop()!;
    return lines[idx]!;
  }

  reset(): void {
    this.bags.clear();
  }
}

export const TEST_LINES = [
  'Namaste doston! Main hoon aapka Traitor narrator. Aaj raat kisi ka game over hone wala hai... tayyar ho?',
  'Hello sabko! Speaker full volume pe rakho, kyunki ab jhoot aur dhoke ka khel shuru hone wala hai!',
];

export const REVEAL_LINES = [
  'Swagat hai doston! Apne phone pe wax seal dabake apna secret role dekho. Kisi ko mat dikhana, pakde jaoge!',
  'Game shuru! Sab log apne phone pe role check karo aur ready dabao. Poker face on rakhna!',
];

export const EVENT_LINES: Record<EventKind, string[]> = {
  blackout: [
    'Arre light chali gayi! Blackout round hai. Aaj koi vote out hua toh pata nahi chalega ki traitor tha ya innocent!',
  ],
  doubleVoteRound: [
    'Aaj mood khatarnaak hai! Two Voted Out round. Sabse zyaada votes wale do log ek saath ghar jayenge!',
  ],
  silence: [
    'Vow of Silence! Pehle tees second koi ek shabd nahi bolega. Sirf aankhein aur chehre dekho!',
  ],
  fastVote: [
    'Snap Judgement! Koi discussion nahi milega. Sirf das second mein vote daalo. Dil ki suno ya dosti todo!',
  ],
  anonymousMessage: [
    'Chhupi hui chhithi! Kisi ek lucky player ke paas anonymous message bhejne ka mauka hai. Dekhte hain kya aag lagti hai!',
  ],
};

export const NIGHT_CLOSE_LINES = [
  'Raat ho gayi hai. Sab log apni aankhein band kar lo... bilkul cheating nahi!',
  'Andhera cha gaya hai doston. Sab log apni aankhein band kar lo. No peeking!',
  'Lights off! Sab log apni aankhein band kar lo... kisi ko jhaankte dekha toh traitor maana jayega!',
];

export const NIGHT_TRAITORS_OPEN_LINES = [
  'Traitors... chupke se apni aankhein kholo. Apna shikaar chuno, aur sab log aapas mein agree karo!',
  'Ab traitors ki baari. Aankhein kholo aur decide karo aaj kiska game over karna hai!',
  'Traitors, apni aankhein kholo. Phone pe apna target lock karo. Shhh... koi awaz mat karna!',
];

export const NIGHT_WAKE_LINES = [
  'Traitors, apni aankhein band kar lo. Teen, do, ek... sab log apni aankhein kholo! Subah ho gayi hai!',
  'Sab ka kaam khatam. Traitors, aankhein band! Aur ab... sab log aankhein kholo! Good morning doston!',
  'Raat beet gayi. Traitors, phones neeche aur aankhein band. Chalo, sab log apni aankhein kholo!',
];

/**
 * Gender-neutral funny Hinglish kill stories so they sound natural for every player name.
 */
export const KILL_STORY_LINES = [
  'Raat ko {victim} aaram se Maggi bana rahe the, par traitors ne bina masala daale game over kar diya. RIP {victim}!',
  'Traitors ne {victim} ki zindagi ka Wi-Fi hi kaat diya! Sorry {victim}, ab aap out ho.',
  '{victim} ke saath raat ko bhaari scam ho gaya! Chai mein cheeni ki jagah seedha Game Over daal diya. {victim} ab bahar hain.',
  '{victim} ko laga sab dost hain... par traitors ne beech raat mein hi group se remove kar diya! Bye bye {victim}!',
  'Badi khabar! {victim} ki charging cable aur game life dono ek saath gayab! {victim} ko traitors ne khatam kar diya.',
  'Raat ko {victim} bindaas reels scroll kar rahe the, tabhi traitors ne permanent swipe left maar diya. {victim} is out!',
  '{victim} ke saath wahi hua jo diet ke baad raat 2 baje hota hai... traitors ne seedha lapet liya! RIP {victim}.',
  'Khaamosh! {victim} ab sirf bhatakti aatma banke game dekhenge. Traitors ne raat ko unka kaam tamaam kar diya!',
  'Traitors ne {victim} ko ek special offer diya tha — zero rupaye mein Game Over! Aur {victim} ne accept kar liya.',
  'Sooraj ugte hi pata chala ki {victim} ab is mehfil mein nahi rahe! Traitors ne bina bill diye kaam nipta diya.',
  '{victim} ne itni achhi acting ki thi ki traitors ko jalan ho gayi... aur raat ko hi out kar diya!',
  'Alert! {victim} ke phone ka battery nahi, kismat low ho gayi. Traitors ne seedha shut down kar diya!',
  'Kisi ne {victim} ke muh pe takiya rakha aur bola — good night, forever! {victim} ab bahar hain.',
  '{victim} ko traitors ne biryani ka laalach diya... aur khud hi khaa gaye! Game over for {victim}.',
  'Doston, ek minute ka maun. {victim} ko traitors ne chupchaap Ctrl Alt Delete maar diya!',
  'Aaj subah ki breaking news: {victim} ka account traitors ne permanently suspend kar diya hai. Appeal rejected!',
  '{victim} ne socha tha aaj bach jayenge, par traitors ne full Bollywood style mein entry maar ke game over kar diya!',
  'Afsos ke saath batana pad raha hai ki {victim} ab hamare beech zinda nahi hain. Traitors ne kaafi clean shot maara!',
];

export const SHIELD_SAVE_LINES = [
  'Traitors ne full planning se attack kiya tha, par bhai kisi ne shield laga rakhi thi! Aaj subah koi nahi mara.',
  'Plot twist! Raat ko hamla toh hua, par shield ke aage traitors ki ek na chali. Sab log zinda hain!',
  'Traitors ka plan flop ho gaya! Kisi genius ne shield use karke jaan bacha li. No death tonight!',
];

export const SPLIT_NIGHT_LINES = [
  'Had ho gayi! Traitors aapas mein hi lad pade, kisko maarna hai decide hi nahi kar paaye! Aaj sab safe hain.',
  'Breaking news: traitors confused hain! Alag-alag target chun liya, isliye koi attack nahi hua. Sab zinda hain!',
];

export const QUIET_NIGHT_LINES = [
  'Aaj raat bilkul shaant rahi. Lagta hai traitors bhi so gaye! Koi nahi mara.',
];

export const DAY_START_LINES = [
  'Chalo discussion shuru! Aapke paas {time} hain. Dekhte hain kaun jhoot bol raha hai!',
  'Ab behas ka waqt hai! {time} hain aapke paas. Ek doosre ke chehre padho aur traitor pakdo!',
];

export const DAY_MANUAL_LINES = [
  'Discussion shuru doston! Koi timer nahi hai — aaram se jhoot pakdo, jab ready ho tab vote shuru karenge.',
];

export const SILENCE_END_LINES = [
  'Silence khatam! Ab bol sakte ho doston. Shuru ho jao!',
];

export const DAY_HALFWAY_LINES = [
  'Aadha time nikal gaya hai doston! Kisi pe shak hua ya sab innocent lag rahe hain?',
];

export const DAY_LAST_MINUTE_LINES = [
  'Sirf ek minute bacha hai! Jaldi decide karo, warna voting mein confusion hoga.',
];

export const DAY_LAST_30_LINES = [
  'Aakhri tees second! Naam final karo doston, voting khulne wali hai!',
];

export const VOTE_START_WAIT_LINES = [
  'Discussion khatam! Ab voting shuru. Sab log apne phone pe vote daalo... sabka vote aane tak main intezaar kar raha hoon.',
  'Time up! Phone uthao aur vote daalo. Kisi pe daya nahi! Jab tak sab vote na kar dein, main yahin wait kar raha hoon.',
];

export const VOTE_START_TIMED_LINES = [
  'Discussion khatam! Voting shuru ho gayi hai. Jaldi se apne phone pe vote lock karo!',
  'Time up! Ab faisle ki ghadi hai. Apne phone pe traitor ko vote out karo!',
];

export const VOTE_NO_VOTES_LINES = [
  'Kamaal ho gaya! Kisi ne vote hi nahi daala. Sab dost ban gaye lagta hai! Koi out nahi hua.',
];

export const VOTE_TIE_LINES = [
  'Vote tie ho gaya! Table bilkul confuse hai. Isliye aaj koi bahar nahi jayega.',
  'Tie! Dono taraf barabar votes pade. Faisla cancel, sab safe hain!',
];

export const VOTE_SKIP_LINES = [
  'Wah kya daya hai! Table ne decide kiya ki kisi ko out nahi karna. Traitors andar hi andar muskura rahe honge!',
];

export function verdictLine(
  names: string[],
  roles: (Role | null)[],
  rolesHidden: boolean,
  deck: ScriptDeck,
): string {
  if (names.length === 0) return '';
  if (names.length === 1) {
    const name = speakableName(names[0]);
    const role = roles[0];
    if (rolesHidden || role === null) {
      return deck.pick('verdictHidden', [
        `Faisla aa gaya! ${name} ko table ne bahar bhej diya. Par blackout ki wajah se pata nahi chala ki ye traitor the ya innocent!`,
      ]);
    }
    if (role === 'traitor') {
      return deck.pick('verdictTraitor', [
        `Kya baat hai sher logon! ${name} ko vote out kiya... aur woh sach mein ek traitor tha! Shaabash!`,
        `Bhaari mistake ho gayi traitors se! ${name} pakde gaye — aur woh traitor hi nikle!`,
        `Boom! Ek traitor gaya! ${name} ko sabne milke dhar daboch liya!`,
      ]);
    }
    return deck.pick('verdictInnocent', [
      `Arre yaar, kya kar diya! ${name} ko bahar bhej diya... par woh toh bechara innocent tha!`,
      `Oho! Wrong shot! ${name} innocent nikle. Traitors party kar rahe honge ab!`,
      `Ek aur galti! ${name} innocent the... aur ab woh bahar hain. Better luck next round!`,
    ]);
  }

  const cleanNames = names.map(speakableName).join(' aur ');
  if (rolesHidden) {
    return `Double knockout! ${cleanNames} dono bahar ho gaye. Blackout ki wajah se dono ka role secret hi rahega!`;
  }
  const traitorCount = roles.filter((r) => r === 'traitor').length;
  if (traitorCount === 2) {
    return `Maza aa gaya! ${cleanNames} dono out... aur dono hi traitors nikle! Historic shot!`;
  }
  if (traitorCount === 1) {
    return `${cleanNames} dono out ho gaye! Ek traitor pakda gaya, par ek innocent ki bhi bali chadh gayi.`;
  }
  return `Oh bhai! ${cleanNames} dono out ho gaye... aur dono hi innocent the! Kya khel rahe ho yaar!`;
}

export const INNOCENT_WIN_LINES = [
  'Khel khatam! Saare traitors pakde gaye! Innocents jeet gaye doston, taaliiyan!',
  'Victory! Jhoot haara aur sach jeeta. Innocents ne game apne naam kar liya!',
];

export const TRAITOR_WIN_LINES = [
  'Game over! Traitors ne sabko bewakoof bana diya. Traitors jeet gaye doston!',
  'Dhoka jeet gaya! Traitors ab table pe raaj kar rahe hain. Kya khiladi nikle yaar!',
];

export function formatMinutesText(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  if (totalSec % 60 === 0) {
    const min = totalSec / 60;
    return min === 1 ? 'ek minute' : `${min} minute`;
  }
  return `${totalSec} second`;
}
