// Who's riding: names, words and trick names for each rider.
export const RIDERS = {
  maya: { name: 'Maya', up: 'Hike', in: 'Strap in', off: 'step off the board', loot: '🧸 gummy bears', slide: 'Boardslide', fifty: '50-50', grabs: { indy: 'Indy', nose: 'Nose grab', tail: 'Tail grab', method: 'Method' } },
  viktor: { name: 'Viktor', up: 'Skin up', in: 'Click in', off: 'step out of the skis', loot: '🍄 mushrooms', slide: 'Rail slide', fifty: 'Straight slide', grabs: { indy: 'Safety', nose: 'Nose grab', tail: 'Tail grab', method: 'Mute' } },
};
const PAD = { Indy: 'Safety', Method: 'Mute' };
export const label = (who, t) => who === 'viktor' ? PAD[t] || t : t;
// the menu texts are written for Maya on her board; for Viktor the words change with him
const SWAP = [
  ['<b>Indy</b></td><td>rear hand grabs the toe edge between the feet', '<b>Safety</b></td><td>right hand grabs the right ski under the boot'],
  ['front hand to the nose', 'right hand to the tip of the ski'], ['rear hand to the tail', 'right hand to the tail of the ski'],
  ['<b>Method</b></td><td>front hand on the heel edge, board tweaked behind', '<b>Mute</b></td><td>right hand to the left ski, skis crossed'],
  ['land with the board in line with your direction', 'land with the skis in line with your direction'], ['<b>50-50</b>', '<b>Straight slide</b>'], ['with the board along it', 'with the skis along it'],
  ['<b>Boardslide</b>', '<b>Rail slide</b>'], ['drop onto it across the board', 'drop onto it with the skis across'], ['board not in line on touchdown', 'skis not in line on touchdown'],
  ['Maya swings the board across and skids. Each new press takes the other edge: heel side, then toe side.', 'Viktor throws the skis across into a hockey stop. Each new press takes the other side.'],
  ['she unstraps the back foot and kicks along like on a skateboard (up to about 18 km/h). Let go and she straps back in.', 'he pushes with both poles whenever he is slower than 25 km/h.'],
  ['Maya hikes the ridge to the summit', 'Viktor puts skins on his skis and skins up the ridge to the summit'], ['⛰ Hike to Musala', '⛰ Skin up to Musala'],
  ['then strap in and drop', 'then click in and drop'], ['Maya finishes the flip by herself', 'Viktor finishes the flip by himself'], ['she tucks by herself', 'he tucks by himself'], ['in front of her', 'in front of him'], ['steps off the board', 'steps out of the skis'], ['step off the board', 'step out of the skis'], ['strap back in', 'click back in'], [/\bMaya\b/g, 'Viktor'],
];
export function textsFor(who, html) { if (who !== 'viktor') return html; for (const [a, b] of SWAP) html = typeof a === 'string' ? html.split(a).join(b) : html.replace(a, b); return html; }
