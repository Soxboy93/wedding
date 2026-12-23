// The command box: plain-English instructions ("remove all tables", "apply full blue draping",
// "add an 8 by 4 m screen behind the dance floor") turned into actions the designer carries out.
// parse() is pure, so it runs the same in the browser, in the offline copy and in tests.
// An action is { type, target, key, value, color, style, style2, place, width, height, number }; fields not used are null.

export const COLOR_WORDS = [
  ['light blue', 'lightblue'], ['sky blue', 'lightblue'], ['baby blue', 'lightblue'], ['powder blue', 'lightblue'], ['dark blue', 'navy'], ['royal blue', 'blue'], ['midnight blue', 'navy'],
  ['off white', 'ivory'], ['off-white', 'ivory'], ['dusty pink', 'blush'], ['dusty rose', 'rose'], ['rose gold', 'champagne'], ['wine', 'burgundy'], ['maroon', 'burgundy'],
  ['gray', 'grey'], ['lavender', 'lilac'], ['violet', 'purple'], ['mint', 'sage'], ['dark green', 'emerald'], ['turquoise', 'teal'], ['beige', 'beige'],
  ...['navy', 'blue', 'lightblue', 'teal', 'white', 'ivory', 'cream', 'champagne', 'gold', 'blush', 'pink', 'rose', 'lilac', 'purple', 'burgundy', 'red', 'emerald', 'green', 'sage', 'olive', 'silver', 'grey', 'charcoal', 'black', 'taupe', 'brown', 'orange', 'yellow', 'peach'].map((c) => [c, c]),
];
// the colour named in a piece of text, or null
export function colorIn(t) {
  let best = null;
  for (const [w, c] of COLOR_WORDS) { const i = t.search(new RegExp(`\\b${w}\\b`)); if (i >= 0 && (!best || i < best.i || (i === best.i && w.length > best.w))) best = { i, w: w.length, c }; }
  return best && best.c;
}

// what a command is about: [target, pattern]; earlier entries win
export const TARGETS = [
  ['high', /\b(high|cocktail|bar|standing)\s*tables?\b/],
  ['ceildrape', /\bceiling\s*(drap\w*|fabric|swags?|canopy)\b|\bdrap\w*\s+(on|from|across)\s+the\s+ceiling\b/],
  ['walldrape', /\bwall\s*drap\w*\b|\bdrap\w*\s+(on|along)\s+the\s+walls?\b/],
  ['drapes', /\b(drap\w*|curtains?)\b/],
  ['screens', /\b(screens?|led\s*walls?|led)\b/],
  ['dance', /\bdance\s*-?\s*floor\b/],
  ['uplights', /\bup-?\s*lights?\b|\buplighting\b/],
  ['centerpieces', /\bcent(er|re)\s*-?\s*pieces?\b/],
  ['stools', /\bstools?\b/],
  ['chairs', /\bchairs?\b/],
  ['tables', /\b(dining\s*|round\s*|long\s*|guest\s*)?tables?\b/],
  ['kosha', /\bkosha\b/],
  ['runway', /\b(runway|zaffeh|catwalk)\b/],
  ['columns', /\b(flower\s*)?columns?\b/],
  ['cake', /\bcake\b/], ['dj', /\bdj\b/], ['buffet', /\bbuffet\b/], ['easel', /\b(easel|welcome\s*sign|sign)\b/],
  ['arch', /\barch(es)?\b/], ['flowerwall', /\bflower\s*walls?\b/], ['trees', /\btrees?\b/], ['candles', /\bcandles?\b/],
  ['movingheads', /\bmoving\s*-?\s*heads?\b/], ['speakers', /\bspeakers?\b/], ['sofas', /\b(sofas?|couch(es)?|lounge)\b/],
  ['all', /\b(everything|every\s*thing|all\s*(the\s*)?(items|pieces|furniture|things)|the\s*whole\s*room)\b/],
];
export function targetIn(t) { for (const [k, re] of TARGETS) if (re.test(t)) return k; return null; }

