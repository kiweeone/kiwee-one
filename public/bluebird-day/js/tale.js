// The reindeer in the yard of Tsarska Bistritsa. Come close and he tells the story of the place, in English or Bulgarian.
// Facts checked against: Samokov History Museum (chronology), BNR, Wikipedia (EN/BG), vestnikstroitel.bg, photomoments.bg, hotelela.com (Simeon II on the mule lift).
import * as THREE from 'three';
import { voxels } from './extras.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TALE = [
  { shot: 'two', en: ['Welcome', 'The storyteller', 'Hello, traveller! You found the yard of Tsarska Bistritsa. Yes, I am a reindeer. No, there are no wild reindeer in Rila. I came one Christmas and stayed for the stories. Nice scarf, right? A snowboarder left it.'],
    bg: ['Добре дошли', 'Разказвачът', 'Здравей, пътнико! Намери двора на Царска Бистрица. Да, аз съм северен елен. Не, в Рила диви северни елени няма. Дойдох една Коледа и останах заради историите. Хубав шал, нали? Една сноубордистка го забрави.'] },
  { shot: 'musala', en: ['1889', 'A prince climbs Musala', 'In 1889 the young Prince Ferdinand climbed Musala with a local hunter, Hristo Markov. He fell in love with this forest. Back then the place was called Chamkoria, which is Turkish for pine forest.'],
    bg: ['1889', 'Един княз изкачва Мусала', 'През 1889 г. младият княз Фердинанд изкачва Мусала с местния ловец Христо Марков. Влюбва се в тази гора. Тогава мястото се казва Чамкория, на турски „борова гора“.'] },
  { shot: 'palace', en: ['1898 – 1914', 'The hunting palace', 'The first wing was ready in 1898, the rest by 1914. Masters from Tryavna, Samokov and Koprivshtitsa carved the wooden ceilings. One room is a ship’s cabin. Some say the captain gave it to Ferdinand, others say he won it at poker.'],
    bg: ['1898 – 1914', 'Ловният дворец', 'Първото крило е готово през 1898 г., а останалото до 1914 г. Дървените тавани са резбовани от майстори от Трявна, Самоков и Копривщица. Една от стаите е корабна каюта. Едни казват, че капитанът я подарил на Фердинанд, други, че той я спечелил на покер.'] },
  { shot: 'power', en: ['1912', 'Light from the river', 'See the small house in the forest? It is a hydroelectric power station with a Siemens generator from 1912. The river gives it 170 kilowatts. It lit the palace and brought electric light to Chamkoria. More than a century later, it still runs.'],
    bg: ['1912', 'Светлина от реката', 'Виждаш ли малката къща в гората? Това е водноелектрическа централа с генератор на „Сименс“ от 1912 г. Реката ѝ дава 170 киловата. Тя осветява двореца и носи електричество на Чамкория. Повече от век по-късно още работи.'] },
  { shot: 'flag', en: ['1918', 'Tsar Boris III', 'Boris was Ferdinand’s eldest son. He became tsar in October 1918, aged 24, after Bulgaria lost the war and his father gave up the throne. He loved to ski in these mountains. He could drive a locomotive too: in 1937 he took the controls of a steam express in Britain.'],
    bg: ['1918', 'Цар Борис III', 'Борис е най-големият син на Фердинанд. Става цар през октомври 1918 г., на 24 години, след като България губи войната и баща му се отказва от престола. Обича да кара ски в тези планини. Може да кара и локомотив: през 1937 г. управлява парен експрес във Великобритания.'] },
  { shot: 'mule', en: ['1930', 'The first lift had four legs', 'The first downhill race here was in 1930. The skiers walked up to Sitnyakovo, had lunch together and raced down through the forest. And the lift? Boris’s son Simeon remembers a rope and a mule. Three or four people held on, and up they went.'],
    bg: ['1930', 'Първият лифт имал четири крака', 'Първото състезание по спускане тук е през 1930 г. Скиорите се качват пеша до Ситняково, обядват заедно и се спускат през гората. А лифтът? Симеон, синът на Борис, си спомня въже и муле. Хващали се трима-четирима и така се изкачвали.'] },
  { shot: 'gondola', en: ['1969 – 1980', 'Then came the real lifts', 'From 1969 a single chairlift went up to Sitnyakovo. On 19 December 1980 the gondola to Yastrebets opened, almost five kilometres long. Its cabins still fly over this forest. As far as I know, nobody ever thanked the mule.'],
    bg: ['1969 – 1980', 'После идват истинските лифтове', 'От 1969 г. едноседалков лифт се качва до Ситняково. На 19 декември 1980 г. е открит кабинковият лифт до Ястребец, дълъг почти пет километра. Кабинките му и днес летят над тази гора. Доколкото знам, на мулето никой не е благодарил.'] },
  { shot: 'dusk', sad: true, en: ['August 1943', 'The last summer', 'In August 1943 Boris climbed Musala one last time and came back to this house. Here his children, Maria Louisa and little Simeon, saw him alive for the last time. On 28 August he died in Sofia, aged 49. The official cause was his heart. Many suspected poison, but nobody has proved it.'],
    bg: ['Август 1943', 'Последното лято', 'През август 1943 г. Борис изкачва Мусала за последен път и се връща в тази къща. Тук децата му, Мария Луиза и малкият Симеон, го виждат жив за последен път. На 28 август той умира в София, на 49 години. Официалната причина е сърцето. Мнозина подозират отрова, но никой не го е доказал.'] },
  { shot: 'two', en: ['Today', 'And now?', 'After the war the state took the palace. Later it went back to Boris’s children, and in 2020 the highest court settled the long dispute in their favour. In real life you can visit it on some days. Go in quietly, look up at the ceilings, and tell them the reindeer says hello.'],
    bg: ['Днес', 'А сега?', 'След войната държавата взема двореца. По-късно той се връща при децата на Борис, а през 2020 г. върховният съд решава дългия спор в тяхна полза. Истинският дворец може да се посети в някои дни. Влез тихо, погледни нагоре към таваните и кажи, че еленът праща поздрави.'] },
];
for (const c of TALE) c.bg = c.bg.map(s => s.replace(/(\d) (г\.)/g, '$1\u00a0$2'));
const UI = { en: { next: 'Go on', end: 'Thank you, reindeer!', src: 'Sources: Samokov History Museum, BNR, Wikipedia' }, bg: { next: 'Разказвай', end: 'Благодаря ти, елене!', src: 'Източници: Исторически музей Самоков, БНР, Уикипедия' } };

