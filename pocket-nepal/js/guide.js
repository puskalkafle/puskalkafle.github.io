import { SPOTS, TOUR } from './sites.js';
export const ZONES = { square: 'Kathmandu Valley', stupa: 'Kathmandu Valley', hills: 'Hills', lake: 'Pokhara and the rivers', jungle: 'Terai and Chitwan', everest: 'High Himalaya' };
export const CATS = [['heritage', 'Heritage', '#d0213f'], ['wildlife', 'Wildlife', '#1f9a50'], ['flowers', 'Flowers', '#d6387f'], ['trekking', 'Trekking', '#2f6fd0'], ['lakes', 'Lakes', '#0c97a6'], ['craft', 'Food and craft', '#c97a0c'], ['adventure', 'Adventure', '#8a4bc0'], ['people', 'People', '#46536b']];
const cat = (c) => CATS.find(k => k[0] === c), $ = (id) => document.getElementById(id), KEY = 'pocket-nepal-trip';
const I = { season: 'M5 6h14v13H5zM5 10h14M9 4v4m6-4v4', alt: 'M3 19 10 6l4 7 2-3 5 9Z', access: 'M13 5a1.500 1.500 0 1 0 0-.01M9 21l3-6-2.500-3L13 8l2.500 3H18M12 15l3 6', time: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4v4l3 2', aim: 'M12 3v4m0 10v4M3 12h4m10 0h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z', add: 'M12 5v14M5 12h14', added: 'm5 12.500 4.500 4.500L19 7.5', card: 'M4 6h16v12H4zM14 9h3v3h-3zM7 11h4M7 14h6', link: 'M14 5h5v5m0-5-8 8M10 6H5v13h13v-5', speak: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4 4 0 0 1 0 6', hush: 'M7 7h10v10H7z', x: 'm7 7 10 10M17 7 7 17' };
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
/** Shows the focus ring only to people who are using the keyboard. */
let keys = false;
addEventListener('keydown', () => { keys = true; }, true);
addEventListener('pointerdown', () => { keys = false; }, true);
const point = (e) => e.focus({ preventScroll: true, focusVisible: keys });
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o))
    if (v !== undefined && v !== false) {
        if (k === 'on')
            e.addEventListener('click', v);
        else if (k === 'icon')
            e.insertAdjacentHTML('afterbegin', svg(v));
        else if (k in e && k !== 'style')
            e[k] = v;
        else
            e.setAttribute(k, String(v));
    } for (const c of kids)
    if (c)
        e.append(c); return e; };