const A = (type, f = {}) => ({ type, ref: null, name: null, x: null, z: null, target: null, key: null, value: null, color: null, style: null, style2: null, place: null, width: null, height: null, number: null, ...f });
const NUM = '(\\d+(?:\\.\\d+)?)';
const REMOVE = /^(remove|delete|clear|take\s+(out|away)|get\s+rid\s+of|hide|drop|lose|no\s+more|without)\b|^no\s+/;
const ADDV = /\b(add|put|place|install|want|need|give|bring|include|set\s*up|create|i'?d\s+like)\b/;
const CHANGEV = /\b(make|change|turn|recolou?r|colou?r|paint|switch|set|use|swap|replace)\b/;
const WALL_STYLES = [['tieback', /\btie-?\s*backs?|tied(\s*back)?\b/], ['austrian', /\baustrian|festoon\b/], ['crisscross', /\bcriss-?\s*cross|crossed\b/], ['layered', /\blayer(ed)?|sheer\b/], ['waterfall', /\bwaterfall\b/], ['straight', /\bstraight|plain|simple\b/], ['swag', /\bswags?\b/]];
const CEIL_STYLES = [['canopy', /\bcanopy|starburst|tent\b/], ['billow', /\bbillow|cloud/], ['waves', /\bwaves?|wavy\b/], ['border', /\bborder\b/]];
const pick = (t, list) => { for (const [k, re] of list) if (re.test(t)) return k; return null; };

// "8 by 4", "8x4 m", "8 m wide and 4 m high", "width 8 height 4"
export function dimsIn(t) {
  let m = new RegExp(`${NUM}\\s*m?\\s*(?:x|by|\\*)\\s*${NUM}`).exec(t);
  if (m) return { width: +m[1], height: +m[2] };
  const w = new RegExp(`${NUM}\\s*m?\\s*(?:wide|width|long|across)|width\\s*(?:of|to|=)?\\s*${NUM}`).exec(t);
  const h = new RegExp(`${NUM}\\s*m?\\s*(?:high|tall|height)|height\\s*(?:of|to|=)?\\s*${NUM}`).exec(t);
  return { width: w ? +(w[1] || w[2]) : null, height: h ? +(h[1] || h[2]) : null };
}

function normalize(text) {
  return String(text).toLowerCase().replace(/[×✕]/g, 'x').replace(/(\d)\s*(?:meters?|metres?|mtrs?)\b/g, '$1 m').replace(/(\d)m\b/g, '$1 m')
    .replace(/[“”"!?]+|\.(?!\d)/g, ' ').replace(/\b(please|pls|kindly|can you|could you|would you|i want you to|for me|now)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

// One instruction → a list of actions, or null when it is not understood.
export function parseClause(raw) {
  const t = normalize(raw);
  if (!t) return null;
  if (/^(undo|go back|revert|undo (that|it|the last( change)?))$/.test(t)) return [A('undo')];
  if (/^redo( (that|it))?$/.test(t)) return [A('redo')];
  if (/^(help|commands|what can (you|i) (do|say|type)|examples?)$/.test(t)) return [A('help')];
  // the planner's tools
  if (/^(please )?(fix|correct|repair|improve) (the |my |this )?(plan|layout|spacing|walkways?|problems?|issues?)$/.test(t)) return [A('fixplan')];
  if (/\b(plan check|check (the |my |this )?(plan|layout|design|room)|is (the|my|this) (plan|layout) (ok|good|right))\b/.test(t)) return [A('open', { value: 'check' })];
  if (/\b(walk ?ways?|aisle widths?)\b/.test(t) && !/\b(add|remove|carpet)\b/.test(t)) return [A('open', { value: 'walkways' })];
  if (/\b(running order|timeline|time ?table|schedule)\b/.test(t)) return [A('open', { value: 'times' })];
  if (/\b(play|show|start|see|run)\b.*\b(evening|wedding night|show mode|guests|people|zaffeh?|first dance moment)\b/.test(t) && !/\b(light|lighting|table)/.test(t)) return [A('open', { value: 'evening' })];
  if (/\b(planner|hotel|supplier) pack\b/.test(t)) return [A('open', { value: 'pack' })];
  { const m = /\b(?:view|see|look|sit)\b.*\b(?:from|at)\b.*\btable (\d{1,3})\b/.exec(t); if (m) return [A('sit', { number: +m[1] })]; }
  const target = targetIn(t), color = colorIn(t), dims = dimsIn(t);
  const rm = REMOVE.test(t) || /\b(remove|delete|get rid of|take (out|away)|clear)\b/.test(t);
  // "candles on all tables" dresses the tables; it is not one more table
  if (!rm && /\bon (all |every |each |the )*(dining |guest )?tables?\b/.test(t) && /\b(candles?|candelabras?|garlands?)\b/.test(t)) return [A('tables_set', { key: 'centerpiece', value: /candelabra/.test(t) ? 'candelabra' : /garland/.test(t) ? 'garland' : 'candles' })];
  // one of the pieces known by name
  if (!rm && ADDV.test(t) && !/\b(on|to|for) (all |every |each |the )*(dining )?tables?\b|\bcent(er|re) ?pieces?\b|\btruss/.test(t)) {
    const known = PIECES.find(([, re]) => re.test(t));
    if (known) {
      const place = /\bbehind (the )?dance ?floor\b/.test(t) ? 'dance_behind' : /\b(next to|near|beside|by)\s+(the\s+)?dance ?floor\b/.test(t) ? 'dance_edge' : /\b(both|either|each) sides?\b.*\bdance ?floor\b/.test(t) ? 'dance_sides' : /\bdance ?floor\b/.test(t) ? 'dance'
        : /\b(both|either|each) sides?\b.*\b(entrance|doors?)\b/.test(t) ? 'entrance_sides' : /\b(entrance|doors?|foyer)\b/.test(t) ? 'entrance' : /\bcorners\b/.test(t) ? 'corners' : /\bleft\b/.test(t) ? 'left' : /\bright\b/.test(t) ? 'right' : /\bback( wall)?\b/.test(t) ? 'back' : /\b(middle|cent(er|re))\b/.test(t) ? 'center' : HANGS.has(known[0]) ? 'dance' : null;
      const n = /\b(\d{1,2})\s+(?!m\b|x\b)/.exec(t);
      return [A('add_item', { ref: known[0], number: n ? +n[1] : /_sides$/.test(place || '') ? 2 : place === 'corners' ? 4 : 1, place, color: /\b(blue\s+and\s+white|white\s+and\s+blue)\b/.test(t) ? 'bluewhite' : color, width: dims.width })];
    }
  }
  // a sound system for the whole room, and moving-head lights on totems
  {
    const snd = /\b(speakers?|sound\s*system|pa\s*system|line\s*arrays?|subwoofers?|subs)\b/.test(t), mh = /\bmoving\s*-?\s*heads?(\s*-?\s*lights?)?\b|\bbeam\s*lights?\b/.test(t);
    if ((snd || mh) && !/\btruss/.test(t) && !/\b(how many|count)\b/.test(t)) {
      if (rm) return [...(snd ? [A('remove', { target: 'speakers' })] : []), ...(mh ? [A('remove', { target: 'movingheads' })] : [])];
      const nm = t.match(/\b(\d+)\s+(?:moving|beam)/);
      if (mh || /\b(fill|cover|whole|entire|all|room|hall|system|everywhere|proper|good|big|line)\b/.test(t)) return [...(snd ? [A('sound')] : []), ...(mh ? [A('movingheads', { number: nm ? +nm[1] : null, color: color || null })] : [])];
    }
  }
  // a frame of truss with lights and flowers around the dance floor
  if (/\btruss(es|ing)?\b|\bcanopy\b.*\bdance|\bflowers?\b.*\b(above|over)\b.*\bdance|\b(flowers?|strands?)\s+hanging\b|\bhanging\s+(flowers?|strands?)\b/.test(t) && !/\bscreen/.test(t)) {
    if (rm) return [A('remove', { target: 'truss' })];
    const bw = /\b(blue\s+and\s+white|white\s+and\s+blue)\b/.test(t), fc = bw ? [0, 'bluewhite'] : /\b(white|blush|pink|red|peach|lilac|gold|blue)\s+flowers?\b/.exec(t) || /\bflowers?\s+(?:hanging\s+)?(?:in\s+)?(white|blush|pink|red|peach|lilac|gold|blue)\b/.exec(t);
    const nicer = /\b(beautiful|nicer|prettier|elegant|luxur\w*|fancy|better|stunning|wow)\b/.test(t) && /\bdance/.test(t);
    return [...(nicer ? [A('dance', { style: 'marble', key: 'monogram', value: 'Y & J' })] : []), A('truss', { width: dims.width, height: dims.height, color: fc ? fc[1] : null, style: /\bblack\b/.test(t) ? 'black' : null, value: /\b(strands?|minimal|simple|light(er)?|cheap(er)?|budget)\b/.test(t) ? 'strands' : /\b(full|cloud|ceiling of flowers|flower ceiling)\b/.test(t) ? 'cloud' : null, key: /\bmore\b.*\b(flowers?|strands?|hanging)\b/.test(t) ? 'more' : /\b(fewer|less)\b.*\b(flowers?|strands?|hanging)\b/.test(t) ? 'fewer' : /\b(no|without)\s+flowers?\b/.test(t) ? 'noflowers' : /\b(no|without)\s+lights?\b/.test(t) ? 'nolights' : null })];
  }
  // questions
  if (/^(how many|count|what is the number of|total)\b/.test(t)) return [A('count', { target: target || (/\bseats?\b/.test(t) ? 'seats' : /\bguests?\b/.test(t) ? 'guests' : 'all') })];
  // panels and views
  if (/\b(quantit|survey|order list|bill of|boq)/.test(t)) return [A('open', { value: /order list/.test(t) ? 'order' : 'quantities' })];
  if (/^(open |show )?(the )?gallery\b/.test(t)) return [A('open', { value: 'gallery' })];
  if (/^(open |show )?(the )?seating( plan)?$/.test(t)) return [A('open', { value: 'seating' })];
  if (/\b(plan|top|floor ?plan|bird'?s? eye|from above) view\b|^(plan|top view|floor ?plan)$|\b(show|switch to|go to) (the )?(plan|floor ?plan|top)\b/.test(t)) return [A('view', { value: 'top' })];
  if (/\b(3d|orbit) view\b|^3d$|\b(switch|go) (back )?to 3d\b/.test(t)) return [A('view', { value: 'orbit' })];
  if (/^walk( ?through| mode)?$|\b(switch|go) to walk|\bwalk (me )?through\b/.test(t)) return [A('view', { value: 'walk' })];
  if (/\b(look|view|camera|show)\b.*\b(overview|whole room)\b|^overview$/.test(t)) return [A('view', { value: 'overview' })];
  if (/\b(look|view|camera)\b.*\b(entrance|doors?|foyer)\b/.test(t)) return [A('view', { value: 'entrance' })];
  // lighting
  if (/\b(lights?|lighting|mood)\b/.test(t) && !/\b(up-?\s*lights?|fairy|uplighting)\b/.test(t)) {
    if (/\b(dance|party|disco)\b/.test(t)) return [A('mood', { value: 'dance' })];
    if (/\b(bright|house|day|full|on)\b/.test(t)) return [A('mood', { value: 'bright' })];
    if (/\b(evening|reception|dim|warm|soft|romantic)\b/.test(t)) return [A('mood', { value: 'reception' })];
  }
  // a fresh layout
  const theme = (LOOKS.find(([, re]) => re.test(t)) || [])[0] || null, asLook = /\b(theme|look|style|mood ?board)\b/.test(t);
  const plan = /\b(half ?-?moon|curved rows|semi ?-?circle|arcs?)\b/.test(t) ? 'arc' : /\b(long (and|&|\+) round|round (and|&|\+) long|mix(ed)? tables|mix of tables)\b/.test(t) ? 'mixed' : /\b(banquet|rows of long tables|all long tables|long tables only|only long tables)\b/.test(t) ? 'long' : null;
  if (/\b(auto ?-?layout|re-?layout|rebuild|redo the layout|re-?arrange|arrange the room|lay ?out the room|new layout)\b/.test(t) || plan || (theme && asLook && !rm)) {
    const g = /(\d{2,4})\s*(guests|people|persons|pax)/.exec(t);
    return [A('relayout', { number: g ? +g[1] : null, style: plan, key: theme })];
  }
  // seats per table
  let m = /(\d{1,2})\s*(seats?|chairs?|people|guests|persons)\s*(per|at each|on each|a|each|at every|around each|around every)\s*table/.exec(t) || /(seats?|chairs?|people) (per|at each|a) table\D{0,10}(\d{1,2})/.exec(t);
  if (m) return [A('seats', { number: +(m[1] && /^\d/.test(m[1]) ? m[1] : m[3]) })];
  // guests
  m = /(\d{2,4})\s*(guests|people|persons|pax|invitees|attendees)\b/.exec(t) || /\bguests?\b\D{0,14}(\d{2,4})\b/.exec(t);
  if (m && !/\bper table\b/.test(t)) return [A('guests', { number: +m[1] })];
  // kosha
  if (target === 'kosha') {
    if (rm) return [A('kosha', { value: 'none' })];
    return [A('kosha', { value: /\bwall\b/.test(t) && !/\bstage\b/.test(t) ? 'wall' : 'stage' })];
  }
  // draping
  if (target === 'drapes' || target === 'walldrape' || target === 'ceildrape' || /\bdrap/.test(t)) {
    if (rm) return [A('remove', { target: target === 'drapes' || !target ? 'drapes' : target })];
    const wall = pick(t, WALL_STYLES), ceil = pick(t, CEIL_STYLES);
    const recolor = color && CHANGEV.test(t) && !/\b(apply|add|full|walls?|ceiling|stage|backdrop|everywhere|all over)\b/.test(t);
    if (recolor) return [A('recolor', { target: target === 'drapes' ? 'drapes' : target, color })];
    let level = 'full';
    const w = /\bwalls?\b/.test(t), c = /\bceiling\b/.test(t), s = /\b(stage|backdrop|behind the kosha)\b/.test(t);
    if (/\b(full|all|everywhere|whole|complete|entire)\b/.test(t)) level = 'full';
    else if (w && c) level = 'full';
    else if (w) level = 'walls';
    else if (c) level = 'ceiling';
    else if (s) level = 'stage';
    return [A('draping', { value: level, color, style: wall, style2: ceil, key: /\bvelvet\b/.test(t) ? 'velvet' : /\bchiffon|sheer\b/.test(t) ? 'chiffon' : /\bsatin\b/.test(t) ? 'satin' : null, number: /\b(no|without) (fairy )?lights\b/.test(t) ? 0 : /\b(fairy )?lights\b/.test(t) ? 1 : null })];
  }
  // LED screens
  if (target === 'screens') {
    if (rm) return [A('remove', { target: 'screens' })];
    const place = /\b(either side|both sides|sides|side|left and right|flank)/.test(t) ? (/\b(behind|dance|and one|plus)\b/.test(t) && /\bside/.test(t) && /\bbehind|dance\b/.test(t) ? 'both' : 'sides') : /\bstage|kosha\b/.test(t) && !/\bdance\b/.test(t) ? 'stage' : 'dance';
    const mount = /\btruss|goal/.test(t) ? 'truss' : /\bhung|hang|hanging|flown|ceiling\b/.test(t) ? 'hang' : /\bon the wall|wall mounted|wall\b/.test(t) ? 'wall' : /\bstand|ground\b/.test(t) ? 'stand' : null;
    const lift = /(\d+(?:\.\d+)?)\s*m?\s*(off|above|from) the (floor|ground)/.exec(t);
    const resize = /\b(make|resize|change|set|bigger|smaller|wider|taller|enlarge|shrink)\b/.test(t) && !ADDV.test(t) && !/\b(another|new|second|more)\b/.test(t);
    const moving = /\b(move|put|place|shift)\b/.test(t) && /\b(the|that|this|it)\s+screens?\b/.test(t) && !/\b(another|new|a)\s+screens?\b/.test(t);
    if (resize || moving) return [A(moving ? 'screen_move' : 'screen_size', { width: dims.width, height: dims.height, number: lift ? +lift[1] : null, style: mount, place: moving ? place : null })];
    return [A('screen_add', { place, width: dims.width, height: dims.height, style: mount, number: lift ? +lift[1] : null })];
  }
  // "add 2 poufs near the dance floor" is about the poufs
  const elsewhere = ADDV.test(t) && /\w+\s+(on|near|beside|by|around|behind|next to|in the middle of)\s+(the\s+)?dance ?-?floor\b/.test(t);
  // dance floor
  if (target === 'dance' && !elsewhere) {
    if (rm) return [A('remove', { target: 'dance' })];
    const sq = /(\d{1,2}(?:\.\d+)?)\s*m?\b/.exec(t);
    const style = /\bblack\b/.test(t) ? 'blackgloss' : /\bwhite\b/.test(t) ? 'whitegloss' : /\bcheck/.test(t) ? 'checker' : /\bled|light ?up|starlit|starry\b/.test(t) ? 'led' : /\bwood|parquet\b/.test(t) ? 'wood' : null;
    return [A('dance', { width: dims.width || (sq ? +sq[1] : null), height: dims.height || dims.width || (sq ? +sq[1] : null), style })];
  }
  // uplights
  if (target === 'uplights') {
    if (rm) return [A('remove', { target: 'uplights' })];
    const hex = /#[0-9a-f]{6}\b/.exec(t);
    if (ADDV.test(t) && !color && !hex) return [A('add_part', { target: 'uplights' })];
    return [A('recolor', { target: 'uplights', color: hex ? hex[0] : color })];
  }
  // the table setting
  if (/\b(table ?cloths?|cloths?|linens?)\b/.test(t)) {
    if (rm || /\b(no|without|bare)\b/.test(t)) return [A('tables_set', { key: 'cloth', value: 'none' })];
    const out = [];
    if (/\b(floor|long|full)( |-)?(length)?\b/.test(t)) out.push(A('tables_set', { key: 'cloth', value: 'floor' }));
    else if (/\bshort\b/.test(t)) out.push(A('tables_set', { key: 'cloth', value: 'short' }));
    if (color) out.push(A('tables_set', { key: 'clothColor', value: color }));
    return out.length ? out : null;
  }
  if (/\brunners?\b/.test(t)) {
    if (rm || /\b(no|without)\b/.test(t)) return [A('tables_set', { key: 'runner', value: 'none' })];
    return [A('tables_set', { key: 'runner', value: 'satin' }), ...(color ? [A('tables_set', { key: 'runnerColor', value: color })] : [])];
  }
  if (/\bnapkins?\b/.test(t) && color) return [A('tables_set', { key: 'napkin', value: color })];
  if (/\b(cutlery|silverware|flatware|forks|knives)\b/.test(t)) { const c = /\b(gold|silver|black|champagne|copper)\b/.exec(t); return c ? [A('tables_set', { key: 'cutlery', value: c[1] })] : null; }
  if (rm && ['flowerwall', 'arch', 'trees', 'columns'].includes(target)) return [A('remove', { target })];
  if (target === 'centerpieces' || /\b(flowers?|florals?|bouquets?)\b/.test(t)) {
    const out = [];
    if (rm || /\b(no|without)\b/.test(t)) return [A('tables_set', { key: 'centerpiece', value: 'none' })];
    const cp = /\bgarlands?\b/.test(t) ? 'garland' : /\bcandelabr/.test(t) ? 'candelabra' : /\bcandles?\b/.test(t) ? 'candles' : /\b(tall|high|stand)\b/.test(t) ? 'high' : /\b(low|short|small)\b/.test(t) ? 'low' : null;
    if (cp) out.push(A('tables_set', { key: 'centerpiece', value: cp }));
    if (color) out.push(A('tables_set', { key: 'flower', value: color }));
    return out.length ? out : null;
  }
  // removing anything else
  if (rm && target) return [A('remove', { target })];
  if (rm && /\b(all|everything)\b/.test(t)) return [A('remove', { target: 'all' })];
  // selecting
  if (/^(select|pick|highlight)\b/.test(t) && target) return [A('select', { target })];
  // chairs, stools and tables by name or colour
  if ((target === 'chairs' || target === 'stools') && (CHANGEV.test(t) || color || /\b(chiavari|ghost|cross ?back|velvet|wooden|wood|acrylic|clear|rattan|metal)\b/.test(t))) {
    return [A(target === 'stools' ? 'stools' : 'chairs', { value: t.replace(/\b(make|change|turn|use|swap|switch|replace|set|the|all|to|for|with|into|chairs?|stools?|instead)\b/g, ' ').replace(/\s+/g, ' ').trim(), color })];
  }
  if (target === 'tables' && (CHANGEV.test(t) || /\b(round|oval|long|square|rectangular|serpentine|mirror|glass|marble|wood)\b/.test(t)) && !ADDV.test(t)) {
    return [A('tables', { value: t.replace(/\b(make|change|turn|use|swap|switch|replace|set|the|all|to|for|with|into|dining|tables?|instead)\b/g, ' ').replace(/\s+/g, ' ').trim() })];
  }
  // adding single things the auto layout knows how to place
  if (target && ADDV.test(t) && ['cake', 'dj', 'buffet', 'easel', 'columns', 'runway'].includes(target)) return [A('add_part', { target })];
  if (target && ADDV.test(t) && target === 'tables' && !/\b(coffee|side|end|console|cake|gift|serving|kids?|children'?s?)\s+tables?\b/.test(t)) {
    const n = /(\d{1,3})\s*(more\s*)?tables?/.exec(t);
    return [A('add_tables', { number: n ? +n[1] : 1 })];
  }
  // "remove the piano": a piece I only know by its name in the room
  if (REMOVE.test(t)) {
    const what = t.replace(REMOVE, ' ').replace(/\b(the|all|every|any|those|these|that|this|my|our)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (what) return [{ ...A('remove', { value: what }), weak: true }];
  }
  // "add a chocolate fountain": not something I know by heart. Marked weak: with the AI helper it is looked up and
  // built; without it the closest catalog piece is used.
  const add = /^(?:please\s+)?(?:can you\s+|could you\s+|i\s+(?:want|need|would like|'?d like)\s+(?:to\s+(?:add|have|put)\s+)?|let'?s\s+(?:add|have)\s+)?(?:add|put|place|install|bring|include|set\s*up|create|build|make me|give me)?\s*(.+)$/.exec(t);
  if (ADDV.test(t) || /^(build|make me)\b/.test(t)) {
    let what = (add ? add[1] : t).replace(/^(a|an|the|some)\s+/, '').trim();
    const n = /^(\d{1,2})\s+/.exec(what); if (n) what = what.slice(n[0].length);
    const PL = [['stage_sides', /\b(on\s+)?(both|either|each)\s+sides?\s+of\s+the\s+stage\b/], ['entrance_sides', /\b(on\s+)?(both|either|each)\s+sides?\s+of\s+the\s+(entrance|doors?)\b/], ['dance_sides', /\b(on\s+)?(both|either|each)\s+sides?\s+of\s+the\s+dance\s*floor\b/],
      ['stage', /\bon\s+(the\s+)?stage\b/], ['stage_left', /\b(next\s+to|near|beside|by|left\s+of)\s+the\s+stage\b/], ['dance', /\b(on|in\s+the\s+middle\s+of)\s+the\s+dance\s*floor\b/], ['dance_edge', /\b(next\s+to|near|beside|by|around)\s+the\s+dance\s*floor\b/], ['dance_behind', /\bbehind\s+the\s+dance\s*floor\b/],
      ['entrance', /\b(at|by|near|next\s+to|beside)\s+the\s+(entrance|doors?|foyer)\b/], ['corners', /\bin\s+(the|each|every|all)\s+(four\s+)?corners?\b/], ['kosha', /\b(next\s+to|near|beside|by)\s+the\s+kosha\b/], ['center', /\bin\s+the\s+(middle|cent(er|re))(\s+of\s+the\s+room)?\b/],
      ['left', /\b(on|along|against)\s+the\s+left(\s+(wall|side))?\b/], ['right', /\b(on|along|against)\s+the\s+right(\s+(wall|side))?\b/], ['back', /\b(on|along|against|at)\s+the\s+back(\s+wall)?\b/]];
    let place = null;
    for (const [k, re] of PL) if (re.test(what)) { place = k; what = what.replace(re, ' ').replace(/\s+/g, ' ').trim(); break; }
    if (what) return [{ ...A('add_item', { value: what, number: n ? +n[1] : place && /_sides$/.test(place) ? 2 : place === 'corners' ? 4 : 1, place }), weak: true }];
  }
  return null;
}

// Pieces known by name, so "add a moon arch behind the dance floor" finds the arch and not the dance floor.
const PIECES = [
  ['d-flowerwall', /\bflower ?walls?\b|\bwall of flowers\b/], ['d-arch', /\bflower arch\b|\bfloral arch\b/], ['d-moon', /\bmoon( arch)?\b/], ['d-flowercloud', /\bflower clouds?\b|\bcloud of flowers\b/], ['d-hoop', /\bhoops?\b/], ['d-flowerlier', /\bflower chandeliers?\b/], ['d-chandelier', /\bchandeliers?\b/], ['d-lanternsky', /\b(paper|chinese) lanterns?\b|\blantern sky\b/], ['d-greenery', /\bhanging green(ery)?\b|\bgreenery\b/],
  ['d-fairycurtain', /\bfairy( |-)?lights? curtains?\b|\bcurtain of (fairy )?lights\b|\blight curtains?\b/], ['d-mirrorball', /\b(mirror|disco) ?balls?\b/], ['d-lowfog', /\b(low |ground )?fog\b|\bdry ice\b|\bdancing on clouds\b/], ['d-coldspark', /\bcold ?-?sparks?\b|\bspark(ler)?s?( machines?)?\b|\bfireworks?\b/], ['d-bubbles', /\bbubbles?( machine)?\b/], ['d-followspot', /\bfollow ?-?spots?\b/], ['d-parlight', /\bpar( |-)?lights?\b|\bled pars?\b/],
  ['d-neon', /\bneon\b/], ['d-letters', /\b(light ?-?up |giant |big |love )?letters\b/], ['d-seatchart', /\bseating (chart|board)\b|\bfind your seat\b/], ['d-mirrorsign', /\bmirror (welcome )?sign\b/],
  ['d-band', /\b(live )?band\b/], ['d-piano', /\bpiano\b/], ['d-harp', /\bharp\b/], ['d-lectern', /\blectern\b|\bpodium\b/], ['d-micstand', /\bmic(rophone)?s?( stands?)?\b/], ['d-jib', /\b(camera )?crane\b|\bjib\b/], ['d-camera', /\bcameras?\b(?!.*\bbooth)/],
  ['d-booth', /\bphoto ?-?booths?\b/], ['d-photobooth', /\bphoto (wall|corner|backdrop)\b/], ['d-dessert', /\b(dessert|sweets?|candy)( table| bar)?\b/], ['d-chocolate', /\bchocolate fountain\b/], ['d-champagne', /\b(glass|champagne) (tower|pyramid)\b/], ['d-coffee', /\b(arabic )?coffee( station| corner| bar)?\b(?! table)/], ['d-juice', /\bjuice( bar)?\b/], ['d-fruit', /\bfruits?\b/], ['d-icesculpt', /\bice sculptures?\b/], ['d-foodstation', /\b(live cooking|cooking|food|chef('s)?) (station|corner|table)\b/],
  ['d-kids', /\b(kids?|children)('s|s)?( corner| table| area)?\b/], ['d-highchair', /\bhigh ?-?chairs?\b/], ['d-giftbox', /\b(gift|envelope|money) ?box(es)?\b/], ['d-gift', /\b(gift|guest ?book) table\b/], ['d-stanchions', /\brope( barriers?)?\b|\bstanchions?\b/], ['d-coatrack', /\bcoat ?racks?\b/], ['d-extinguisher', /\bfire extinguishers?\b/],
  ['d-swing', /\bswing\b/], ['d-fountain', /\bwater fountain\b|\bfountain\b/], ['d-balloons', /\bballoons?\b/], ['d-gate', /\bflower gate\b|\bentrance gate\b/], ['d-hedge', /\bhedges?\b/], ['d-palms', /\bpalms?( trees?)?\b/], ['d-petals', /\bpetals?\b/], ['d-lanterns', /\blanterns?\b/], ['d-meadow', /\bmeadows?\b/], ['d-aisleflowers', /\baisle flowers?\b/], ['d-throne', /\bthrones?\b/], ['d-carpet', /\b(aisle|red|white) carpet\b/], ['d-candelabra', /\bfloor candelabras?\b/],
];
const HANGS = new Set(['d-flowercloud', 'd-hoop', 'd-flowerlier', 'd-chandelier', 'd-lanternsky', 'd-greenery', 'd-mirrorball', 'd-lowfog', 'd-petals']);
// a whole look by name: "gold theme", "garden style"
const LOOKS = [['blue', /\bblue\b|\bnavy\b/], ['blush', /\b(blush|rose|pink)\b/], ['emerald', /\b(emerald|green (and|&) gold)\b/], ['burgundy', /\b(burgundy|wine|red)\b/], ['black', /\b(black|black tie)\b/], ['garden', /\b(garden|rustic|natural|boho|wood(en)?)\b/], ['crystal', /\b(crystal|silver)\b/], ['lilac', /\b(lilac|purple|lavender)\b/], ['whitegold', /\b(white|gold|classic)\b/]];
const VERB = /^(please\s+)?(remove|delete|clear|take out|take away|get rid of|hide|add|put|place|install|make|change|turn|use|apply|set|show|select)\b/;
// A whole message: split on "and", commas, "then"; a part with no verb borrows the one before ("remove tables and chairs").
export function parse(text) {
  const parts = String(text || '').split(/\s*(?:[,;\n]|\band then\b|\bthen\b|\balso\b)\s*|\s+and\s+(?=(?:please\s+)?(?:remove|delete|clear|take|get|hide|add|put|place|install|make|change|turn|use|apply|set|show|select|switch|give|no|undo|redo|open|draping|full|led|screen)\b)/i).filter((p) => p && p.trim());
  const out = [], failed = [];
  let lastVerb = '';
  for (let part of parts) {
    // "remove tables and chairs": split once more on plain "and" between targets
    const sub = part.split(/\s+and\s+/i);
    const pieces = sub.length > 1 && sub.every((x, i) => i === 0 || (targetIn(normalize(x)) && !VERB.test(normalize(x)) && !colorIn(normalize(x)))) ? sub : [part];
    for (let p of pieces) {
      const n = normalize(p), v = VERB.exec(n);
      if (v) lastVerb = v[2];
      let acts = parseClause(p);
      if (!acts && !v && lastVerb) acts = parseClause(lastVerb + ' ' + p);
      if (acts) out.push(...acts); else failed.push(p.trim());
    }
  }
  return { actions: out, failed };
}

export const EXAMPLES = [
  'remove all tables', 'remove the stools and high tables', 'apply full blue draping', 'drape the walls in white with tie-backs', 'ceiling drapes canopy in navy',
  'make the drapes champagne', 'no draping', 'add an 8 by 4 m screen behind the dance floor', 'add screens on both sides 4 x 2.5', 'make the screen 10 by 5',
  'remove screens', '350 guests', '10 seats per table', 'floor length white table cloths', 'blue flowers', 'tall centerpieces', 'gold chairs',
  'check my plan', 'fix the plan', 'play the evening', 'view from table 5', 'show walkways', 'planner pack',
  'black dance floor 10 m', 'uplights blue', 'dance lighting', 'plan view', 'how many chairs', 'open quantities', 'undo',
];
