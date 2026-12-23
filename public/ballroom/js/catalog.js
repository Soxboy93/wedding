// The We Plan 2026 furniture catalog, photo by photo.
// Every photo cut from the PDF becomes an item you can place: it points at a 3D model family
// (table, chair, sofa, …) and the options that make the model look like the photo.

export const COLORS = {
  white: '#f3efe7', ivory: '#ece4d4', cream: '#e6dccb', beige: '#d4c4aa', champagne: '#d9c7a3', taupe: '#a89a88',
  black: '#1b1a19', grey: '#8d8b88', charcoal: '#4a4a4c', pink: '#dba3a8', blush: '#e9c4c0', rose: '#c97f88', lilac: '#c4b2d2',
  purple: '#6e4a7e', burgundy: '#6d1b2b', red: '#a8202c', green: '#5d7a3a', olive: '#6b7038', emerald: '#145a43', sage: '#8fa68e',
  teal: '#277d7a', lightblue: '#a8c5d8', blue: '#2f5d9a', navy: '#1e2a52', gold: '#c9a55a', silver: '#c3c6c9', brown: '#6b4a32',
  dustyrose: '#a8686a', yellow: '#d9a417', orange: '#b8501f', fuchsia: '#b01e74', honey: '#a8702a', lime: '#b4b84a', mint: '#8fb79a', turquoise: '#5fb3a8', cobalt: '#1c2fa8', amber: '#c98a2e', peach: '#e9b89a', bluegrey: '#8ba0b6', fogblue: '#93b4d6', apple: '#5c7a36', offwhite: '#efe9dc', moss: '#4a5f4b', royal: '#17357f', jade: '#4f8766', tan: '#ab8354',
};

import { CLASS_EVENTS } from './catalog-class.js';
import { SEBAWI } from './catalog-sebawi.js';

// Who rents each piece out.
export const SUPPLIERS = [{ id: 'weplan', name: 'We Plan' }, { id: 'class', name: 'Class Events' }, { id: 'sebawi', name: 'Sebawi' }, { id: 'venue', name: 'Decor & venue' }];

export const CATEGORIES = [
  { id: 'dining', name: 'Dining tables', icon: '◯' },
  { id: 'chairs', name: 'Dining chairs', icon: '⑁' },
  { id: 'cocktail', name: 'Cocktail tables', icon: '⌶' },
  { id: 'stools', name: 'Stools', icon: '⊥' },
  { id: 'coffee', name: 'Coffee & side tables', icon: '▭' },
  { id: 'lounge', name: 'Lounges & kosha sofas', icon: '⌓' },
  { id: 'pouf', name: 'Poufs & ottomans', icon: '●' },
  { id: 'bar', name: 'Bars & DJ booths', icon: '▬' },
  { id: 'plates', name: 'Show plates', icon: '◎', dressing: 'charger' },
  { id: 'glass', name: 'Glassware', icon: '♈', dressing: 'glass' },
  { id: 'decor', name: 'Stage & dance floor', icon: '◇' },
  { id: 'flowers', name: 'Flowers, candles & signs', icon: '❀' },
  { id: 'draping', name: 'Draping & ceiling', icon: '≋' },
  { id: 'light', name: 'Light, sound & screens', icon: '✺' },
  { id: 'stations', name: 'Cake, food & drinks', icon: '♨' },
  { id: 'service', name: 'Buffet & tableware', icon: '⌒' },
  { id: 'extras', name: 'Guests, kids & service', icon: '✦' },
];