export class Guide {
    host;
    book = null;
    trip = new Set();
    keeps = true;
    from = null;
    spot = null;
    tab = 'places';
    only = null; /** where the list stood when a card was opened from it */
    stood = null;
    constructor(host) {
        this.host = host;
        try {
            const d = JSON.parse(localStorage.getItem(KEY) ?? '[]');
            if (Array.isArray(d))
                for (const k of d)
                    if (SPOTS.some(s => s.id === k))
                        this.trip.add(k);
        }
        catch {
            this.keeps = false;
        }
        this.count();
        $('b-explore').onclick = () => ($('drawer').hidden ? this.drawer('places') : void this.close());
        $('b-tour').onclick = () => void (this.tour ? this.end() : this.begin());
        $('drawer-x').onclick = () => this.close();
        $('spot-x').onclick = () => this.shut();
        $('spot-back').onclick = () => this.back();
        for (const b of document.querySelectorAll('#tabs button'))
            b.onclick = () => this.fill(b.dataset.tab);
        $('tabs').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d)
            return; e.stopPropagation(); const T = ['places', 'travel', 'trip'].filter(q => !$('tab-' + q).hidden), t = T[(T.indexOf(this.tab) + d + T.length) % T.length]; this.fill(t); $('tab-' + t).focus(); });
        $('t-prev').onclick = () => this.step(-1);
        $('t-next').onclick = () => this.step(1);
        $('t-hold').onclick = () => (this.tour?.held ? this.resume() : this.hold());
        $('t-end').onclick = () => this.end();
        const p = $('postcard');
        $('postcard-x').onclick = () => p.close();
        p.addEventListener('click', e => { if (e.target === p)
            p.close(); });
        p.addEventListener('close', () => { const i = $('postcard-img'); if (i.src)
            URL.revokeObjectURL(i.src); i.removeAttribute('src'); });
    }
    read() { return this.book ??= this.host.file('guide.json').then(b => JSON.parse(new TextDecoder().decode(b))).catch(e => { this.book = null; throw e; }); }
    async words() { try {
        return await this.read();
    }
    catch {
        this.host.say('The guide did not load.', { label: 'Try again', do: () => void this.words().then(b => b && this.host.say('The guide is ready.')) });
        return null;
    } }
    /* ---------------- one card at a time */
    async open(id, how = {}) {
        const s = SPOTS.find(q => q.id === id);
        if (!s)
            return;
        const b = await this.words();
        if (!b)
            return;
        const e = b.spots[id], [, label, tone] = cat(s.cat);
        this.hush();
        this.spot = s;
        this.from = how.by ?? null;
        this.close(false);
        $('card').hidden = true;
        this.host.pin(id);
        if (how.look)
            this.host.focus(s, false);
        const facts = [['season', 'Best season', e.season], ['alt', 'Altitude', e.alt], ['access', 'Getting there', e.access], ['time', 'Time to allow', e.time]].filter(f => f[2]).map(([k, t, v]) => el('div', { icon: k }, el('dt', {}, t), el('dd', {}, v)));
        const title = el('h2', { id: 'spot-t', tabIndex: -1 }, e.name), voice = el('button', { type: 'button', className: 'ear', icon: 'speak', on: () => this.aloud(s, e) }, el('span', {}, 'Listen'));
        $('spot-body').replaceChildren(...[el('p', { className: 'kind', style: `--k:${tone}` }, label, el('span', {}, e.where)), title, el('p', { className: 'local' }, el('span', { lang: 'ne' }, e.ne), e.say && el('i', {}, e.say), voice), el('p', {}, (this.line = (how.brief && b.tour[id]) || e.about)), facts.length && el('dl', { className: 'facts' }, ...facts), el('p', { className: 'tip' }, el('b', {}, 'Good to know'), e.tip), el('p', { className: 'fact' }, el('b', {}, 'Did you know?'), e.fact)].filter(Boolean));
        const add = el('button', { type: 'button', id: 'spot-add', on: () => { this.keep(id); mark(); } }), mark = () => { const h = this.trip.has(id); add.replaceChildren(h ? 'In my trip' : 'Add to my trip'); add.insertAdjacentHTML('afterbegin', svg(h ? 'added' : 'add')); add.setAttribute('aria-pressed', String(h)); };
        mark();
        $('spot-do').replaceChildren(el('button', { type: 'button', className: 'main', icon: 'aim', on: () => { this.hold(); this.host.focus(s, false); } }, 'Focus camera'), add, el('button', { type: 'button', icon: 'card', on: () => void this.postcard(s, e) }, 'Save postcard'), el('a', { href: e.link[1], target: '_blank', rel: 'noopener noreferrer', icon: 'link', title: e.link[0] }, 'Learn more'));
        this.stood = null;
        $('spot-back').hidden = true;
        const c = $('spot');
        c.classList.toggle('brief', !!how.brief);
        c.hidden = false;
        $('spot-body').scrollTop = 0;
        c.classList.remove('in');
        void c.offsetWidth;
        c.classList.add('in');
        this.host.leave();
        if (how.by)
            point(title);
    }
    shut(back = true) { if (this.tour) {
        this.end();
    } if ($('spot').hidden)
        return false; const inside = $('spot').contains(document.activeElement); this.hush(); $('spot').hidden = true; $('spot-body').replaceChildren(); $('spot-do').replaceChildren(); this.spot = null; this.host.pin(null); if (back && inside)
        point(this.from?.isConnected ? this.from : this.host.canvas()); this.host.leave(); return true; }
    /** Back from a card to the list it was opened from, at the same row. */
    back() { const s = this.stood; if (!s || $('spot').hidden || this.tour)
        return false; this.stood = null; this.shut(false); $('drawer').hidden = false; void this.fill(s.tab).then(() => { $('drawer-body').scrollTop = s.top; point($('tab-' + s.tab)); }); this.host.leave(); return true; }
    /* ---------------- places, travel hints and the trip, in one drawer */
    drawer(t) { if (!$('drawer').hidden && this.tab === t) {
        this.close();
        return;
    } this.end(); this.shut(false); $('card').hidden = true; $('drawer').hidden = false; void this.fill(t).then(() => point($('tab-' + t))); this.host.leave(); }
    close(back = true) { if ($('drawer').hidden)
        return false; const inside = $('drawer').contains(document.activeElement); $('drawer').hidden = true; $('drawer-body').replaceChildren(); this.bars(); if (back && inside)
        point($('b-explore')); this.host.leave(); return true; }
    bars() { const open = !$('drawer').hidden; $('b-explore').setAttribute('aria-expanded', String(open)); $('b-tour').hidden = this.tab !== 'places'; this.count(); }
    async fill(t) {
        this.tab = t;
        this.bars();
        for (const b of document.querySelectorAll('#tabs button')) {
            const on = b.dataset.tab === t;
            b.setAttribute('aria-selected', String(on));
            b.tabIndex = on ? 0 : -1;
        }
        const box = $('drawer-body');
        box.setAttribute('aria-labelledby', 'tab-' + t);
        const b = await this.words();
        if (!b) {
            this.close();
            return;
        }
        if ($('drawer').hidden || this.tab !== t)
            return;
        box.scrollTop = 0;
        if (t === 'places')
            this.places(box, b);
        else if (t === 'travel')
            box.replaceChildren(...this.travel(b));
        else
            this.mine(box, b);
    }
    row(s, b, extra) { const e = b.spots[s.id], o = el('button', { type: 'button', className: 'go' }, el('b', {}, e.name), el('small', {}, e.where)); o.onclick = () => { const stood = { tab: this.tab, top: $('drawer-body').scrollTop }; void this.open(s.id, { look: true, by: $('b-explore') }).then(() => { this.stood = stood; const k = $('spot-back'); k.hidden = false; k.lastChild.textContent = stood.tab === 'trip' ? 'My trip' : 'All places'; }); }; return el('li', { style: `--k:${cat(s.cat)[2]}` }, o, extra); }
    places(box, b) {
        const list = el('div'), show = () => { list.replaceChildren(...CATS.filter(c => !this.only || c[0] === this.only).flatMap(c => [el('h3', {}, c[1]), el('ul', { className: 'rows' }, ...SPOTS.filter(s => s.cat === c[0] && !s.egg).map(s => this.row(s, b)))]), el('p', { className: 'note' }, 'Two more are hidden on the island. Tap anything that looks out of place.')); for (const q of chips.children)
            q.setAttribute('aria-pressed', String(q.dataset.c === (this.only ?? ''))); };
        const chip = (k, name, tone) => el('button', { type: 'button', 'data-c': k ?? '', style: tone ? `--k:${tone}` : '', on: () => { this.only = k; this.host.filter(k); show(); } }, name), chips = el('div', { className: 'chips', role: 'group', 'aria-label': 'Show one kind of place' }, chip(null, 'All'), ...CATS.map(c => chip(c[0], c[1], c[2])));
        const pins = el('input', { type: 'checkbox', checked: this.host.pins() });
        pins.onchange = () => this.host.pins(pins.checked);
        box.replaceChildren(chips, el('label', { className: 'pins' }, pins, 'Show pins on the island'), list);
        show();
    }
    travel(b) { return [el('h3', {}, 'From place to place'), el('ul', { className: 'roads' }, ...b.travel.roads.map(([f, t, d, h]) => el('li', {}, el('b', {}, `${f} to ${t}`), el('span', {}, d), el('span', {}, h)))), ...b.travel.notes.flatMap(([h, t]) => [el('h3', {}, h), el('p', {}, t)]), el('p', { className: 'note' }, b.travel.as)]; }
    mine(box, b) {
        if (!this.trip.size) {
            box.replaceChildren(el('p', { className: 'none' }, 'Nothing here yet. Open a place and choose “Add to my trip”.'), el('button', { type: 'button', className: 'wide', on: () => void this.fill('places') }, 'See all places'));
            return;
        }
        const out = [];
        for (const c of CATS) {
            const l = SPOTS.filter(s => s.cat === c[0] && this.trip.has(s.id));
            if (l.length)
                out.push(el('h3', {}, c[1]), el('ul', { className: 'rows' }, ...l.map(s => this.row(s, b, el('button', { type: 'button', className: 'ic drop', icon: 'x', 'aria-label': `Remove ${b.spots[s.id].name}`, on: () => { this.keep(s.id, false); this.mine(box, b); (box.querySelector('.drop, .wide'))?.focus(); } })))));
        }
        box.replaceChildren(...out, el('div', { className: 'two' }, el('button', { type: 'button', className: 'wide main', on: () => void this.copy(b) }, 'Copy my trip'), el('button', { type: 'button', className: 'wide', on: () => void this.host.save('my-nepal-trip.txt', new Blob([this.sum(b)], { type: 'text/plain;charset=utf-8' })) }, 'Save as text')), el('p', { className: 'note' }, this.keeps ? 'Your list stays in this browser.' : 'This browser does not keep lists here, so copy it before you leave.'));
    }
    keep(id, say = true) { const had = this.trip.delete(id); if (!had)
        this.trip.add(id); try {
        localStorage.setItem(KEY, JSON.stringify([...this.trip]));
        this.keeps = true;
    }
    catch {
        this.keeps = false;
    } this.count(); if (say)
        this.host.say(had ? 'Taken out of your trip.' : 'Added to your trip.', had ? undefined : { label: 'Open', do: () => this.drawer('trip') }); }
    count() { const n = this.trip.size, c = $('trip-n'), open = !$('drawer').hidden && this.tab === 'trip'; c.textContent = String(n); c.hidden = !n; $('tab-trip').hidden = !n && !open; }
    sum(b) { const out = ['My Nepal Trip', '']; for (const c of CATS) {
        const l = SPOTS.filter(s => s.cat === c[0] && this.trip.has(s.id));
        if (!l.length)
            continue;
        out.push(c[1]);
        for (const s of l) {
            const e = b.spots[s.id];
            out.push(`- ${e.name} (${e.where})`);
            const d = [e.season && `best season: ${e.season}`, e.time && `time: ${e.time}`, e.alt && `altitude: ${e.alt}`].filter(Boolean).join('; ');
            if (d)
                out.push(`  ${d}`);
            out.push(`  ${e.tip}`);
        }
        out.push('');
    } return [...out, b.travel.as, 'Made with Pocket Nepal by Puskal Kafle'].join('\n'); }
    async copy(b) { const t = this.sum(b); try {
        await navigator.clipboard.writeText(t);
        this.host.say('Your trip is copied.');
    }
    catch {
        const a = el('textarea', { value: t, className: 'off' });
        document.body.append(a);
        a.select();
        let ok = false;
        try {
            ok = document.execCommand('copy');
        }
        catch { /* not allowed */ }
        a.remove();
        this.host.say(ok ? 'Your trip is copied.' : 'Copying is not allowed here. Use “Save as text”.');
    } }
    /* ---------------- the voice */
    voice = null; /** the words on the open card */
    line = '';
    /** Plays the narrator's recording of `clip`; where that fails, the browser's own voice reads `text`. Calls back with true when it was heard to the end. */
    speak(clip, text, done) {
        this.hush();
        const me = this.voice = {}, S = this.host.sound, fin = (ok) => { if (this.voice !== me)
            return; this.voice = null; S.duck(false); this.ears(); done(ok); };
        this.ears();
        void S.tell(clip, () => { if (this.voice === me)
            S.duck(true); }).then(ok => { if (ok)
            fin(true);
        else if (this.voice === me)
            this.robot(text, () => S.duck(true), fin); });
    }
    robot(text, begin, fin) {
        const S = window.speechSynthesis;
        if (!S || typeof SpeechSynthesisUtterance === 'undefined') {
            fin(false);
            return;
        }
        S.cancel();
        const u = new SpeechSynthesisUtterance(text), V = S.getVoices();
        u.lang = 'en-GB';
        const v = V.find(q => /en[-_](GB|IN)/.test(q.lang) && q.localService) ?? V.find(q => q.lang.startsWith('en'));
        if (v) {
            u.voice = v;
            u.lang = v.lang;
        }
        u.rate = 0.95;
        let begun = false;
        u.onstart = () => { begun = true; begin(); };
        u.onend = () => fin(true);
        u.onerror = () => fin(false);
        S.speak(u);
        setTimeout(() => { if (!begun)
            fin(false); }, 2600);
    }
    /** Stops talking at once. */
    hush() { if (!this.voice)
        return; this.voice = null; this.host.sound.still(); window.speechSynthesis?.cancel(); this.host.sound.duck(false); this.ears(); }
    ears() { const b = document.querySelector('#spot .ear'); if (!b)
        return; b.innerHTML = svg(this.voice ? 'hush' : 'speak') + `<span>${this.voice ? 'Stop' : 'Listen'}</span>`; }
    aloud(s, e) { if (this.voice) {
        this.hush();
        if (this.tour)
            this.hold();
        return;
    } const told = this.tour && $('spot').classList.contains('brief'); this.hold(); this.speak(told ? 'tour-' + s.id : s.id, told ? this.line : `${e.name}. ${e.about}`, ok => { if (!ok)
        this.host.say('The recording could not be played.'); }); }
    /** Sound was switched off or on. */
    quiet(on) { if (!on) {
        const t = this.tour, spoke = !!this.voice;
        this.hush();
        if (t && spoke && !t.held)
            this.wait(5000);
    } }
    /* ---------------- the guided tour */
    tour = null;
    clock = 0;
    runs = 0;
    async begin() { const heard = this.host.listen(), b = await this.words(); if (!b)
        return; await heard; this.close(false); this.shut(false); this.host.play(); this.tour = { i: 0, held: false, run: ++this.runs }; $('tour').hidden = false; $('b-tour').setAttribute('aria-pressed', 'true'); this.host.leave(); this.stop(); }
    /** Flies to the present stop, opens its card on arrival, tells its story, and goes on. */
    stop() { const t = this.tour; if (!t)
        return; const run = t.run = ++this.runs, s = SPOTS.find(q => q.id === TOUR[t.i]); t.held = false; this.hush(); clearTimeout(this.clock); this.host.pin(s.id); this.bar('On the way'); $('spot').hidden = true; void this.read().then(b => { if (this.tour?.run !== run)
        return; const e = b.spots[s.id]; this.bar(e.name); if (this.host.sound.on)
        this.host.sound.ready('tour-' + s.id); const ms = this.host.focus(s, true); this.clock = window.setTimeout(() => { if (this.tour?.run !== run)
        return; void this.open(s.id, { brief: true }).then(() => { if (this.tour?.run === run)
        this.tell(e); }); }, Math.max(0, ms - 500)); }); }
    tell(e) { const t = this.tour, read = Math.max(9000, this.line.length * 62), next = TOUR[t.i + 1]; if (!this.host.sound.on) {
        this.wait(read);
        return;
    } if (next)
        this.host.sound.ready('tour-' + next); this.speak('tour-' + TOUR[t.i], `${e.name}. ${this.line}`, ok => this.wait(ok ? 1300 : read)); }
    wait(ms) { clearTimeout(this.clock); const run = this.tour?.run; this.clock = window.setTimeout(() => { const t = this.tour; if (!t || t.run !== run || t.held)
        return; if (t.i === TOUR.length - 1) {
        this.end();
        this.host.say('That was the tour.', { label: 'See all places', do: () => this.drawer('places') });
    }
    else {
        t.i++;
        this.stop();
    } }, ms); }
    bar(name) { const t = this.tour; if (!t)
        return; $('t-name').textContent = name; $('t-n').textContent = t.held ? 'Tour paused' : `Stop ${t.i + 1} of ${TOUR.length}`; $('t-hold').setAttribute('aria-label', t.held ? 'Go on with the tour' : 'Pause the tour'); $('t-hold').setAttribute('aria-pressed', String(t.held)); $('t-prev').disabled = t.i === 0; $('t-next').disabled = t.i === TOUR.length - 1; }
    step(d) { const t = this.tour; if (!t || t.i + d < 0 || t.i + d >= TOUR.length)
        return; t.i += d; this.stop(); }
    /** Any drag, zoom or pause stops the tour where it is. */
    hold() { const t = this.tour; if (!t || t.held)
        return; t.held = true; t.run = ++this.runs; this.host.halt(); clearTimeout(this.clock); this.hush(); this.host.pin(TOUR[t.i]); this.bar($('t-name').textContent); }
    resume() { if (this.tour?.held) {
        this.host.play();
        this.stop();
    } }
    end() { if (!this.tour)
        return false; clearTimeout(this.clock); this.tour = null; this.hush(); $('tour').hidden = true; $('b-tour').setAttribute('aria-pressed', 'false'); $('spot').classList.remove('brief'); this.host.leave(); return true; }
    /* ---------------- postcards */
    async postcard(s, e) {
        this.hold();
        const W = 1800, H = 1200, M = 44, h = 936, pic = await this.host.shot(W - 2 * M, h), c = el('canvas', { width: W, height: H }), x = c.getContext('2d'), tone = cat(s.cat)[2];
        try {
            await document.fonts.load('700 76px Mukta', e.name + e.ne);
        }
        catch { /* the fallback font will do */ }
        const font = (w, z) => `${w} ${z}px Mukta, "Noto Sans Devanagari", system-ui, sans-serif`;
        x.fillStyle = '#fffaf0';
        x.fillRect(0, 0, W, H);
        x.drawImage(pic, M, M);
        x.textBaseline = 'alphabetic';
        x.fillStyle = '#1c2340';
        let z = 76;
        do
            x.font = font(700, z);
        while (x.measureText(e.name).width > W - 620 && (z -= 4) > 40);
        x.fillText(e.name, M + 4, 1076);
        x.fillStyle = tone;
        x.font = font(600, 38);
        x.fillText(e.ne, M + 4, 1130);
        const nw = x.measureText(e.ne).width;
        x.fillStyle = '#4a5168';
        x.font = font(500, 32);
        x.fillText(ZONES[s.zone], M + 4 + nw + 26, 1130);
        x.font = font(500, 22);
        x.fillText('Pocket Nepal   © 2026 Puskal Kafle', M + 4, 1172);
        // the stamp: a perforated edge, three peaks, the value in words
        const sx = W - M - 176, sy = h + M + 26, sw = 164, sh = 178;
        x.fillStyle = tone;
        x.fillRect(sx, sy, sw, sh);
        x.fillStyle = '#fffaf0';
        for (let i = 0; i <= 11; i++)
            for (const k of [0, 1]) {
                x.beginPath();
                x.arc(sx + i * sw / 11, sy + k * sh, 5, 0, 7);
                x.fill();
                x.beginPath();
                x.arc(sx + k * sw, sy + i * sh / 11, 5, 0, 7);
                x.fill();
            }
        x.beginPath();
        x.moveTo(sx + 18, sy + 124);
        for (const [a, b] of [[52, 66], [70, 92], [98, 40], [146, 124]])
            x.lineTo(sx + a, sy + b);
        x.closePath();
        x.fill();
        x.fillStyle = '#fff3c4';
        x.beginPath();
        x.arc(sx + 46, sy + 42, 12, 0, 7);
        x.fill();
        x.fillStyle = '#fffaf0';
        x.font = font(700, 27);
        x.textAlign = 'center';
        x.fillText('NEPAL', sx + sw / 2, sy + 157);
        // the postmark, struck over its corner
        x.save();
        x.translate(sx - 92, sy + 98);
        x.rotate(-0.22);
        x.strokeStyle = x.fillStyle = '#1c2340c8';
        x.lineWidth = 4;
        for (const r of [84, 56]) {
            x.beginPath();
            x.arc(0, 0, r, 0, 7);
            x.stroke();
        }
        x.font = font(700, 21);
        const ring = (t, a0, dir) => { for (let i = 0; i < t.length; i++) {
            x.save();
            x.rotate(a0 + dir * (i - (t.length - 1) / 2) * 0.235);
            x.fillText(t[i], 0, dir > 0 ? -63 : 77);
            x.restore();
        } };
        ring('POCKET NEPAL', 0, 1);
        const d = new Date();
        x.font = font(700, 26);
        x.fillText(String(d.getDate()).padStart(2, '0') + ' ' + d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase(), 0, 2);
        x.fillText(String(d.getFullYear()), 0, 30);
        x.lineWidth = 3.500;
        for (let i = -2; i <= 2; i++) {
            x.beginPath();
            for (let q = 0; q <= 30; q++)
                x.lineTo(88 + q * 6.8, i * 19 + Math.sin(q * 0.52) * 5);
            x.stroke();
        }
        x.restore();
        x.textAlign = 'left';
        const b = await new Promise(r => c.toBlob(r, 'image/png'));
        if (!b) {
            this.host.say('The postcard could not be made.');
            return;
        }
        const name = `nepal-${s.id}-postcard.png`, file = new File([b], name, { type: 'image/png' }), img = $('postcard-img');
        img.src = URL.createObjectURL(b);
        img.alt = `Postcard: ${e.name}, ${ZONES[s.zone]}`;
        $('postcard-save').onclick = () => void this.host.save(name, b);
        const can = (() => { try {
            return !!navigator.canShare?.({ files: [file] });
        }
        catch {
            return false;
        } })(), share = $('postcard-share');
        share.hidden = !can;
        share.onclick = () => void navigator.share({ files: [file], title: e.name, text: `${e.name}, Nepal` }).catch((q) => { if (q?.name !== 'AbortError') {
            share.hidden = true;
            this.host.say('Sharing is not available here. Save the postcard instead.');
        } });
        $('postcard').showModal();
        point($('postcard-save'));
    }
}