const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
const E = (cx, cy, cz, rx, ry, rz) => (x, y, z) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1;
const seg = (a, b, r) => (x, y, z) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L, 0, 1); return (x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2 <= r * r; };
function deerModel() {
  const g = new THREE.Group(), vs = .06, furs = ['#8a6a4c', '#7e6045', '#947355', '#866549'], fur = (x, y, z) => furs[(hash(x, y, z) * 4) | 0], pale = (x, y, z) => hash(x, y, z) > .5 ? '#ece4d6' : '#dfd4c2';
  const body = new THREE.Group(); body.position.y = 1.08; g.add(body);
  const torso = E(0, 0, -.05, .29, .3, .66), chest = E(0, .03, .42, .27, .32, .3);
  body.add(voxels((x, y, z) => torso(x, y, z) || chest(x, y, z), [-.36, .36, -.36, .42, -.78, .78], vs, (x, y, z) => y < -.18 || z < -.58 ? pale(x, y, z) : fur(x, y, z)));
  body.add(voxels(E(0, .12, -.74, .06, .11, .06), [-.12, .12, 0, .3, -.84, -.62], vs, pale));
  const neck = new THREE.Group(); neck.position.set(0, .16, .54); body.add(neck);                         // white mane down the front
  neck.add(voxels((x, y, z) => seg([0, -.1, -.02], [0, .5, .26], .16 + Math.max(0, .1 - y * .16))(x, y, z), [-.3, .3, -.3, .6, -.3, .54], vs, (x, y, z) => z > .02 + y * .42 ? pale(x, y, z) : fur(x, y, z)));
  const head = new THREE.Group(); head.position.set(0, .56, .32); neck.add(head);
  const skull = E(0, .02, 0, .15, .16, .19), muz = seg([0, -.02, .1], [0, -.09, .36], .09);
  head.add(voxels((x, y, z) => skull(x, y, z) || muz(x, y, z), [-.2, .2, -.22, .22, -.22, .5], vs, (x, y, z) => z > .38 ? '#2a211b' : z > .24 ? pale(x, y, z) : y > -.02 && y < .08 && Math.abs(x) > .1 && z > .03 && z < .12 ? '#14100d' : fur(x, y, z)));
  const jaw = new THREE.Group(); jaw.position.set(0, -.1, .08); jaw.add(voxels(seg([0, -.02, .02], [0, -.05, .22], .05), [-.1, .1, -.12, .06, -.06, .3], vs, pale)); head.add(jaw);
  const ears = []; for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .13, .1, -.06); e.add(voxels(seg([0, 0, 0], [s * .2, .06, -.04], .05), [-.3, .3, -.08, .16, -.14, .1], vs, (x, y, z) => Math.abs(x) > .06 && z > -.03 ? '#e6cdb6' : fur(x, y, z))); head.add(e); ears.push(e); }
  // antlers: a long beam that sweeps back and then forward, with tines, a palm at the top and a brow tine over the nose
  const horn = (x, y, z) => hash(x, y, z) > .4 ? '#d8c19c' : '#c7ad84', V = .045;
  for (const s of [-1, 1]) { const P = [[.07, .14, -.05], [.2, .34, -.2], [.36, .62, -.3], [.44, .9, -.2], [.4, 1.12, 0], [.32, 1.26, .16]].map(p => [p[0] * s, p[1], p[2]]), f = []; for (let i = 1; i < P.length; i++) f.push(seg(P[i - 1], P[i], .036));
    for (const [a, b] of [[P[0], [s * .06, .26, .24]], [[s * .06, .26, .24], [s * .03, .36, .32]], [P[1], [s * .3, .42, .06]], [[s * .3, .42, .06], [s * .3, .56, .14]], [P[2], [s * .5, .66, -.46]], [P[3], [s * .58, 1.04, -.28]], [P[3], [s * .56, 1.06, -.06]], [P[4], [s * .52, 1.28, .02]], [P[4], [s * .36, 1.36, -.02]]]) f.push(seg(a, b, .03));
    head.add(voxels((x, y, z) => f.some(q => q(x, y, z)), s > 0 ? [0, .66, .1, 1.44, -.52, .4] : [-.66, 0, .1, 1.44, -.52, .4], V, horn)); }
  const legs = []; for (const [x, z] of [[-.17, .42], [.17, .42], [-.17, -.46], [.17, -.46]]) { const p = new THREE.Group(); p.position.set(x, 1, z); g.add(p);
    p.add(voxels((a, b, c) => b <= .06 && b > -1 && a * a + c * c <= (b > -.4 ? .115 + b * .1 : .062) ** 2 || (b <= -.9 && b > -1.0 && Math.abs(a) < .075 && c > -.08 && c < .11), [-.18, .18, -1, .06, -.18, .18], vs, (a, b, c) => b < -.88 ? '#241c17' : b < -.5 ? '#5f4835' : fur(a + x, b, c + z))); legs.push(p); }
  // Maya's old scarf, teal and cream
  const wool = (a) => ['#0f6d6c', '#efe7d2'][((a * 9) | 0) & 1], sc = new THREE.Group(); sc.position.set(0, .16, .1); neck.add(sc); sc.rotation.x = .42;
  sc.add(voxels((x, y, z) => { const r = Math.hypot(x, z * .95); return r > .19 && r < .285 && Math.abs(y) < .085; }, [-.3, .3, -.1, .1, -.3, .3], vs, (x, y, z) => wool((Math.atan2(z, x) + Math.PI) * 1.2)));
  const tail = new THREE.Group(); tail.position.set(.12, -.04, .27); tail.add(voxels((x, y, z) => Math.abs(x) < .075 && Math.abs(z) < .035 && y < 0 && y > -.5, [-.1, .1, -.5, 0, -.04, .04], .05, (x, y, z) => wool(-y))); sc.add(tail);
  g.userData = { body, neck, head, jaw, ears, legs, tail }; return g;
}
// 1930: a mule, a rope and three skiers in wool caps
function muleLift() {
  const g = new THREE.Group(), vs = .08, furs = ['#6b5546', '#5f4b3d', '#75604f'], fur = (x, y, z) => furs[(hash(x, y, z) * 3) | 0], M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .85 }), box = (p, w, h, d, x, y, z, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const mule = new THREE.Group(); g.add(mule); const torso = E(0, 1.12, 0, .3, .3, .66);
  mule.add(voxels((x, y, z) => torso(x, y, z) || seg([0, 1.25, .5], [0, 1.72, .86], .15)(x, y, z) || seg([0, 1.74, .86], [0, 1.52, 1.2], .12)(x, y, z) || seg([-.09, 1.84, .8], [-.13, 2.14, .74], .05)(x, y, z) || seg([.09, 1.84, .8], [.13, 2.14, .74], .05)(x, y, z) || seg([0, 1.2, -.62], [0, .7, -.78], .05)(x, y, z), [-.36, .36, .6, 2.2, -.9, 1.36], vs, (x, y, z) => z > 1.12 ? '#cdbba6' : (y > 1.72 && z < .82 && Math.abs(x) < .06) || (z < -.66 && y < .9) ? '#2c211a' : z > .1 && z < .28 && y > .9 ? '#8c2f24' : fur(x, y, z)));
  const legs = []; for (const [x, z] of [[-.17, .42], [.17, .42], [-.17, -.44], [.17, -.44]]) { const p = new THREE.Group(); p.position.set(x, .98, z); box(p, .13, .98, .14, 0, -.49, 0, '#5a4739'); box(p, .15, .12, .18, 0, -.92, .01, '#211913'); mule.add(p); legs.push(p); }
  const rope = box(g, .035, .035, 7.6, 0, 1.02, -4.2, '#c9a86a'), men = [];
  [['#7b2d26', '#e8dfc8'], ['#2f4a63', '#c23b2e'], ['#4c5b36', '#d9a441']].forEach(([coat, cap], i) => { const m = new THREE.Group(); m.position.set(i % 2 ? -.34 : .34, 0, -3 - i * 2.05); const c = new THREE.Group(); m.add(c);
    for (const s of [-1, 1]) { box(m, .09, .04, 2.1, s * .13, .03, .1, '#a9743c'); box(m, .09, .1, .1, s * .13, .08, 1.14, '#a9743c').rotation.x = -.7; box(c, .15, .75, .18, s * .13, .45, 0, '#3a3530'); box(c, .12, .12, .3, s * .13, .11, .03, '#2a1f17'); }
    box(c, .46, .62, .28, 0, 1.12, .02, coat); box(c, .24, .26, .24, 0, 1.58, .04, '#e2b591'); box(c, .28, .14, .28, 0, 1.74, .03, cap); box(c, .1, .1, .1, 0, 1.86, .03, cap); box(c, .3, .1, .27, 0, 1.44, .04, cap);
    for (const s of [-1, 1]) { const a = box(c, .12, .13, .62, s * .22 * (i % 2 ? -1 : 1) * -1 * .6 + (i % 2 ? .1 : -.1), 1.14, .34, coat); a.rotation.x = .12; } c.rotation.x = -.12; g.add(m); men.push(c); });
  g.userData = { mule, legs, rope, men }; return g;
}