// Defaults per catalog page, then one entry per photo on that page (in reading order).
// An entry is "key=value key=value"; it is merged over the page defaults.
const PAGES = {
  // ---- Dining tables (pages 3-25) ----
  3: ['dining', 'model=table base=baluster finish=white top=glass', ['shape=round', 'shape=oval top=white', 'shape=round', 'shape=rect', 'shape=oval finish=cream', 'shape=oval finish=cream', 'shape=oval finish=cream', 'shape=oval finish=cream']],
  4: ['dining', 'model=table base=baluster finish=black top=glass', ['shape=long', 'shape=round', 'shape=rect', 'shape=round', 'shape=oval', 'shape=rect']],
  5: ['dining', 'model=table base=baluster finish=gold top=glass', ['shape=round', 'shape=rect', 'shape=oval top=white', 'shape=round', 'shape=long top=mirror', 'shape=oval']],
  6: ['dining', 'model=table base=baluster finish=pewter top=glass', ['shape=oval', 'shape=round', 'shape=oval', 'shape=oval top=white', 'shape=long', 'shape=square']],
  7: ['dining', 'model=table finish=white shape=rect', ['base=turned top=glass', 'base=turned top=white', 'base=block top=white', 'base=block top=white', 'base=block top=glass', 'base=block top=glass']],
  8: ['dining', 'model=table finish=white top=glass', ['shape=oval base=block', 'shape=round base=drum top=white', 'shape=rect base=ribbon', 'shape=serpentine base=block', 'shape=long base=block']],
  9: ['dining', 'model=table finish=white base=scroll top=white', ['shape=rect', 'shape=oval top=glass', 'shape=rect', 'shape=round top=glass', 'shape=square top=glass']],
  10: ['dining', 'model=table finish=white base=fluted top=glass', ['shape=rect base=cone top=mirror', 'shape=oval base=cone', 'shape=rect', 'shape=rect base=flutedblock top=white', 'shape=rect base=flutedblock top=white', 'shape=round top=glass']],
  11: ['dining', 'model=table finish=white base=fluted top=white', ['shape=long', 'shape=oval', 'shape=rect top=glass', 'shape=round', 'shape=round top=glass']],
  12: ['dining', 'model=table finish=black top=black', ['shape=rect base=block top=glass', 'shape=rect base=block', 'shape=round base=drum', 'shape=long base=turned', 'shape=rect base=turned top=glass', 'shape=rect base=turned']],
  13: ['dining', 'model=table finish=black base=fluted top=black', ['shape=long', 'shape=rect top=glass', 'shape=long base=block top=glass', 'shape=long base=block top=glass', 'shape=oval base=block', 'shape=long']],
  14: ['dining', 'model=table finish=wood shape=rect', ['base=slab top=wood', 'base=slab top=stone finish=stone', 'base=xleg finish=black top=glass', 'base=xleg finish=black top=grey', 'base=xleg finish=black top=wood', 'base=xleg finish=black top=stone']],
  15: ['dining', 'model=table base=carved finish=cream top=white name=White vintage', ['shape=rect', 'shape=rect base=turned', 'shape=round']],
  16: ['dining', 'model=table finish=walnut top=wood', ['shape=round base=slab', 'shape=rect base=slab', 'shape=long base=slab', 'shape=half base=slab', 'shape=long base=xleg finish=black', 'shape=long base=turned', 'shape=rect base=slab finish=oak', 'shape=rect base=fluted finish=oak']],
  17: ['dining', 'model=table top=mirror', ['shape=rect base=block finish=gold', 'shape=round base=drum finish=gold top=gold', 'shape=round base=drum finish=gold', 'shape=rect base=mirrorbox finish=mirror', 'shape=round base=drum finish=mirror', 'shape=long base=mirrorbox finish=mirror']],
  18: ['dining', 'model=table finish=silver top=mirror shape=rect', ['base=legs', 'base=legs', 'base=legs', 'base=mirrorbox finish=mirror', 'shape=long base=legs', 'base=mirrorbox finish=mirror']],
  19: ['dining', 'model=table finish=gold base=cage top=glass', ['shape=long', 'shape=rect top=blue', 'shape=round', 'shape=round base=twist', 'shape=oval base=legs', 'shape=rect base=frame']],
  20: ['dining', 'model=table base=cone top=glass', ['shape=rect finish=gold', 'shape=oval finish=gold', 'shape=rect finish=gold top=marble', 'shape=rect finish=silver', 'shape=oval finish=silver', 'shape=rect finish=silver top=marble']],
  21: ['dining', 'model=table finish=gold top=glass', ['shape=rect base=lattice', 'shape=rect base=lattice', 'shape=round base=lattice', 'shape=rect base=lattice', 'shape=rect base=bowtie', 'shape=rect base=bowtie', 'shape=long base=bowtie', 'shape=oval base=bowtie']],
  22: ['dining', 'model=table base=vase finish=copper top=glass', ['shape=round', 'shape=round', 'shape=rect top=white', 'shape=rect', 'shape=oval']],
  23: ['dining', 'model=table base=faceted finish=gold top=glass shape=rect', ['', '', 'shape=long', 'shape=long']],
  24: ['dining', 'model=table base=faceted finish=silver top=glass shape=rect', ['', '', 'shape=long', '', '', 'shape=round base=cage']],
  25: ['dining', 'model=table base=block finish=black top=white shape=rect name=New table', ['', '']],
  // ---- Cocktail tables (high, pages 26-31) ----
  26: ['cocktail', 'model=table h=1.08 finish=white top=white', ['shape=console base=baluster', 'shape=round base=baluster', 'shape=console base=carved', 'shape=round base=stack finish=stone top=glass', 'shape=round base=drum finish=stone top=stone', 'shape=round base=legs finish=gold top=wood']],
  27: ['cocktail', 'model=table h=1.08 finish=white top=white', ['shape=console base=block top=glass', 'shape=console base=fluted', 'shape=console base=vleg', 'shape=round base=fluted top=mirror', 'shape=round base=fluted', 'shape=round base=fluted top=black', 'shape=round base=scroll']],
  28: ['cocktail', 'model=table h=1.08 finish=black top=black', ['shape=round base=bistro', 'shape=round base=baluster', 'shape=round base=legs', 'shape=round base=fluted top=mirror', 'shape=console base=block top=glass', 'shape=round base=fluted', 'shape=round base=fluted top=glass', 'shape=console base=fluted', 'shape=console base=fluted top=glass']],
  29: ['cocktail', 'model=table h=1.08 top=glass shape=console', ['base=rings finish=gold', 'base=legs finish=champagne top=white', 'base=cone finish=gold', 'base=cage finish=gold', 'base=cage finish=silver', 'base=cone finish=silver', 'base=mirrorbox finish=mirror top=mirror']],
  30: ['cocktail', 'model=table h=1.08 top=glass shape=round', ['base=cone finish=silver', 'base=pole finish=silver', 'base=cage finish=silver', 'base=cage finish=gold', 'base=cone finish=gold', 'base=pole finish=gold', 'base=cage finish=gold']],
  31: ['cocktail', 'model=table h=1.08 finish=walnut top=wood', ['shape=console base=frame finish=black', 'shape=console base=xleg finish=black', 'shape=console base=slab', 'shape=half base=legs', 'shape=round base=rattan finish=rattan top=gold', 'shape=round base=barrel', 'shape=round base=crate']],
  // ---- Dining chairs (pages 32-43) ----
  32: ['chairs', 'model=chair frame=white seat=white', ['style=tufted', 'style=tufted', 'style=tufted', 'style=channel', 'style=keyhole', 'style=tub', 'style=tub', 'style=louis', 'style=crossback']],
  33: ['chairs', 'model=chair frame=white seat=white', ['style=barrel', 'style=open', 'style=keyhole', 'style=sculpt', 'style=cane', 'style=louis', 'style=stoolback', 'style=sculpt frame=beige seat=beige']],
  34: ['chairs', 'model=chair frame=gold seat=white', ['style=tub seat=beige', 'style=tub', 'style=channel', 'style=louis', 'style=tub', 'style=chiavari seat=white', 'style=medallion']],
  35: ['chairs', 'model=chair frame=gold seat=white', ['style=scoop', 'style=louis frame=gold seat=ivory', 'style=louis', 'style=tufted', 'style=louis', 'style=keyhole frame=white', 'style=tub', 'style=louis frame=white', 'style=channel', 'style=tub frame=black']],
  36: ['chairs', 'model=chair frame=black seat=black', ['style=tub frame=gold', 'style=tub', 'style=keyhole', 'style=scoop', 'style=louis', 'style=bentwood', 'style=louis', 'style=tub', 'style=tufted', 'style=barrel']],
  37: ['chairs', 'model=chair frame=black seat=black', ['style=stoolback', 'style=keyhole seat=emerald', 'style=barrel', 'style=barrel', 'style=sculpt', 'style=louis seat=stripe frame=black', 'style=disc frame=black seat=white', 'style=stoolback seat=white', 'style=stoolback seat=white', 'style=scoop frame=gold', 'style=sculpt', 'style=medallion frame=gold']],
  38: ['chairs', 'model=chair frame=gold seat=pink', ['style=louis frame=white', 'style=tub', 'style=keyhole', 'style=medallion', 'style=shell', 'style=scoop', 'style=scoop seat=olive', 'style=barrel seat=olive', 'style=tufted seat=olive', 'style=scoop seat=olive']],
  39: ['chairs', 'model=chair frame=gold seat=lightblue', ['style=louis frame=white seat=white', 'style=tub frame=white', 'style=medallion', 'style=scoop', 'style=louis frame=cream seat=burgundy', 'style=barrel seat=navy frame=white', 'style=tub seat=navy', 'style=tufted seat=navy', 'style=scoop seat=teal', 'style=tub seat=grey frame=silver']],
  40: ['chairs', 'model=chair frame=gold seat=emerald', ['style=keyhole', 'style=medallion', 'style=shell', 'style=keyhole', 'style=medallion seat=teal', 'style=tufted seat=sage']],
  41: ['chairs', 'model=chair frame=walnut seat=natural', ['style=bentwood', 'style=bentwood', 'style=cane', 'style=fan', 'style=bentwood', 'style=cane frame=walnut seat=cream', 'style=cane seat=cream frame=oak', 'style=cane frame=oak', 'style=cane seat=beige frame=oak']],
  42: ['chairs', 'model=chair frame=walnut seat=cream', ['style=cane', 'style=open', 'style=open frame=oak', 'style=open frame=oak', 'style=louis frame=oak seat=cream back=cane', 'style=crossback seat=natural', 'style=rattan frame=rattan', 'style=disc frame=black seat=white', 'style=chiavari frame=white seat=white']],
  43: ['chairs', 'model=chair style=louis frame=clear seat=clear', ['', 'style=ghostarm', '', '', 'frame=goldclear seat=goldclear', 'frame=smoke seat=smoke']],
  // ---- Stools (pages 44-46) ----
  44: ['stools', 'model=stool', ['style=louis frame=white seat=white', 'style=louis frame=gold seat=white']],
  45: ['stools', 'model=stool frame=black seat=black', ['style=ladder', 'style=scoop seat=emerald frame=black']],
  46: ['stools', 'model=stool frame=oak seat=cream', ['style=louis', 'style=louis seat=grey', 'style=bentwood', 'style=spindle frame=walnut seat=brown', 'style=rattan frame=rattan', 'style=scoop frame=walnut seat=cream']],
  47: ['extras', 'model=garden', ['finish=white', 'finish=black']],
  // ---- Coffee tables (pages 48-49) ----
  48: ['coffee', 'model=table h=0.45 finish=white top=white', ['shape=console base=carved', 'shape=oval base=ring', 'shape=blob base=drum', 'shape=round base=drum', 'shape=round base=baluster', 'shape=round base=cage finish=gold top=glass', 'shape=round base=bowl finish=gold top=glass', 'shape=round base=pole finish=gold top=marble', 'shape=round base=pole finish=gold top=glass', 'shape=round base=cone finish=gold top=gold']],
  49: ['coffee', 'model=table h=0.42 top=glass', ['shape=round base=ribbon finish=black', 'shape=round base=ribbon finish=white', 'shape=round base=baluster finish=black top=black', 'shape=round base=cone finish=walnut top=wood', 'shape=round base=cone finish=white top=white', 'shape=rect base=mirrorbox finish=mirror top=mirror', 'shape=rect base=scroll finish=silver top=mirror', 'shape=rect base=legs finish=walnut top=wood', 'shape=blob base=slab finish=oak top=wood', 'shape=round base=pole finish=silver']],
  // ---- Lounges (pages 50-56) ----
  50: ['lounge', 'model=sofa color=cream', ['style=round', 'style=set', 'style=pod', 'style=longcurve', 'style=curve', 'style=channel', 'style=classic']],
  51: ['lounge', 'model=sofa color=black', ['style=round', 'style=curve', 'style=pod', 'style=longcurve', 'style=modular']],
  52: ['lounge', 'model=sofa color=emerald', ['style=round', 'style=modular', 'style=curve', 'style=pod', 'style=round color=sage', 'style=curve color=sage']],
  53: ['lounge', 'model=sofa color=charcoal', ['style=round', 'style=modular', 'style=pod', 'style=curve color=navy', 'style=curve color=blue']],
  54: ['lounge', 'model=sofa', ['style=set color=rose', 'style=louisset color=lilac']],
  55: ['lounge', 'model=sofa color=white name=Vintage lounge', ['style=louisset', 'style=rattanset color=cream', 'style=woodset', 'style=rattanset color=white', 'style=louisset color=ivory', 'style=woodset', 'style=woodset']],
  56: ['lounge', 'model=sofa color=ivory name=Kosha sofa', ['style=curve', 'style=chaise', 'style=daybed', 'style=sculpt', 'style=louis', 'style=channel', 'style=cloud', 'style=scallop']],
  57: ['pouf', 'model=pouf color=cream', ['style=chair', 'style=round', 'style=cube color=white', 'style=stacked color=white', 'style=goldbase color=white', 'style=chair color=black', 'style=round color=sage', 'style=stacked color=pink', 'style=round color=olive', 'style=tassel color=blue']],
  58: ['bar', 'model=bar', ['style=grid color=white', 'style=curved color=white', 'style=curved color=black', 'style=wood color=walnut', 'style=panel color=white', 'style=panel color=black']],
  // ---- Show plates (pages 59-64) ----
  59: ['plates', 'model=charger', ['style=rim color=white', 'style=beaded color=clear', 'style=beaded color=clear rim=gold', 'style=lace color=clear', 'style=sunburst color=pearl', 'style=petal color=pearl', 'style=scallop color=clear', 'style=scallop color=clear', 'style=rim color=clear rim=black', 'style=lace color=clear']],
  60: ['plates', 'model=charger', ['style=lace color=clear', 'style=ruffle color=silver', 'style=sunburst color=silver', 'style=petal color=white', 'style=rattan color=natural', 'style=flower color=natural', 'style=rattan color=natural', 'style=beaded color=mirror', 'style=scallop color=white']],
  61: ['plates', 'model=charger color=black', ['style=scallop', 'style=sunburst rim=gold', 'style=sunburst', 'style=chevron', 'style=beaded rim=silver', 'style=rim', 'style=ruffle']],
  62: ['plates', 'model=charger color=gold', ['style=sunburst', 'style=lace', 'style=sunburst color=champagne', 'style=beaded color=champagne', 'style=lace color=champagne', 'style=scallop color=ivory', 'style=rattan color=natural', 'style=baroque', 'style=sunburst', 'style=rim color=champagne']],
  63: ['plates', 'model=charger color=pink', ['style=baroque color=blush', 'style=ruffle', 'style=scallop', 'style=petal', 'style=swirl', 'style=sunburst color=blush', 'style=sunburst color=burgundy', 'style=baroque color=lilac', 'style=sunburst color=purple']],
  64: ['plates', 'model=charger', ['style=china color=blue', 'style=rim color=navy', 'style=sunburst color=blue', 'style=petal color=blue', 'style=swirl color=blue', 'style=china color=blue', 'style=scallop color=lightblue', 'style=baroque color=silver', 'style=lace color=lightblue', 'style=sunburst color=teal', 'style=beaded color=green', 'style=sunburst color=emerald']],
  // ---- Glassware (pages 65-66) ----
  65: ['glass', 'model=glass', ['style=goblet color=white', 'style=goblet color=lilac', 'style=goblet color=red', 'style=goblet color=black', 'style=goblet color=green', 'style=goblet color=blue', 'style=gold color=clear', 'style=gold color=clear', 'style=faceted color=black', 'style=vintage color=amber']],
  66: ['glass', 'model=glass color=clear', ['style=crystal', 'style=goblet', 'style=crystal']],
  // ---- Extras (pages 67-69) ----
  67: ['extras', 'model=heater', ['style=box', 'style=mushroom', 'style=pyramid']],
  68: ['extras', 'model=extra', ['style=cart', 'style=screen', 'style=cooler', 'style=fan', null, null, 'style=beanbag color=white', 'style=beanbag color=red']],
  69: ['extras', 'model=majlis name=Bedouin majlis', ['']],
};

