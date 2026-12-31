// Who's riding: names, words and trick names for each rider.
export const RIDERS = {
  maya: { name: 'Maya', she: true, mate: 'viktor', up: 'Hike', in: 'Strap in', off: 'step off the board', loot: '🧸 gummy bears', slide: 'Boardslide', fifty: '50-50', grabs: { indy: 'Indy', nose: 'Nose grab', tail: 'Tail grab', method: 'Method' } },
  viktor: { name: 'Viktor', skis: true, mate: 'maya', up: 'Skin up', in: 'Click in', off: 'step out of the skis', loot: '🍄 mushrooms', slide: 'Rail slide', fifty: 'Straight slide', grabs: { indy: 'Safety', nose: 'Nose grab', tail: 'Tail grab', method: 'Mute' } },
  nia: { name: 'Nia', she: true, skis: true, own: true, mate: 'viktor', up: 'Skin up', in: 'Click in', off: 'step out of the skis', loot: '🍬 candies', slide: 'Rail slide', fifty: 'Straight slide', grabs: { indy: 'Safety', nose: 'Nose grab', tail: 'Tail grab', method: 'Mute' } },
  zhelyo: { name: 'Zhelyo', own: true, mate: 'maya', arms: 'easy', size: 1.085, lift: 1.45, up: 'Hike', in: 'Strap in', off: 'step off the board', loot: '🥨 pretzels', slide: 'Boardslide', fifty: '50-50', grabs: { indy: 'Indy', nose: 'Nose grab', tail: 'Tail grab', method: 'Method' } },
};
const PAD = { Indy: 'Safety', Method: 'Mute' };
export const label = (who, t) => RIDERS[who].skis ? PAD[t] || t : t;
// the menu texts are written for Maya on her board; for Viktor the words change with him
const SWAP = [
  ['<b>Indy</b></td><td>rear hand grabs the toe edge between the feet', '<b>Safety</b></td><td>right hand grabs the right ski under the boot'],
  ['front hand to the nose', 'right hand to the tip of the ski'], ['rear hand to the tail', 'right hand to the tail of the ski'],
  ['<b>Method</b></td><td>front hand on the heel edge, board tweaked behind', '<b>Mute</b></td><td>right hand to the left ski, skis crossed'],
  ['land with the board in line with your direction', 'land with the skis in line with your direction'], ['<b>50-50</b>', '<b>Straight slide</b>'], ['with the board along it', 'with the skis along it'],
  ['Let go and the board swings back', 'Let go and the skis swing back'], ['lean on the nose, the tail comes up', 'lean on the tips, the tails come up'], ['lean on the tail, the nose comes up', 'lean on the tails, the tips come up'],
  ['<b>Boardslide</b>', '<b>Rail slide</b>'], ['drop onto it across the board', 'drop onto it with the skis across'], ['board not in line on touchdown', 'skis not in line on touchdown'],
  ['Maya swings the board across and skids. Each new press takes the other edge: heel side, then toe side.', 'Viktor throws the skis across into a hockey stop. Each new press takes the other side.'],
  ['she unstraps the back foot and kicks along like on a skateboard (up to about 18 km/h). Let go and she straps back in.', 'he pushes with both poles whenever he is slower than 25 km/h.'],
  ['Maya hikes the ridge to the summit', 'Viktor puts skins on his skis and skins up the ridge to the summit'], ['⛰ Hike to Musala', '⛰ Skin up to Musala'],
  ['then strap in and drop', 'then click in and drop'], ['Maya finishes the flip by herself', 'Viktor finishes the flip by himself'], ['she tucks by herself', 'he tucks by himself'], ['in front of her', 'in front of him'], ['steps off the board', 'steps out of the skis'], ['step off the board', 'step out of the skis'], ['strap back in', 'click back in'], [/\bMaya\b/g, 'Viktor'],
];
const HE = [[/\bherself\b/g, 'himself'], [/\b(front of|behind|over|to) her\b/g, '$1 him'], [/\bher\b/g, 'his'], [/\bshe\b/g, 'he'], [/\bShe\b/g, 'He']], SHE = [[/\bhimself\b/g, 'herself'], [/\bhim\b/g, 'her'], [/\bhis\b/g, 'her'], [/\bhe\b/g, 'she'], [/\bHe\b/g, 'She']];
export function textsFor(who, html) { const R = RIDERS[who], put = l => { for (const [a, b] of l) html = typeof a === 'string' ? html.split(a).join(b) : html.replace(a, b); };
  if (who === 'maya') return html; if (R.skis) { put(SWAP); if (R.she) put(SHE); } else if (!R.she) put(HE); put([[/\b(Maya|Viktor)\b/g, R.name]]); return html; }
