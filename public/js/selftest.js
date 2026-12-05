'use strict';
// Automatische zelftest: open index.html?test=1&days=30 . Bouwt een camping, spoelt dagen door en logt de uitkomst.
window.runSelfTest = function () {
  const params = new URLSearchParams(location.search), days = +(params.get('days') || 20);
  const log = (...a) => console.log('[SELFTEST]', ...a);
  const errors = [];
  window.addEventListener('error', e => { errors.push(e.message + ' @' + e.filename + ':' + e.lineno); });
  const perf = () => {
    // prestatiemeting: ms per frame (tekenen) en per simulatiestap, met onderdelen uitgeschakeld om te zien waar de tijd zit
    const measure = (fn, n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) fn(); return +((performance.now() - t0) / n).toFixed(2); };
    const draw = () => Render.draw(Game.time, 0.016);
    const res = { gasten: Guests.guests.size, objecten: World.objects.size, canvas: Render.canvas.width + 'x' + Render.canvas.height, dpr: Render.dpr };
    const z0 = Render.cam.zoom, t0 = Game.t, w0 = Game.weather; Game.t = 0.5; Game.weather = 'zon'; Render.cam.zoom = 1; UI.tool = null;
    draw(); res['draw z1'] = measure(draw, 40);
    Render.cam.zoom = 0.6; draw(); res['draw z0.6'] = measure(draw, 40); Render.cam.zoom = 1;
    Game.t = 0.1; res['draw nacht'] = measure(draw, 40); Game.t = 0.5;
    Game.weather = 'regen'; res['draw regen'] = measure(draw, 40); Game.weather = 'zon';
    const keep = { g: Guests.guests, s: Staff.list, a: Animals.list, o: World.objects };
    Guests.guests = new Map(); Staff.list = new Map(); Animals.list = new Map(); res['draw zonder entiteiten'] = measure(draw, 40);
    const mini0 = Render.drawMinimap; Render.drawMinimap = () => {}; World.objects = new Map(); res['draw alleen grond'] = measure(draw, 40); Render.drawMinimap = mini0;
    Guests.guests = keep.g; Staff.list = keep.s; Animals.list = keep.a; World.objects = keep.o;
    const mini = Render.drawMinimap; Render.drawMinimap = () => {}; res['draw zonder minimap'] = measure(draw, 40); Render.drawMinimap = mini;
    res['minimap'] = measure(() => Render.drawMinimap(), 10);
    res['step'] = measure(() => Game.step(1 / 60), 600);
    res['draw z1 opnieuw'] = measure(draw, 40); res['chunks'] = Render.chunks ? Render.chunks.size + '/' + Math.round(Render.chunkMem / 1048576) + 'MB' : '-';
    Render.cam.zoom = z0; Game.t = t0; Game.weather = w0;
    log('perf', JSON.stringify(res));
  };
  try {
    const ex = World.entrance.x, ey = World.entrance.y, Y = y => ey - (39 - y); // oude testcoördinaten (kaart 40 hoog) naar relatief t.o.v. de ingang
    const path = DATA.items.grindpad;
    if (params.get('scenario') === 'groot') {
      // schaaltest: honderden plekken in een raster met voorzieningen verspreid, zoals spelers met grote campings
      Game.money = 1e8; Game.buyLand('n'); Game.buyLand('n'); Game.money = 1e8;
      const ow = World.owned, gx0 = ow.x0 + 1, gx1 = ow.x1 - 2, gy0 = ow.y0 + 2;
      const layG = (x, y) => { const o = World.objAt(x, y); if (o) Game.demolishObject(o); if (World.terrain[World.idx(x, y)] === 2) World.setTerrain(x, y, 0); Game.build(path, x, y); };
      const putG = (id, x, y) => { const d = DATA.items[id]; for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) { if (!World.inb(x + dx, y + dy)) return false; const o = World.objAt(x + dx, y + dy); if (o) Game.demolishObject(o); if (World.terrain[World.idx(x + dx, y + dy)] === 2) World.setTerrain(x + dx, y + dy, 0); } return !!Game.build(d, x, y); };
      for (let y = ey; y >= gy0; y--) layG(ex, y);
      putG('receptie', ex + 1, ey - 3); putG('parkeerplaats', ex - 3, ey - 3);
      let row = 0;
      for (let y = gy0 + 2; y <= ey - 6; y += 5, row++) {
        for (let x = gx0; x <= gx1; x++) layG(x, y);
        for (let x = gx0; x <= gx1; x += 8) putG('lantaarn', x, y);
        let slot = 0;
        for (let x = gx0; x + 1 <= gx1; x += 2, slot++) {
          if (Math.abs(x - ex) <= 1) continue;
          const k = (slot + row * 3) % 12;
          if (k === 0) { putG('sanitairgebouw', x, y + 1); x += 2; continue; }
          if (k === 4) { putG(row % 2 ? 'snackbar' : 'bakker', x, y + 1); putG('prullenbak', x, y); continue; }
          if (k === 8 && row % 3 === 0) { putG(['speeltuin', 'trampoline', 'volleybalveld', 'midgetgolf', 'jeudeboules', 'tafeltennis', 'kampvuurplaats', 'dierenweide'][(slot / 4 | 0) % 8], x, y + 1); continue; }
          if (k === 8 && row % 3 === 1) { putG(['restaurant', 'winkeltje', 'pizzeria', 'recreatiezaal', 'ijssalon', 'toiletunit'][(slot / 4 | 0) % 6], x, y + 1); x += 2; continue; }
          putG(k % 3 === 1 ? 'caravanplek' : 'tentplek', x, y + 1);
          if (y - 2 > gy0) putG(k % 3 === 2 ? 'caravanplek' : 'tentplek', x, y - 2);
        }
      }
      for (let i = 0; i < 10; i++) Staff.hire('schoonmaker'); for (let i = 0; i < 4; i++) Staff.hire('monteur'); for (let i = 0; i < 4; i++) Staff.hire('tuinman'); for (let i = 0; i < 3; i++) Staff.hire('animator');
      let cnt = {}; for (const o of World.objects.values()) { const d = DATA.items[o.type]; if (d.kind === 'spot' || d.kind === 'facility') cnt[o.type] = (cnt[o.type] || 0) + 1; }
      log('groot-scenario gebouwd', JSON.stringify(cnt), 'eigendom', World.ownedW() + 'x' + World.ownedH());
      Game.money = 200000;
      const t0 = performance.now();
      for (let d = 0; d < days; d++) for (let s = 0; s < DATA.DAY_SECONDS; s += 0.05) Game.step(0.05);
      log('na', days, 'dagen in', Math.round(performance.now() - t0), 'ms');
      const st = Game.stats, gs = [...Guests.guests.values()];
      const hist = [0, 0, 0, 0, 0]; let needsum = { hunger: 0, hygiene: 0, fun: 0, energy: 0 }; const states = {};
      for (const g of gs) { hist[Math.min(4, Math.floor(g.happy / 20))]++; for (const k in needsum) needsum[k] += g.needs[k]; states[g.state] = (states[g.state] || 0) + 1; }
      log('gasten', gs.size || gs.length, 'tevredenheid-histogram (0-20,20-40,...)', JSON.stringify(hist), 'gem. behoeften', JSON.stringify(Object.fromEntries(Object.entries(needsum).map(([k, v]) => [k, Math.round(v / Math.max(1, gs.length))]))), 'staten', JSON.stringify(states));
      log('rating', Math.round(Econ.rating), 'vertrokken', st.departed, 'blij', st.happyDepartures, 'vol', st.turnedAwayFull, 'rij', st.queueGiveUps, 'kapot', st.breakdowns);
      log('beslissingen', JSON.stringify(st.dec), 'gebruik', JSON.stringify(st.uses));
      const cmp = {}; for (const g of gs) for (const k in (g.complaints || {})) cmp[k] = (cmp[k] || 0) + g.complaints[k]; log('klachten nu', JSON.stringify(cmp));
      let full = 0, uses = 0; for (const o of World.objects.values()) { full += o.fullYesterday || 0; uses += o.usesYesterday || 0; } log('gisteren bezoeken', uses, 'vol', full);
      log('advies', JSON.stringify(UI.adviceList()));
      log('vertrekken', JSON.stringify((st.departLog || []).slice(0, 6)));
      Render.draw(Game.time, 0.016); Game.speed = 0; UI.updateHud();
      if (params.get('perf')) perf(); log('errors', JSON.stringify(errors)); log('DONE'); return;
    }
    if (params.get('scenario') === 'start') {
      // realistische start: standaard kapitaal, bescheiden camping
      const lay0 = (x, y) => { const o = World.objAt(x, y); if (o) Game.demolishObject(o); if (World.terrain[World.idx(x, y)] === 2) World.setTerrain(x, y, 0); Game.build(path, x, y); };
      const put0 = (id, x, y) => { const d = DATA.items[id]; for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) { const o = World.objAt(x + dx, y + dy); if (o) Game.demolishObject(o); if (World.terrain[World.idx(x + dx, y + dy)] === 2) World.setTerrain(x + dx, y + dy, 0); } if (!Game.build(d, x, y)) log('kon niet plaatsen', id); };
      for (let y = ey; y >= Y(24); y--) lay0(ex, y);
      for (let x = ex - 9; x <= ex + 9; x++) lay0(x, Y(26));
      put0('receptie', ex + 1, ey - 4); put0('sanitairgebouw', ex - 4, Y(23)); for (let x = ex - 4; x < ex; x++) lay0(x, Y(25)); put0('snackbar', ex + 1, Y(24));
      for (let i = 0; i < 3; i++) { put0('tentplek', ex - 9 + i * 3, Y(27)); put0('caravanplek', ex + 1 + i * 3, Y(27)); }
      put0('prullenbak', ex, Y(30)); put0('bankje', ex - 1, Y(26)); for (let i = 0; i < 4; i++) put0('eik', ex - 8 + i * 4, Y(29));
      Staff.hire('schoonmaker');
      log('start-scenario: geld na bouwen', Math.round(Game.money), 'objecten', World.objects.size);
      const months = [];
      for (let d = 0; d < days; d++) { for (let s = 0; s < DATA.DAY_SECONDS; s += 0.05) Game.step(0.05); if ((Game.day % DATA.DAYS_PER_MONTH) === 0) { const L = Econ.ledger.prev; months.push(DATA.months[(Game.month + 11) % 12] + ': inkomsten ' + Math.round(Econ.sum(L.inc)) + ' uitgaven ' + Math.round(Econ.sum(L.exp)) + ' kas ' + Math.round(Game.money)); } }
      log('maanden', JSON.stringify(months));
      const st = Game.stats;
      log('geld', Math.round(Game.money), 'rating', Math.round(Econ.rating), 'gasten totaal', st.totalGuests, 'vertrokken', st.departed, 'blij', st.happyDepartures, 'vol', st.turnedAwayFull, 'prijs', st.turnedAwayPrice, 'kapot', st.breakdowns, 'rij', st.queueGiveUps);
      log('vertrekken', JSON.stringify((st.departLog || []).slice(0, 6)));
      log('gebruik', JSON.stringify(st.uses), 'beslissingen', JSON.stringify(st.dec));
      let nd = { hunger: 0, hygiene: 0, fun: 0, energy: 0, happy: 0, n: 0 }; for (const g of Guests.guests.values()) { for (const k in g.needs) nd[k] += g.needs[k]; nd.happy += g.happy; nd.n++; } log('gem. behoeften', JSON.stringify(Object.fromEntries(Object.entries(nd).map(([k, v]) => [k, k === 'n' ? v : Math.round(v / Math.max(1, nd.n))]))));
      const cmp = {}; for (const g of Guests.guests.values()) for (const k in (g.complaints || {})) cmp[k] = (cmp[k] || 0) + g.complaints[k]; log('klachten nu', JSON.stringify(cmp));
      Render.draw(Game.time, 0.016); Game.speed = 0; UI.updateHud();
      if (params.get('perf')) perf(); log('errors', JSON.stringify(errors)); log('DONE'); return;
    }
    Game.money = 1e6;
    // hoofdpad omhoog + dwarspaden
    const lay = (x, y) => { const o = World.objAt(x, y); if (o) Game.demolishObject(o); if (World.terrain[World.idx(x, y)] === 2) World.setTerrain(x, y, 0); Game.build(path, x, y); };
    for (let y = ey; y >= Y(6); y--) lay(ex, y);
    for (const yy of [Y(10), Y(18), Y(26)]) for (let x = ex - 12; x <= ex + 12; x++) lay(x, yy);
    const put = (id, x, y, mirror) => { const d = DATA.items[id]; const w = mirror ? d.h : d.w, h = mirror ? d.w : d.h; for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const o = World.objAt(x + dx, y + dy); if (o) Game.demolishObject(o); if (World.terrain[World.idx(x + dx, y + dy)] === 2) World.setTerrain(x + dx, y + dy, 0); } const r = Game.build(d, x, y, mirror); if (!r) log('kon niet plaatsen', id, x, y, World.canPlace(d, x, y, mirror).reason); return r; };
    put('receptie', ex + 1, ey - 4); put('slagboom', ex, ey - 2); put('parkeerplaats', ex - 3, ey - 4);
    put('sanitairgebouw', ex - 4, Y(11)); put('restaurant', ex + 1, Y(11)); put('winkeltje', ex + 5, Y(11)); put('snackbar', ex - 7, Y(11));
    put('zwembad', ex + 1, Y(19)); put('speeltuin', ex - 3, Y(19)); put('trampoline', ex - 5, Y(19)); put('kampvuurplaats', ex + 5, Y(19)); put('recreatiezaal', ex + 7, Y(19));
    put('midgetgolf', ex - 8, Y(19)); put('volleybalveld', ex - 11, Y(19)); put('jeudeboules', ex - 8, Y(25));
    // staplekken langs pad y=26 en y=10
    for (let i = 0; i < 5; i++) { put('tentplek', ex - 12 + i * 3, Y(27)); if (i < 4) put('caravanplek', ex + 1 + i * 3, Y(27)); } put('comfortplek', ex + 10, Y(23));
    for (let i = 0; i < 4; i++) { put('trekkershut', ex - 12 + i * 3, Y(8)); put('glampingtent', ex + 1 + i * 3, Y(8)); }
    put('stacaravan', ex - 12, Y(24)); put('chalet', ex + 9, Y(23)); put('pipowagen', ex + 6, Y(25));
    for (let i = 0; i < 6; i++) { put('lantaarn', ex, ey - 3 - i * 4); put('prullenbak', ex - 2 + (i % 2) * 4, Y(18)); }
    put('bankje', ex + 1, Y(26)); put('picknicktafel', ex - 5, Y(25)); put('bankje', ex + 3, Y(10)); put('informatiebord', ex - 1, Y(18)); put('fietsverhuur', ex - 2, Y(17)); put('skelterverhuur', ex + 1, Y(17)); put('toiletunit', ex + 4, Y(17)); put('wasserette', ex + 6, Y(17)); put('dierenweide', ex - 7, Y(16)); put('tafeltennis', ex - 2, Y(9));
    for (let i = 0; i < 12; i++) put(['eik', 'den', 'berk', 'bloemperk', 'struik', 'heg'][i % 6], ex - 14 + i * 2, Y(29));
    // nieuwe gebouwen
    put('pizzeria', ex + 8, Y(11)); put('bakker', ex + 11, Y(11)); put('ijssalon', ex - 9, Y(11));
    put('binnenzwembad', ex + 10, Y(19)); put('camperservice', ex + 4, Y(19));
    put('bowlingbaan', ex + 8, Y(16)); put('binnenspeeltuin', ex + 11, Y(16)); put('bioscoop', ex - 11, Y(16)); put('fitness', ex - 4, Y(16)); put('afvalstation', ex - 13, Y(17));
    // draaien / verplaatsen / grond / slots
    const rot = put('stacaravan', ex + 13, Y(21), true); log('gedraaid geplaatst', !!rot && rot.w === 2 && rot.h === 3 && rot.mirror === true);
    const mv = World.listByType('tafeltennis')[0]; log('verplaatst', !!mv && Game.moveObject(mv, ex - 4, Y(9), false) && mv.x === ex - 4 && World.objAt(ex - 4, Y(9)) === mv);
    const rec = World.listByType('receptie')[0]; Game.rotateObject(rec); log('receptie gedraaid', rec.mirror === true && World.objAt(rec.x + 1, rec.y + 1) === rec);
    const ow0 = World.ownedH(); const landOk = Game.buyLand('n'); log('grond gekocht', landOk, 'hoogte', ow0, '->', World.ownedH(), 'volgende strook', Util.euro(World.landCost('n')), 'west', Util.euro(World.landCost('w')));
    log('padobject-randen', JSON.stringify(World.listByType('prullenbak').map(o => World.edgeVariant(o))), JSON.stringify(World.listByType('lantaarn').map(o => World.edgeVariant(o))));
    for (const k of ['geit', 'schaap', 'kip', 'koe', 'pony', 'konijn']) { const x = ex - 14 + Math.floor(Math.random() * 28), y = Y(31) + Math.floor(Math.random() * 4); if (World.canPlace(DATA.items[k], x, y).ok) Game.build(DATA.items[k], x, y); }
    Staff.hire('schoonmaker'); Staff.hire('schoonmaker'); Staff.hire('monteur'); Staff.hire('animator'); if (!params.get('notuinman')) Staff.hire('tuinman');
    [...Staff.list.values()].find(s => s.role === 'schoonmaker').focus = 'sanitair';
    if (params.get('month')) { const m = +params.get('month'); Game.day = ((m - DATA.START_MONTH + 12) % 12) * DATA.DAYS_PER_MONTH; Sprites.season = DATA.seasonOf(Game.month); Sprites.clearSeasonal(); Econ.rollWeather(); }
    Game.money = 60000;
    log('gebouwd: objecten', World.objects.size, 'padtegels', World.pathTileCount(), 'bereikbaar receptie', World.listByType('receptie').every(o => World.isReachable(o)));
    if (params.get('trace')) {
      const p = Guests.createParty('tent'); if (!p) { log('geen party'); return; }
      const g = Guests.guests.get(p.members[0]); g.needs.hunger = 70; g.needs.fun = 10; g.needs.energy = 10; g.needs.hygiene = 10;
      let last = '';
      for (let s = 0; s < 90; s += 0.05) { Game.step(0.05); const k = g.state + '/' + g.goal + '/' + g.goalObj + '/' + (g.route ? g.route.length - g.ri : '-') + '/' + (g.dest ? 'dest' : '-') + '/' + g.phase2; if (k !== last) { last = k; log('t=' + s.toFixed(1), k, 'pos', g.x.toFixed(1), g.y.toFixed(1), 'needs', Object.values(g.needs).map(v => v | 0).join(','), 'happy', g.happy | 0, 'inside', g.insideObj, 'use', g.useObj); } if (!Guests.guests.has(g.id)) { log('gast weg'); break; } }
      log('thoughts', JSON.stringify(g.thoughts));
      return;
    }
    const doelMeldingen = {}; const origNotify = UI.notify.bind(UI); UI.notify = (m, t) => { if (m.startsWith('Doel behaald')) doelMeldingen[m] = (doelMeldingen[m] || 0) + 1; return origNotify(m, t); };
    const t0 = performance.now();
    const total = days * DATA.DAY_SECONDS; let steps = 0;
    for (let s = 0; s < total; s += 0.05) { Game.step(0.05); steps++; if ((steps % 2000) === 0) { Render.draw(Game.time, 0.05); } }
    const ms = performance.now() - t0;
    const st = Game.stats;
    let stuck = 0, states = {}; for (const g of Guests.guests.values()) { states[g.state] = (states[g.state] || 0) + 1; if (g.state === 'stuck') stuck++; }
    log('na', days, 'dagen in', Math.round(ms), 'ms;', steps, 'stappen');
    log('doelmeldingen', JSON.stringify(doelMeldingen), 'doelen', JSON.stringify(Game.milestones));
    log('geld', Math.round(Game.money), 'rating', Math.round(Econ.rating), 'sterren', Econ.stars());
    log('gasten nu', Guests.guests.size, 'gezelschappen', Guests.parties.size, 'totaal ontvangen', st.totalGuests, 'vertrokken', st.departed, 'blij', st.happyDepartures);
    log('gemist: vol', st.turnedAwayFull, 'prijs', st.turnedAwayPrice, 'geenreceptie', st.noReception, 'types', JSON.stringify(st.missedType), 'rij', st.queueGiveUps, 'kapot', st.breakdowns, 'afval opgeruimd', st.litterPicked, 'afval nu', World.totalLitter());
    log('staten', JSON.stringify(states), 'stuck', stuck);
    const unreach = [...World.objects.values()].filter(o => { const d = DATA.items[o.type]; return (d.kind === 'spot' || (d.kind === 'facility' && d.service)) && !World.isReachable(o); }).map(o => o.type + '@' + o.x + ',' + o.y);
    log('onbereikbaar', JSON.stringify(unreach));
    const occ = {}; for (const o of World.objects.values()) { const d = DATA.items[o.type]; if (d.kind === 'spot') { occ[o.type] = occ[o.type] || [0, 0]; occ[o.type][1]++; if (o.occupant) occ[o.type][0]++; } }
    log('bezetting per type', JSON.stringify(occ));
    { let n = 0, sum = 0, wild = 0; for (const o of World.objects.values()) { if (DATA.items[o.type].care) { n++; sum += World.careOf(o); if (World.careOf(o) < 40) wild++; } } const tm = [...Staff.list.values()].filter(s => s.role === 'tuinman'); log('verzorging gem.', Math.round(sum / Math.max(1, n)), 'verwilderd', wild, 'van', n, 'tuinman taken', JSON.stringify(tm.map(s => s.tasksDone + '/' + s.state + '/' + s.task))); }
    log('advies', JSON.stringify(UI.adviceList()));
    if (Render.chunks) { // grondcache: blok wordt ongeldig bij pad/terrein-wijziging en daarna opnieuw gemaakt; stilstaand beeld geeft dezelfde handtekening
      Render.draw(Game.time, 0.016); const n0 = Render.chunks.size, S = Render.groundScale();
      const [ctx3, cty3] = Render.screenToTile(Render.W / 2, Render.H / 2); const tx = Math.floor(ctx3), ty = Math.floor(cty3), key = Math.floor(tx / 8) + ',' + Math.floor(ty / 8) + ',' + S + '|' + Sprites.season;
      const had = Render.chunks.has(key); World.setTerrain(tx, ty, World.terrain[World.idx(tx, ty)]); const gone = !Render.chunks.has(key); Render.draw(Game.time, 0.016); const back = Render.chunks.has(key);
      const sig1 = Render.viewSignature(), sig2 = Render.viewSignature(); Render.hover = [tx, ty]; const sig3 = Render.viewSignature();
      log('grondcache', n0, 'blokken', Math.round(Render.chunkMem / 1048576) + 'MB', 'schaal', S, 'ongeldig na wijziging', had && gone, 'terug na tekenen', back, 'handtekening stabiel', sig1 === sig2, 'verandert bij hover', sig3 !== sig1, 'fps-doel', Game.targetFps());
    }
    log('sanitair vervuiling', JSON.stringify([...World.objects.values()].filter(o => DATA.items[o.type].dirtRate).map(o => o.type + ':' + Math.round(o.dirt))), 'schoonmakers', JSON.stringify([...Staff.list.values()].filter(s => s.role === 'schoonmaker').map(s => s.focus + '/' + s.task)));
    log('ledger', JSON.stringify(Econ.ledger.cur), JSON.stringify(Econ.ledger.prev));
    log('breakdown', JSON.stringify(Econ.breakdown));
    log('gebruik', JSON.stringify(st.uses), 'beslissingen', JSON.stringify(st.dec));
    log('vertrekken', JSON.stringify((st.departLog || []).slice(0, 5)));
    const thoughts = {}; for (const g of Guests.guests.values()) for (const t of g.thoughts) thoughts[t.t] = (thoughts[t.t] || 0) + 1;
    log('gedachten', JSON.stringify(Object.entries(thoughts).sort((a, b) => b[1] - a[1]).slice(0, 12)));
    // render-test met verschillende tijden
    for (const tt of [0.1, 0.5, 0.8, 0.95]) { Game.t = tt; Render.draw(Game.time, 0.016); }
    Game.t = +(params.get('t') || 0.55);
    Game.weather = params.get('weather') || Game.weather;
    if (params.get('zoom')) Render.cam.zoom = +params.get('zoom');
    Render.draw(Game.time, 0.016);
    // save/load roundtrip
    const s = Game.serialize(); const ok = Game.loadFromString(s); log('save/load', ok, 'bytes', s.length, 'gasten na load', Guests.guests.size, 'eigendom', JSON.stringify(World.owned), 'ingang', JSON.stringify(World.entrance));
    Game.save(); log('slots', JSON.stringify(Game.listSlots().map(m => m && m.name + '/' + m.date)), 'load slot', Game.load(Game.slot));
    for (let s2 = 0; s2 < 20; s2 += 0.05) Game.step(0.05);
    Game.t = +(params.get('t') || 0.55);
    if (params.get('cx')) { const [wx, wy] = Render.tileToWorld(ex + (+params.get('cx')), ey - (+params.get('cy'))); Render.cam.x = wx; Render.cam.y = wy; }
    Render.draw(Game.time, 0.016);
    Game.speed = 0;
    UI.updateHud();
    if (params.get('share')) {
      // deelafbeelding (Open Graph): spel zonder HUD met titelkaart; schermafdruk maken op 1200×630, zie README
      for (const id of ['hud', 'toolbar', 'minimap-wrap', 'hint', 'toasts']) document.getElementById(id).style.display = 'none';
      if (params.get('zoom')) Render.cam.zoom = +params.get('zoom');
      Render.draw(Game.time, 0.016);
      const ov = document.createElement('div'); ov.id = 'share-overlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:50;pointer-events:none;font-family:"Segoe UI",system-ui,-apple-system,Roboto,sans-serif;background:linear-gradient(to top,rgba(8,18,8,0.93) 0%,rgba(8,18,8,0.72) 24%,rgba(8,18,8,0) 48%)';
      ov.innerHTML = '<div style="position:absolute;left:52px;right:52px;bottom:42px;display:flex;justify-content:space-between;align-items:flex-end;gap:24px">'
        + '<div><div style="font-size:76px;font-weight:800;line-height:1;white-space:nowrap;color:#f6d365;text-shadow:0 4px 0 rgba(0,0,0,0.45),0 10px 30px rgba(0,0,0,0.6);letter-spacing:-1px">⛺ Camping Tycoon</div>'
        + '<div style="font-size:33px;font-weight:600;color:#f2efe6;margin-top:16px;text-shadow:0 2px 10px rgba(0,0,0,0.7)">Bouw de gezelligste camping van Nederland</div>'
        + '<div style="display:flex;gap:10px;margin-top:20px;font-size:21px;font-weight:600;color:#e8e3d4">' + ['Gratis in je browser', 'Geen installatie', 'Ook op tablet en telefoon'].map(t => '<span style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.22);border-radius:999px;padding:6px 16px">' + t + '</span>').join('') + '</div></div>'
        + '<div style="font-size:24px;font-weight:600;color:#b5b0a3;white-space:nowrap;text-shadow:0 2px 8px rgba(0,0,0,0.7)">jazo.github.io/camping-tycoon</div></div>';
      document.body.appendChild(ov);
    }
    if (params.get('panel') === 'gasten') UI.openModal('Gasten', b => UI.guestsPanel(b));
    if (params.get('panel') === 'fin') UI.openModal('Financiën', b => UI.financePanel(b));
    if (params.get('panel') === 'menu') UI.openModal('Menu', b => UI.menuPanel(b));
    if (params.get('cat')) UI.openCategory(params.get('cat'));
    if (params.get('sel') === 'guest') { const g = Guests.guests.values().next().value; if (g) { UI.select({ kind: 'guest', id: g.id }); UI.centerOn(g); } }
    if (params.get('input')) {
      const cv = Render.canvas, W = Render.W, H = Render.H;
      const ev = (type, x, y, extra) => cv.dispatchEvent(new MouseEvent(type, Object.assign({ clientX: x, clientY: y, bubbles: true, button: 0 }, extra || {})));
      const wev = (type, x, y, extra) => window.dispatchEvent(new MouseEvent(type, Object.assign({ clientX: x, clientY: y, bubbles: true, button: 0 }, extra || {})));
      const key = (k) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); };
      try {
        for (const c of DATA.categories) { UI.openCategory(c.id); UI.openCategory(null); }
        UI.openCategory('paden'); document.querySelector('#build-list .item').click(); log('tool', UI.tool && UI.tool.id);
        ev('mousedown', W / 2, H / 2); wev('mousemove', W / 2 + 40, H / 2 + 20); wev('mousemove', W / 2 + 80, H / 2 + 40); wev('mouseup', W / 2 + 80, H / 2 + 40);
        cv.dispatchEvent(new WheelEvent('wheel', { deltaY: -200, clientX: W / 2, clientY: H / 2, bubbles: true, cancelable: true }));
        cv.dispatchEvent(new WheelEvent('wheel', { deltaY: 300, clientX: W / 2, clientY: H / 2, bubbles: true, cancelable: true }));
        ev('mousedown', W / 2, H / 2, { button: 2 }); wev('mousemove', W / 2 - 30, H / 2 - 30); wev('mouseup', W / 2 - 30, H / 2 - 30, { button: 2 });
        key('Escape'); log('tool na esc', UI.tool);
        UI.openCategory('verhuur'); document.querySelector('#build-list .item').click(); document.querySelector('#toolbar .cat[data-cat="verhuur"]').click(); log('tool na sluiten via categorieknop', UI.tool, 'menu dicht', document.getElementById('buildpanel').classList.contains('hidden'));
        document.querySelector('#toolbar .cat[data-cat="slopen"]').click(); document.querySelector('#toolbar .cat[data-cat="slopen"]').click(); log('sloop uit na tweede klik', UI.tool);
        UI.openCategory('natuur'); document.querySelectorAll('#build-list .item')[0].click(); ev('mousedown', W / 2 + 100, H / 2 + 60); wev('mouseup', W / 2 + 100, H / 2 + 60); key('Escape'); key('Escape');
        UI.openCategory('dieren'); document.querySelectorAll('#build-list .item')[0].click(); ev('mousedown', W / 2 - 150, H / 2 + 90); wev('mouseup', W / 2 - 150, H / 2 + 90); key('Escape'); key('Escape');
        UI.openCategory('personeel'); document.querySelectorAll('#build-list .item')[2].click(); key('Escape');
        // selecteer object door te klikken op de receptie
        const rec = World.listByType('receptie')[0]; const [sx, sy] = Render.tileToScreen(rec.x + 1, rec.y + 1);
        ev('mousedown', sx, sy - 20); wev('mouseup', sx, sy - 20); log('selected', JSON.stringify(UI.selected));
        const g = Guests.guests.values().next().value; if (g) { const [gx, gy] = Render.tileToScreen(g.x, g.y); ev('mousedown', gx, gy - 8); wev('mouseup', gx, gy - 8); log('selected guest', JSON.stringify(UI.selected)); }
        for (const [t, f] of [['Financiën', b => UI.financePanel(b)], ['Gasten', b => UI.guestsPanel(b)], ['Personeel', b => UI.staffPanel(b)], ['Prijzen', b => UI.pricesPanel(b)], ['Doelen', b => UI.goalsPanel(b)], ['Menu', b => UI.menuPanel(b)]]) { UI.openModal(t, f); UI.refreshModal(); }
        UI.openModal('Prijzen', b => UI.pricesPanel(b)); document.querySelector('#modal-body .pm').click(); log('prijs na klik', Game.prices.tentplek); UI.closeModal();
        key(' '); key('1'); key('2'); key('3'); key('+'); key('-'); key('x'); key('Escape');
        UI.toggleFullscreen(); log('fullscreen-knop zonder fout', true);
        UI.openCategory('slopen'); const tree = [...World.objects.values()].find(o => DATA.items[o.type].kind === 'deco'); if (tree) { const [tx2, ty2] = Render.tileToScreen(tree.x + 0.5, tree.y + 0.5); ev('mousedown', tx2, ty2); wev('mouseup', tx2, ty2); log('tree removed', !World.objects.has(tree.id)); }
        const bld = World.listByType('wasserette')[0]; if (bld) { const [bx2, by2] = Render.tileToScreen(bld.x + 0.5, bld.y + 0.5); ev('mousedown', bx2, by2); wev('mouseup', bx2, by2); log('sloop vraagt bevestiging', !document.getElementById('confirm').classList.contains('hidden') && World.objects.has(bld.id)); document.getElementById('confirm-no').click(); log('geannuleerd, staat er nog', World.objects.has(bld.id)); ev('mousedown', bx2, by2); wev('mouseup', bx2, by2); document.getElementById('confirm-yes').click(); log('bevestigd, gesloopt', !World.objects.has(bld.id)); }
        const occ = [...World.objects.values()].find(o => DATA.items[o.type].kind === 'spot' && o.occupant); if (occ) { const before = [...Guests.guests.values()].filter(g => g.insideObj === occ.id && g.state !== 'walk').length; const nx = occ.x, ny = occ.y; Game.money = 1e6; const ok = (() => { UI.startMove(occ); const r = Game.moveObject(occ, nx, ny, occ.mirror); UI.moving = null; UI.setTool(null); return r; })(); log('bezette plek verplaatst', ok, 'gasten mee', [...Guests.guests.values()].filter(g => g.insideObj === occ.id && g.state !== 'walk').length === before, 'bezet gebleven', !!occ.occupant); }
        const gp = [...World.objects.values()].find(o => o.type === 'trampoline'); log('trampoline bereikbaar via gras', gp ? World.isReachable(gp) : 'geen');
        const bld2 = World.listByType('fitness')[0]; if (bld2) { Game.demolishAt(bld2.x, bld2.y, true); log('slepen over gebouw doet niets', World.objects.has(bld2.id) && document.getElementById('confirm').classList.contains('hidden')); }
        key('Escape');
        const stf = [...Staff.list.values()][0]; UI.select({ kind: 'staff', id: stf.id }); UI.updateInfo(); document.getElementById('info-fire').click(); log('ontslaan vraagt bevestiging', !document.getElementById('confirm').classList.contains('hidden') && Staff.list.has(stf.id)); document.getElementById('confirm-no').click(); UI.select(null);
        UI.openCategory('natuur'); document.querySelectorAll('#build-list .item')[1].click(); const nObj = World.objects.size;
        // zoek een vrije grastegel in beeld en tik daarop
        let free = null; for (let dy = -6; dy <= 6 && !free; dy++) for (let dx = -6; dx <= 6 && !free; dx++) { const [ctx2, cty2] = Render.screenToTile(W / 2, H / 2); const tx = Math.floor(ctx2) + dx, ty = Math.floor(cty2) + dy; if (World.canPlace(DATA.items.den, tx, ty).ok) free = [tx, ty]; }
        const [fsx, fsy] = free ? Render.tileToScreen(free[0] + 0.5, free[1] + 0.5) : [W / 2, H / 2];
        cv.dispatchEvent(new TouchEvent('touchstart', { touches: [new Touch({ identifier: 1, target: cv, clientX: fsx, clientY: fsy })], bubbles: true, cancelable: true }));
        cv.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [new Touch({ identifier: 1, target: cv, clientX: fsx, clientY: fsy })], bubbles: true, cancelable: true }));
        log('touch mikken', JSON.stringify(Render.hover), 'plaatsknop', !!document.getElementById('hint-place'));
        if (document.getElementById('hint-rot')) document.getElementById('hint-rot').click();
        if (document.getElementById('hint-place')) document.getElementById('hint-place').click();
        log('touch geplaatst', World.objects.size === nObj + 1, 'gespiegeld', [...World.objects.values()].pop().mirror);
        // nagebootste muisbeweging vlak na een tik mag de mikpositie niet verschuiven
        const hov0 = JSON.stringify(Render.hover); wev('mousemove', 20, 20); log('hover stabiel na touch', JSON.stringify(Render.hover) === hov0);
        // grond kopen via in-game dialoog
        UI.openCategory('terrein'); const landCard = [...document.querySelectorAll('#build-list .item')].find(c => c.dataset.id === 'land_w'); landCard.click();
        log('dialoog open', !document.getElementById('confirm').classList.contains('hidden'), 'strook licht op', UI.landHover); const w0 = World.ownedW(); document.getElementById('confirm-yes').click(); log('grond via dialoog', World.ownedW() === w0 + DATA.LAND_STRIP, 'dialoog dicht', document.getElementById('confirm').classList.contains('hidden'), 'hover weg', UI.landHover === null);
        UI.openCategory(null);
        key('Escape'); key('Escape');
        // verplaatsen via infopaneel
        const bk = World.listByType('bankje')[0]; if (bk) { UI.select({ kind: 'obj', id: bk.id }); UI.updateInfo(); document.getElementById('info-move').click(); log('verplaatsmodus', !!UI.moving, 'tool', UI.tool && UI.tool.id); key('Escape'); log('verplaatsen geannuleerd, bank terug', World.objects.has(bk.id) && World.objAt(bk.x, bk.y) === bk); }
        cv.dispatchEvent(new TouchEvent('touchstart', { touches: [new Touch({ identifier: 1, target: cv, clientX: W / 2, clientY: H / 2 })], bubbles: true, cancelable: true }));
        cv.dispatchEvent(new TouchEvent('touchmove', { touches: [new Touch({ identifier: 1, target: cv, clientX: W / 2 + 30, clientY: H / 2 + 30 })], bubbles: true, cancelable: true }));
        cv.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true, cancelable: true }));
        Render.draw(Game.time, 0.016); UI.updateHud(); UI.updateInfo();
        log('input test ok');
      } catch (e) { log('INPUT EXCEPTION', e.message, e.stack.split('\n').slice(0, 3).join(' | ')); }
    }
    if (params.get('perf')) perf();
    log('errors', JSON.stringify(errors));
    log('DONE');
  } catch (e) { console.log('[SELFTEST] EXCEPTION', e.message, e.stack); }
};