function parse(s) {
  const o = {};
  if (!s) return o;
  const nm = s.match(/name=(.+)$/);
  if (nm) { o.name = nm[1].trim(); s = s.slice(0, nm.index); }
  for (const kv of s.trim().split(/\s+/)) {
    if (!kv) continue;
    const [k, v] = kv.split('=');
    o[k] = isNaN(+v) || v === '' ? v : +v;
  }
  return o;
}

const SHAPE = { round: 'round', oval: 'oval', rect: 'rectangle', long: 'long imperial', square: 'square', half: 'half-moon', serpentine: 'serpentine', console: 'console', blob: 'organic' };
const BASE = { baluster: 'baluster', turned: 'turned-leg', block: 'block', drum: 'drum', fluted: 'fluted', flutedblock: 'fluted', cone: 'hourglass', cage: 'wire', lattice: 'lattice', bowtie: 'bow-tie', faceted: 'faceted', vase: 'vase', xleg: 'X-leg', scroll: 'scroll-leg', ribbon: 'ribbon', carved: 'carved', slab: 'wooden', legs: 'slim-leg', mirrorbox: 'mirror', twist: 'twist', frame: 'frame', rings: 'ring', stack: 'stacked stone', bistro: 'bistro', vleg: 'V-leg', pole: 'pole', rattan: 'rattan', barrel: 'barrel', crate: 'crate', ring: 'ring', bowl: 'wire bowl' };
const CHAIR = { tufted: 'Tufted', channel: 'Channel-back', keyhole: 'Keyhole', tub: 'Tub', louis: 'Louis', crossback: 'Cross-back', barrel: 'Barrel armchair', open: 'Open-back', sculpt: 'Sculpted', cane: 'Cane-back', stoolback: 'Low-back', medallion: 'Medallion', chiavari: 'Chiavari', scoop: 'Scoop', bentwood: 'Bentwood', shell: 'Shell', disc: 'Disc-back', fan: 'Fan-back', rattan: 'Rattan', ghostarm: 'Ghost armchair', ladder: 'Ladder-back', spindle: 'Spindle' };
const SOFA = { round: 'Round banquette', pod: 'Oval pod banquette', curve: 'Curved sofa', longcurve: 'Long curved sofa', channel: 'Channel sofa', classic: 'Classic sofa', modular: 'Modular sofa', set: 'Lounge set', louisset: 'Louis lounge set', rattanset: 'Rattan lounge set', woodset: 'Wood-frame lounge set', chaise: 'Tufted chaise', daybed: 'Daybed', sculpt: 'Sculpted loveseat', louis: 'Carved loveseat', cloud: 'Cloud sofa', scallop: 'Scallop loveseat' };
Object.assign(SHAPE, { stadium: 'capsule', arc: 'arc', vee: 'L-shaped', cloud: 'cloud', beans: 'bean', pebble: 'pebble', trunk: 'live-edge' });
Object.assign(CHAIR, { wishbone: 'Wishbone', caneback: 'Cane-back', canetub: 'Cane tub', ladder: 'Ladder-back', flare: 'Curved-back', chorn: 'Horn-back', cage: 'Wire', fat: 'Rounded', baroque: 'Carved ghost', spindle: 'Spindle-back', pipe: 'Pipe-back', ghostarm: 'Ghost arm' });
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const colorName = (c) => ({ goldclear: 'gold ghost', smoke: 'smoked', clear: 'clear', pewter: 'pewter', stone: 'stone', walnut: 'walnut', oak: 'oak', copper: 'copper & white', mirror: 'mirror', goldmirror: 'gold mirror', natural: 'natural', stripe: 'striped', rattan: 'rattan' }[c] || c);