export function makeTale({ T, world, scene, mobile, trees, lifts }) {
  const at = (x, z, u = 0) => new V3(x, T.heightAt(x, z) + u, z), deer = deerModel(), HOME = at(1209, -3486); deer.position.copy(HOME); scene.add(deer);
  const run = world.runs.find(r => r.id === 'palace_path').pts, near = (x, z) => { let b = 1e9, k = 0; run.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < b) { b = d; k = i; } }); return k; };
  const pk = run[near(HOME.x, HOME.z)], REST = Math.atan2(pk[0] - HOME.x, pk[2] + 26 - HOME.z); deer.rotation.y = REST;
  const mule = muleLift(); mule.visible = false; scene.add(mule); let bub = null;
  const bubble = l => { const cv = document.createElement('canvas'); cv.width = 560; cv.height = 210; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 8, 544, 146, 36); g.fill(); g.stroke(); g.beginPath(); g.moveTo(244, 151); g.lineTo(280, 202); g.lineTo(314, 151); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(246, 144, 66, 12); g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 42px Inter, sans-serif'; l.forEach((q, i) => g.fillText(q, 280, 82 + (i - (l.length - 1) / 2) * 50, 510)); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tex = { call: bubble(['Psst! Come closer', 'I know all the stories']), slow: bubble(['Slow down!', 'Stories need time']), bye: bubble(['Come back any time', 'Ела пак!']) };
  bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.call, transparent: true, depthWrite: false, depthTest: false })); bub.renderOrder = 9; bub.scale.set(2.9, 1.09, 1); bub.center.set(.5, 0); bub.visible = false; scene.add(bub);
  const st = { on: false, i: 0, t: 0, told: false, left: true, bye: 0, h0: 0, T: 0 }; let lang = 'en'; try { lang = localStorage.getItem('bbd-tale') || (/^bg/i.test(navigator.language || '') ? 'bg' : 'en'); } catch (_) {}
  const $ = id => document.getElementById(id), o = { st, deer, get lang() { return lang; }, HOME };
  function paint() { const c = TALE[st.i], [y, h, p] = c[lang], u = UI[lang], last = st.i === TALE.length - 1; $('tale').lang = lang; $('tale').classList.toggle('last', last); $('taY').textContent = y; $('taH').textContent = h; $('taP').textContent = p; $('taS').textContent = last ? u.src : ''; $('taN').innerHTML = `${last ? u.end : u.next}<span>→</span>`; $('taB').style.visibility = st.i ? '' : 'hidden'; $('taD').innerHTML = TALE.map((_, i) => `<i class="${i <= st.i ? 'on' : ''}"></i>`).join(''); for (const b of document.querySelectorAll('#taL button')) b.setAttribute('aria-pressed', String(b.dataset.l === lang)); }
  o.go = d => { if (!st.on) return; const n = st.i + d; if (n < 0) return; if (n >= TALE.length) { o.end(true); return; } st.i = n; st.t = 0; st.fresh = true; paint(); o.onStep && o.onStep(n); };
  o.setLang = l => { lang = l; try { localStorage.setItem('bbd-tale', l); } catch (_) {} paint(); };
  o.start = S => { st.on = true; st.i = 0; st.t = 0; st.fresh = true; st.left = false; const F = new V3(HOME.x - S.pos.x, 0, HOME.z - S.pos.z), L = F.length() || 1; F.divideScalar(L); if (L < 2.9 || L > 4.2) { const k = clamp(L, 2.9, 4.2); S.pos.x = HOME.x - F.x * k; S.pos.z = HOME.z - F.z * k; } S.pos.y = T.heightAt(S.pos.x, S.pos.z);
    S.vel.set(0, 0, 0); S.edge = 0; S.brake = 0; S.charge = 0; S.pm = null; S.air = false; S.switch = false; S.mode = 'wave'; S.still = true; S.h = Math.atan2(-F.z, F.x); st.F = F; bub.visible = false; paint(); document.body.classList.add('tale'); $('tale').classList.add('on'); };
  o.end = done => { if (!st.on) return; st.on = false; st.told = true; mule.visible = false; document.body.classList.remove('tale'); $('tale').classList.remove('on'); st.bye = 6; o.onEnd && o.onEnd(done); };
  o.reset = () => { if (st.on) o.end(false); st.told = false; st.left = true; st.bye = 0; };
  // which way to ride on: down the hidden path
  o.exitH = p => { const k = Math.min(run.length - 3, near(p.x, p.z)); return Math.atan2(run[k + 2][0] - p.x, run[k + 2][2] - p.z); };
  const yaw = (a, w, k) => { let d = w - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };
  o.update = (dt, t, S) => { const u = deer.userData, dx = S.pos.x - HOME.x, dz = S.pos.z - HOME.z, d = Math.hypot(dx, dz), sp = Math.hypot(S.vel.x, S.vel.z); deer.visible = d < 420 || st.on; if (!deer.visible) { bub.visible = false; return null; }
    const talk = st.on && st.t < 7.5 ? 1 : 0, sad = st.on && TALE[st.i].sad ? 1 : 0; st.T += dt; const w = d < 60 ? Math.atan2(dx, dz) : REST;
    const bw = st.on ? w : yaw(REST, w, .35); deer.rotation.y = yaw(deer.rotation.y, bw, Math.min(1, dt * 2)); let l = w - deer.rotation.y; l = Math.atan2(Math.sin(l), Math.cos(l)); st.l = (st.l || 0) + (clamp(l, -.9, .9) - (st.l || 0)) * Math.min(1, dt * 3); st.s = (st.s || 0) + (sad - (st.s || 0)) * Math.min(1, dt * 1.6);
    u.body.position.y = 1.08 + Math.sin(t * 1.5) * .008; u.neck.rotation.set(st.s * .5 + Math.sin(t * .8) * .02, st.l * .45, 0); u.head.rotation.set(.1 + st.s * .3 + talk * Math.sin(t * 5.2) * .035 + Math.sin(t * 1.1) * .02, st.l * .5 + talk * Math.sin(t * 1.9) * .08, talk * Math.sin(t * 2.3) * .03); u.jaw.rotation.x = talk * Math.max(0, Math.sin(t * 11) * Math.sin(t * 3.1 + 1)) * .3;
    const fl = Math.max(0, Math.sin(t * .9 - 1.2) - .9) * 10; u.ears[0].rotation.z = fl * .5 * Math.sin(t * 24); u.ears[1].rotation.z = -Math.sin(t * .6) * .08; u.tail.rotation.set(Math.sin(t * 1.7) * .08, 0, Math.sin(t * 1.3) * .06);
    if (st.bye > 0) st.bye -= dt; if (d > 26) st.left = true;
    bub.visible = !st.on && (st.bye > 0 && d < 30 || !st.told && d < 75 && d > 2); if (bub.visible) { bub.material.map = st.bye > 0 ? tex.bye : sp > 10 && d < 26 ? tex.slow : tex.call; bub.position.set(HOME.x, HOME.y + 3.1 + Math.sin(t * 2) * .05, HOME.z); const k = clamp(d / 8, 1, 5); bub.scale.set(2.9 * k, 1.09 * k, 1); }
    if (st.on || S.air || S.wipe > 0 || S.rail) return null; if (!st.told && d < 8.5 && sp < 10.5) return 'start'; return st.told && st.left && d < 12 && sp < 8 ? 'again' : null; };

  // ---------- the camera goes to what he is talking about ----------
  const yl = world.runs.find(r => r.id === 'yastrebets_1').pts, mi = Math.max(12, Math.round(yl.length * .55)), cp = new V3(), lk = new V3(), G = lifts.lifts.gondola;
  const orbit = (c, r, h, a0, w, u, lh = 0) => { const a = a0 + w * u; cp.set(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r); cp.y = Math.max(c.y + h, T.heightAt(cp.x, cp.z) + 2); lk.set(c.x, c.y + lh, c.z); };
  const SHOT = {
    two: (S, u) => { const F = st.F; if (innerWidth < innerHeight) { const r = new V3(F.z, 0, -F.x), a = HOME; cp.copy(S.pos).addScaledVector(F, -2.5 + u * .4).addScaledVector(r, 1.15); cp.y = Math.max(S.pos.y + 1.75, T.heightAt(cp.x, cp.z) + 1.1); lk.set(a.x, a.y + 1.35, a.z).addScaledVector(r, .15); return 60; }
      const sd = new V3(F.z, 0, -F.x), s = sd.x * (pk[0] - HOME.x) + sd.z * (pk[2] - HOME.z) > 0 ? 1 : -1, m = new V3((S.pos.x + HOME.x) / 2, 0, (S.pos.z + HOME.z) / 2); m.y = T.heightAt(m.x, m.z); cp.copy(m).addScaledVector(sd, s * (8.9 - u * .9)).addScaledVector(F, -1.3 + u * .5); cp.y = Math.max(m.y + 1.7, T.heightAt(cp.x, cp.z) + 1); lk.copy(m).addScaledVector(F, .35); lk.y = m.y + 1.3; return 42; },
    musala: (S, u) => { const p = world.peaks.find(p => p.name === 'Musala'); orbit(new V3(p.x, T.heightAt(p.x, p.z), p.z), 95, 26, -2.4, .35, u, 2); return 44; },
    palace: (S, u) => { orbit(at(1236, -3466), 74 - u * 8, 24, -2.1, .5, u, 7); return 46; },
    power: (S, u) => { orbit(at(1211, -3646), 24 - u * 3, 6.5, -.9, .4, u, 2.6); return 46; },
    flag: (S, u) => { const p = at(1194, -3514); cp.copy(p).add(new V3(-17 + u * 3, 0, 15)); cp.y = T.heightAt(cp.x, cp.z) + 3.4 + u * 1.4; lk.set(1216, p.y + 9, -3480); return 52; },
    mule: (S, u) => { const f = 1.1 * st.t, a = yl[mi], b = yl[mi - 3], D = new V3(b[0] - a[0], 0, b[2] - a[2]).normalize(), x = a[0] + D.x * f, z = a[2] + D.z * f, hd = Math.atan2(D.x, D.z), y0 = T.heightAt(x, z), y1 = T.heightAt(x - D.x * 7, z - D.z * 7); mule.visible = true; mule.position.set(x, y0, z); mule.rotation.set(0, hd, 0); mule.rotateX(-Math.atan2(y0 - y1, 7));
      const q = mule.userData; q.legs.forEach((l, i) => l.rotation.x = Math.sin(st.t * 4.4 + (i % 3 ? Math.PI : 0)) * .4); q.mule.position.y = Math.abs(Math.sin(st.t * 4.4)) * .03; q.men.forEach((m, i) => { m.rotation.x = -.12 + Math.sin(st.t * 2.2 + i) * .035; m.rotation.z = Math.sin(st.t * 1.6 + i * 2) * .04; });
      const sd = new V3(D.z, 0, -D.x); cp.set(x, 0, z).addScaledVector(sd, 9.5).addScaledVector(D, 3.4 - u * 2); cp.y = Math.max(y0 + 2.1, T.heightAt(cp.x, cp.z) + 1.2); lk.set(x - D.x * 3.4, y0 - (y0 - y1) * .45 + 1, z - D.z * 3.4); return 44; },
    gondola: (S, u) => { const l = G.U.L, d = l * .3 + u * 14, a = G.at(G.U, d, new V3()), b = G.at(G.U, d + 30, new V3()), D = b.clone().sub(a).setY(0).normalize(); cp.copy(a).addScaledVector(new V3(D.z, 0, -D.x), 17); cp.y = Math.max(a.y + 7, T.heightAt(cp.x, cp.z) + 21); lk.copy(b).add(new V3(0, -2, 0)); return 50; },
    dusk: (S, u) => { orbit(at(1229, -3459), 46 + u * 9, 9 + u * 5, -1.9, .22, u, 7); return 46; },
  };
  o.camera = (dt, cam, S, card) => { st.t += dt; const u = 1 - Math.exp(-st.t / 14), k = TALE[st.i].shot; if (k !== 'mule') mule.visible = false; const f = SHOT[k](S, u); cam.fov = innerWidth < innerHeight && k !== 'two' ? 2 * Math.atan(Math.tan(f * Math.PI / 360) * 1.5) * 180 / Math.PI : f; cam.position.copy(cp); cam.lookAt(lk); if (st.fresh) { st.fresh = false; trees.update(k === 'two' ? S.pos.x : lk.x, k === 'two' ? S.pos.z : lk.z, true); }
    const wide = innerWidth > innerHeight; cam.aspect = innerWidth / innerHeight; cam.setViewOffset(innerWidth, innerHeight, wide ? card.width * .5 : 0, wide ? 0 : card.height * .5, innerWidth, innerHeight); cam.updateProjectionMatrix(); return Math.max(0, 1 - st.t / .45); };
  return o;
}