function nameFor(cat, o) {
  if (o.name && cat !== 'dining' && cat !== 'lounge') return o.name;
  switch (o.model) {
    case 'table': if (o.name && o.h) return o.name; return `${cap(SHAPE[o.shape] || o.shape)} ${BASE[o.base] || o.base} ${cat === 'cocktail' ? 'cocktail table' : cat === 'coffee' ? 'coffee table' : 'table'} · ${colorName(o.finish)}`;
    case 'chair': return `${CHAIR[o.style] || cap(o.style)} chair · ${o.seat === o.frame ? colorName(o.seat) : `${colorName(o.seat)} / ${colorName(o.frame)}`}`;
    case 'stool': return `${CHAIR[o.style] || cap(o.style)} bar stool · ${colorName(o.seat)} / ${colorName(o.frame)}`;
    case 'sofa': return `${o.name && o.name !== 'Vintage lounge' ? o.name + ' · ' : ''}${SOFA[o.style] || cap(o.style)} · ${colorName(o.color)}`;
    case 'pouf': return `${{ chair: 'Slipper chair', round: 'Round pouf', cube: 'Cube pouf', stacked: 'Ribbed pouf', goldbase: 'Pouf on gold base', tassel: 'Tassel pouf', fluted: 'Channelled pouf' }[o.style]} · ${colorName(o.color)}`;
    case 'bar': return `${{ grid: 'Glass-grid bar', curved: 'Curved bar', wood: 'Wooden bar', panel: 'Panelled bar' }[o.style]} · ${colorName(o.color)}`;
    case 'charger': return `${cap(o.style === 'china' ? 'china-pattern' : o.style)} show plate · ${colorName(o.color)}${o.rim ? ` with ${o.rim} rim` : ''}`;
    case 'glass': return `${{ goblet: 'Goblet', gold: 'Gold-stem glass', faceted: 'Faceted goblet', vintage: 'Pressed vintage goblet', crystal: 'Cut-crystal glass' }[o.style]} · ${colorName(o.color)}`;
    case 'heater': return { box: 'Box fire heater', mushroom: 'Mushroom patio heater', pyramid: 'Glass-tube pyramid heater' }[o.style];
    case 'garden': return `Cast garden chairs & table · ${o.finish}`;
    case 'extra': return { cart: 'Wooden kiosk cart', screen: 'Slatted wooden screen', cooler: 'Evaporative air cooler', fan: 'Mist fan', beanbag: `Bean bag · ${o.color}` }[o.style];
    case 'majlis': return 'Bedouin majlis with sadu cushions';
  }
  return cap(o.model);
}

export const ITEMS = [];
const addPages = (pages, prefix, supplier, ext) => {
  for (const [page, [cat, defs, list]] of Object.entries(pages)) {
    const base = parse(defs);
    list.forEach((spec, i) => {
      if (spec === null) return; // photos we do not offer indoors (toilets, tent)
      const { name, ...o } = { ...base, ...parse(spec) };
      const id = `${prefix}${String(page).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      ITEMS.push({ id, cat, supplier, page: +page, photo: `${id}.${ext}`, name: nameFor(cat, name ? { ...o, name } : o), opts: o });
    });
  }
};
addPages(PAGES, 'p', 'weplan', 'jpg');
addPages(Object.fromEntries(Object.entries(SEBAWI).map(([p, l]) => [p, [PAGES[p][0], PAGES[p][1], l || PAGES[p][2]]])), 's', 'sebawi', 'webp');
{ // Class Events: every product has its own number, name and stock
  let cat = '', base = {};
  for (const line of CLASS_EVENTS.trim().split('\n')) {
    if (line[0] === '@') { const i = line.indexOf(' '); cat = line.slice(1, i < 0 ? undefined : i); base = i < 0 ? {} : parse(line.slice(i)); if (cat === 'buffet') cat = 'service'; if (cat === 'cakes') cat = 'stations'; continue; }
    const [no, name, qty, spec] = line.split('|'), id = 'c' + no.padStart(3, '0');
    ITEMS.push({ id, cat, supplier: 'class', no: +no, stock: +qty || null, page: null, photo: id + '.webp', name, opts: { ...base, ...parse(spec) } });
  }
}

// Venue pieces that are not in the We Plan catalog but every wedding layout needs.
export const DECOR = [
  { id: 'd-kosha', name: 'Kosha stage (bride & groom)', opts: { model: 'kosha', w: 8, d: 4, h: 0.6, backdrop: 'flowers', sofa: 'p56-01', flower: 'white' } },
  { id: 'd-dance', name: 'Dance floor', opts: { model: 'dancefloor', w: 8, d: 8, h: 0.03, style: 'whitegloss' } },
  { id: 'd-dancetruss', name: 'Dance-floor truss canopy (lights & flowers)', opts: { model: 'dancetruss', w: 9, d: 9, h: 4.4, finish: 'silver', lights: 'on', flowers: 'white', drape: 'white', beam: '#ffe2b0' } },
  { id: 'd-dancetrusslight', name: 'Dance-floor truss with hanging flower strands (light version)', opts: { model: 'dancetruss', w: 9, d: 9, h: 4.4, finish: 'silver', lights: 'few', flowers: 'bluewhite', style: 'strands', hang: 2, drape: 'white', beam: '#ffe2b0' } },
  { id: 'd-runway', name: 'Zaffeh runway (raised aisle)', opts: { model: 'runway', w: 2.4, d: 12, h: 0.3, style: 'mirror' } },
  { id: 'd-stage', name: 'Stage riser', opts: { model: 'riser', w: 6, d: 3, h: 0.6, style: 'carpet' } },
  { id: 'd-arch', cat: 'flowers', name: 'Flower arch', opts: { model: 'arch', w: 3.2, h: 3.2, flower: 'white' } },
  { id: 'd-column', cat: 'flowers', name: 'Flower column', opts: { model: 'column', h: 1.4, flower: 'white' } },
  { id: 'd-flowerwall', cat: 'flowers', name: 'Flower wall', opts: { model: 'flowerwall', w: 4, h: 3, flower: 'blush' } },
  { id: 'd-drape', cat: 'draping', name: 'Wall drape (blue satin)', opts: { model: 'drape', w: 6, h: 5.2, color: 'blue', fabric: 'satin', style: 'swag' } },
  { id: 'd-drapetie', cat: 'draping', name: 'Stage backdrop drape (tied back)', opts: { model: 'drape', w: 8, h: 5.2, color: 'navy', fabric: 'velvet', style: 'tieback', lights: 'on' } },
  { id: 'd-drapelights', cat: 'draping', name: 'Sheer drape with fairy lights', opts: { model: 'drape', w: 6, h: 5.2, color: 'lightblue', fabric: 'chiffon', style: 'straight', lights: 'on' } },
  { id: 'd-drapeaustrian', cat: 'draping', name: 'Austrian festoon drape', opts: { model: 'drape', w: 6, h: 5.2, color: 'blue', fabric: 'satin', style: 'austrian' } },
  { id: 'd-drapecross', cat: 'draping', name: 'Criss-cross drape (navy & white sheer)', opts: { model: 'drape', w: 6, h: 5.2, color: 'navy', color2: 'white', fabric: 'velvet', style: 'crisscross' } },
  { id: 'd-drapelayer', cat: 'draping', name: 'Layered drape (blue & sheer)', opts: { model: 'drape', w: 6, h: 5.2, color: 'blue', color2: 'white', fabric: 'satin', style: 'layered', lights: 'on' } },
  { id: 'd-drapefall', cat: 'draping', name: 'Waterfall drape (navy & champagne)', opts: { model: 'drape', w: 6, h: 5.2, color: 'navy', color2: 'champagne', fabric: 'velvet', style: 'waterfall' } },
  { id: 'd-drapecurve', cat: 'draping', name: 'Curved backdrop drape', opts: { model: 'drape', w: 7, h: 4.6, color: 'navy', fabric: 'velvet', style: 'curved', arc: 140, lights: 'on' } },
  { id: 'd-drapedoor', cat: 'draping', name: 'Entrance drape (tied back)', opts: { model: 'drape', w: 3.2, h: 3.8, color: 'white', color2: 'white', fabric: 'satin', style: 'tieback' } },
  { id: 'd-drapecol', cat: 'draping', name: 'Draped fabric column', opts: { model: 'drapecol', h: 3, color: 'navy', color2: 'white', fabric: 'satin', sash: 'spiral', flower: 'white' } },
  { id: 'd-ceildrape', cat: 'draping', name: 'Ceiling drape swags', opts: { model: 'ceildrape', w: 14, d: 9, h: 5.4, color: 'blue', fabric: 'chiffon', style: 'swags', lights: 'on' } },
  { id: 'd-canopy', cat: 'draping', name: 'Ceiling drape starburst (tent)', opts: { model: 'ceildrape', w: 10, d: 10, h: 5.4, color: 'navy', fabric: 'chiffon', style: 'canopy', lights: 'on' } },
  { id: 'd-ceilbillow', cat: 'draping', name: 'Ceiling drape clouds', opts: { model: 'ceildrape', w: 12, d: 9, h: 5.4, color: 'white', fabric: 'chiffon', style: 'billow', lights: 'on' } },
  { id: 'd-ceilwaves', cat: 'draping', name: 'Ceiling drape waves', opts: { model: 'ceildrape', w: 12, d: 10, h: 5.4, color: 'lightblue', fabric: 'chiffon', style: 'waves', lights: 'on' } },
  { id: 'd-ceilborder', cat: 'draping', name: 'Ceiling border swags', opts: { model: 'ceildrape', w: 12, d: 18, h: 5.6, color: 'navy', fabric: 'satin', style: 'border', lights: 'on' } },
  { id: 'd-cake', cat: 'stations', name: 'Wedding cake table', opts: { model: 'cake', tiers: 5 } },
  { id: 'd-sweetheart', name: 'Sweetheart table', opts: { model: 'sweetheart' } },
  { id: 'd-buffet', cat: 'stations', name: 'Buffet station', opts: { model: 'buffet', w: 6 } },
  { id: 'd-dj', name: 'DJ booth', opts: { model: 'dj' } },
  { id: 'd-screen', cat: 'light', name: 'LED screen', opts: { model: 'ledscreen', w: 5, h: 3, lift: 0.6, mount: 'stand' } },
  { id: 'd-screentruss', cat: 'light', name: 'LED screen on truss (goal-post)', opts: { model: 'ledscreen', w: 8, h: 4, lift: 1.0, mount: 'truss' } },
  { id: 'd-screenhang', cat: 'light', name: 'LED screen hung from the ceiling', opts: { model: 'ledscreen', w: 4, h: 2.5, lift: 2.2, mount: 'hang' } },
  { id: 'd-candlewall', cat: 'flowers', name: 'Candle shelf backdrop (black frame)', opts: { model: 'candlewall', w: 2.4, h: 4, flower: 'bluewhite' } },
  { id: 'd-ledleaf', cat: 'light', name: 'LED panel with blue leaf artwork', opts: { model: 'ledscreen', w: 2, h: 4, lift: 0, mount: 'wall', art: 'leaves', text: '' } },
  { id: 'd-speaker', cat: 'light', name: 'Speaker on stand', opts: { model: 'speaker' } },
  { id: 'd-pa', cat: 'light', name: 'Main speaker stack (line array on subwoofers)', opts: { model: 'speaker', type: 'array' } },
  { id: 'd-colspeaker', cat: 'light', name: 'Column speaker (fills the sides and back)', opts: { model: 'speaker', type: 'column' } },
  { id: 'd-movinghead', cat: 'light', name: 'Moving-head light on truss totem', opts: { model: 'movinghead', h: 2, tilt: 40, finish: 'silver', beam: '#ffe2b0' } },
  { id: 'd-uplight', cat: 'light', name: 'Uplight', opts: { model: 'uplight', color: '#ffb36b' } },
  { id: 'd-candles', cat: 'flowers', name: 'Candle cluster (floor)', opts: { model: 'candles' } },
  { id: 'd-tree', cat: 'flowers', name: 'Olive tree in pot', opts: { model: 'tree' } },
  { id: 'd-easel', cat: 'flowers', name: 'Welcome sign on easel', opts: { model: 'easel', text: 'Yazan & Jude' } },
  { id: 'd-photobooth', cat: 'extras', name: 'Photo wall', opts: { model: 'flowerwall', w: 3, h: 2.6, flower: 'pink' } },
  { id: 'd-gift', cat: 'extras', name: 'Gift / guest-book table', opts: { model: 'table', shape: 'rect', base: 'block', finish: 'white', top: 'white', w: 1.8, d: 0.6, cloth: 'floor', clothColor: 'ivory' } },
  { id: 'd-aisleflowers', cat: 'flowers', name: 'Aisle flowers (grounded)', opts: { model: 'aisleflowers', d: 1.2, flower: 'white' } },
  { id: 'd-meadow', cat: 'flowers', name: 'Growing flower meadow', opts: { model: 'meadow', w: 1.2, h: 1.4, flower: 'blush' } },
  { id: 'd-moon', cat: 'flowers', name: 'Moon arch with flowers', opts: { model: 'moon', w: 2.6, flower: 'white', finish: 'gold' } },
  { id: 'd-gate', cat: 'flowers', name: 'Flower gate (bride’s entrance)', opts: { model: 'gate', w: 3, h: 3.8, flower: 'white' } },
  { id: 'd-hedge', cat: 'flowers', name: 'Green hedge with roses', opts: { model: 'hedge', w: 2, h: 1.2, flower: 'white' } },
  { id: 'd-palms', cat: 'flowers', name: 'Palm in white pot', opts: { model: 'palms' } },
  { id: 'd-petals', cat: 'flowers', name: 'Scattered petals', opts: { model: 'petals', w: 3, d: 3, flower: 'blush' } },
  { id: 'd-candelabra', cat: 'flowers', name: 'Floor candelabra with flowers', opts: { model: 'candelabra', h: 1.5, finish: 'gold', flower: 'white' } },
  { id: 'd-lanterns', cat: 'flowers', name: 'Lanterns with candles', opts: { model: 'lanterns', finish: 'gold', flower: 'white' } },
  { id: 'd-fountain', cat: 'flowers', name: 'Water fountain with flowers', opts: { model: 'fountain', w: 2.4, finish: 'marble', flower: 'white' } },
  { id: 'd-balloons', cat: 'flowers', name: 'Balloon garland arch', opts: { model: 'balloons', w: 3.4, h: 2.8, color: 'white', flower: 'none' } },
  { id: 'd-swing', cat: 'flowers', name: 'Flower swing', opts: { model: 'swing', finish: 'gold', flower: 'white' } },
  { id: 'd-seatchart', cat: 'flowers', name: 'Seating chart board', opts: { model: 'seatchart', text: 'Find your seat', finish: 'gold', flower: 'white' } },
  { id: 'd-mirrorsign', cat: 'flowers', name: 'Mirror welcome sign', opts: { model: 'mirrorsign', text: 'Yazan & Jude', finish: 'gold', flower: 'white' } },
  { id: 'd-letters', cat: 'flowers', name: 'Light-up letters', opts: { model: 'letters', text: 'LOVE', h: 1.2, finish: 'white' } },
  { id: 'd-neon', cat: 'flowers', name: 'Neon sign', opts: { model: 'neon', text: 'Yazan & Jude', w: 2, lift: 1.5 } },
  { id: 'd-flowercloud', cat: 'draping', name: 'Hanging flower cloud', opts: { model: 'flowercloud', w: 3, d: 2, drop: 1.2, flower: 'white' } },
  { id: 'd-hoop', cat: 'draping', name: 'Hanging flower hoop', opts: { model: 'hoop', w: 2, drop: 1.6, flower: 'white', finish: 'gold', lights: 'on' } },
  { id: 'd-greenery', cat: 'draping', name: 'Hanging greenery', opts: { model: 'greenery', w: 4, d: 1, drop: 0.7, flower: 'white' } },
  { id: 'd-chandelier', cat: 'draping', name: 'Crystal chandelier', opts: { model: 'chandelier', w: 1.6, drop: 1.7, style: 'crystal', finish: 'gold' } },
  { id: 'd-flowerlier', cat: 'draping', name: 'Flower chandelier', opts: { model: 'chandelier', w: 1.8, drop: 1.7, style: 'flowers', finish: 'gold', flower: 'white' } },
  { id: 'd-lanternsky', cat: 'draping', name: 'Paper-lantern sky', opts: { model: 'lanternsky', w: 6, d: 6 } },
  { id: 'd-fairycurtain', cat: 'draping', name: 'Fairy-light curtain', opts: { model: 'fairycurtain', w: 4, h: 4 } },
  { id: 'd-coldspark', cat: 'light', name: 'Cold-spark machine', opts: { model: 'coldspark', h: 2.6 } },
  { id: 'd-lowfog', cat: 'light', name: 'Low fog (dancing on clouds)', opts: { model: 'lowfog', w: 6, d: 6 } },
  { id: 'd-bubbles', cat: 'light', name: 'Bubble machine', opts: { model: 'bubbles' } },
  { id: 'd-mirrorball', cat: 'light', name: 'Mirror ball', opts: { model: 'mirrorball', w: 0.8, drop: 1.2 } },
  { id: 'd-parlight', cat: 'light', name: 'LED par light', opts: { model: 'parlight', color: 'champagne' } },
  { id: 'd-followspot', cat: 'light', name: 'Follow spot', opts: { model: 'followspot' } },
  { id: 'd-micstand', cat: 'light', name: 'Microphone on stand', opts: { model: 'micstand' } },
  { id: 'd-band', cat: 'light', name: 'Live band set-up', opts: { model: 'band', w: 5, d: 3 } },
  { id: 'd-piano', cat: 'light', name: 'Grand piano', opts: { model: 'piano', finish: 'black' } },
  { id: 'd-harp', cat: 'light', name: 'Harp', opts: { model: 'harp' } },
  { id: 'd-lectern', cat: 'light', name: 'Speech lectern with flowers', opts: { model: 'lectern', finish: 'white', flower: 'white' } },
  { id: 'd-camera', cat: 'light', name: 'Camera on tripod', opts: { model: 'camera' } },
  { id: 'd-jib', cat: 'light', name: 'Camera crane', opts: { model: 'jib' } },
  { id: 'd-carpet', cat: 'decor', name: 'Aisle carpet', opts: { model: 'carpet', w: 1.5, d: 10, color: 'ivory', petals: 'off', flower: 'blush' } },
  { id: 'd-throne', cat: 'decor', name: 'Pair of throne chairs', opts: { model: 'throne', finish: 'gold', color: 'white' } },
  { id: 'd-dessert', cat: 'stations', name: 'Dessert & sweets table', opts: { model: 'dessert', w: 3, finish: 'gold', flower: 'white' } },
  { id: 'd-chocolate', cat: 'stations', name: 'Chocolate fountain', opts: { model: 'chocolate' } },
  { id: 'd-champagne', cat: 'stations', name: 'Glass tower', opts: { model: 'champagne', flower: 'white' } },
  { id: 'd-coffee', cat: 'stations', name: 'Arabic coffee station', opts: { model: 'coffee' } },
  { id: 'd-juice', cat: 'stations', name: 'Juice bar', opts: { model: 'juice', w: 2.4, finish: 'gold' } },
  { id: 'd-fruit', cat: 'stations', name: 'Fruit display', opts: { model: 'fruit', finish: 'gold' } },
  { id: 'd-icesculpt', cat: 'stations', name: 'Ice sculpture', opts: { model: 'icesculpt', flower: 'white' } },
  { id: 'd-foodstation', cat: 'stations', name: 'Live cooking station', opts: { model: 'foodstation', w: 3.2, finish: 'walnut', text: 'Chef’s table' } },
  { id: 'd-kids', cat: 'extras', name: 'Kids’ table & drawing corner', opts: { model: 'kids' } },
  { id: 'd-highchair', cat: 'extras', name: 'Baby high chair', opts: { model: 'highchair' } },
  { id: 'd-giftbox', cat: 'extras', name: 'Envelope & gift box table', opts: { model: 'giftbox', finish: 'gold', flower: 'white' } },
  { id: 'd-stanchions', cat: 'extras', name: 'Rope barriers', opts: { model: 'stanchions', w: 3, finish: 'gold', color: 'burgundy' } },
  { id: 'd-coatrack', cat: 'extras', name: 'Coat rack', opts: { model: 'coatrack', finish: 'gold' } },
  { id: 'd-booth', cat: 'extras', name: 'Photo booth with camera', opts: { model: 'photobooth', color: 'ivory', flower: 'white' } },
  { id: 'd-extinguisher', cat: 'extras', name: 'Fire extinguisher', opts: { model: 'extinguisher' } },
];
// Pieces from the planner's proposal that the We Plan catalog does not carry.
ITEMS.push({ id: 'x-donut', cat: 'dining', supplier: 'venue', page: null, photo: 'piece-donut.webp', name: 'Donut table with olive tree · white', opts: { model: 'table', shape: 'round', base: 'turned', finish: 'white', top: 'white', w: 2, d: 2, hole: 0.8 } });
for (const d of DECOR) ITEMS.push({ cat: 'decor', ...d, supplier: 'venue', page: null, photo: `piece-${d.id.slice(2)}.webp` }); // rendered from the 3D models

// Where a piece comes from, in words: "Class Events · no. 45 · 300 in stock", "Sebawi · page 12".
export const supplierOf = (it) => SUPPLIERS.find((s) => s.id === (it.supplier || 'venue')) || SUPPLIERS[3];
export const isRental = (it) => !!it && !!it.supplier && it.supplier !== 'venue';
export const spot = (it) => (it.no ? `no. ${it.no}` : it.page ? `page ${it.page}` : '');
export const sourceText = (it, stock = true) => (isRental(it) ? [supplierOf(it).name, spot(it), stock && it.stock ? `${it.stock} in stock` : ''].filter(Boolean).join(' · ') : it.opts && it.opts.model === 'custom' ? 'Made to order' : 'Decor piece');
export const sizeText = (it) => { const o = it.opts || {}, m = (v) => String(Math.round(v * 100) / 100); return !o.w ? '' : o.shape === 'round' ? `Ø ${m(o.w)} m` : o.d && !['drape', 'ledscreen'].includes(o.model) ? `${m(o.w)} × ${m(o.d)} m` : o.h && o.model !== 'table' ? `${m(o.w)} × ${m(o.h)} m` : `${m(o.w)} m`; };

export const byId = Object.fromEntries(ITEMS.map((x) => [x.id, x]));
// A piece built to order from a description (the command box asks Claude for it). It is not a catalog card:
// each placed copy carries its own name and parts.
export const CUSTOM_REF = 'd-custom';
byId[CUSTOM_REF] = { id: CUSTOM_REF, cat: 'decor', page: null, photo: null, name: 'Made-to-order piece', opts: { model: 'custom', parts: [], w: 1, d: 1, h: 1 } };
const SHAPES = ['box', 'cylinder', 'sphere', 'torus', 'flowers'];
// Tidy a list of parts that came from outside (sizes clamped, short keys) and measure the piece.
export function customSpec(name, parts) {
  const n = (v, lo, hi, d = 0) => { v = Number(v); return Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000 : d; };
  const out = [];
  let x0 = 0, x1 = 0, z0 = 0, z1 = 0, h = 0;
  for (const q of (Array.isArray(parts) ? parts : []).slice(0, 90)) {
    const s = q.shape || q.s; if (!SHAPES.includes(s)) continue;
    const r = { s, a: n(q.a, 0.004, 12, 0.1), b: n(q.b, 0.004, 8, 0.1), c: n(q.c, 0, 12, 0), x: n(q.x, -8, 8), y: n(q.y, 0, 7.5), z: n(q.z, -8, 8), m: String(q.material || q.m || 'matte'), k: String(q.color || q.k || 'white').toLowerCase() };
    for (const k of ['rx', 'ry', 'rz']) { const v = n(q[k], -360, 360); if (v) r[k] = v; }
    // half extents of the part, grown for any tilt
    let hx = s === 'box' ? r.a / 2 : s === 'cylinder' ? Math.max(r.a, r.c) : s === 'torus' ? r.a + r.b : r.a;
    let hy = s === 'box' || s === 'cylinder' ? r.b / 2 : r.b;
    let hz = s === 'box' ? (r.c || r.a) / 2 : s === 'cylinder' ? Math.max(r.a, r.c) : s === 'torus' ? r.a + r.b : r.c || r.a;
    if (r.rx) hy = hz = Math.hypot(hy, hz); if (r.rz) hx = hy = Math.hypot(hx, hy); if (r.ry) hx = hz = Math.hypot(hx, hz);
    x0 = Math.min(x0, r.x - hx); x1 = Math.max(x1, r.x + hx); z0 = Math.min(z0, r.z - hz); z1 = Math.max(z1, r.z + hz);
    h = Math.max(h, r.y + hy);
    out.push(r);
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  return { name: String(name || 'Made-to-order piece').slice(0, 60), parts: out, w: r2(Math.max(0.3, 2 * Math.max(-x0, x1))), d: r2(Math.max(0.3, 2 * Math.max(-z0, z1))), h: r2(h) };
}
export const CHAIRS = ITEMS.filter((x) => x.cat === 'chairs');
export const CHARGERS = ITEMS.filter((x) => x.cat === 'plates');
export const GLASSES = ITEMS.filter((x) => x.cat === 'glass');
export const KOSHA_SOFAS = ITEMS.filter((x) => x.page === 56 || x.page === 50 || x.page === 54 || (x.supplier === 'class' && x.cat === 'lounge' && !/chair$|ottoman|corner|stool|ring|banana|bubble|arc$/.test(x.opts.style)));
