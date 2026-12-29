#!/usr/bin/env node
/**
 * Automated verification suite for Jav-Scraper:
 *  1) Universal video player detection (JW Player 8.34.5 on ukdevilz.com, Video.js, Plyr, Artplayer, DPlayer, Shadow DOM, native HTML5)
 *  2) Thai (TH) subtitle detection, sorting, SubtitleCat/OpenSubtitles parsing, and UTF-8 / Windows-874 decoding
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const SCRIPT_PATH = path.join(ROOT, 'MissAV & Jable & 123AV 综合增强助手.js');
const src = fs.readFileSync(SCRIPT_PATH, 'utf8');

// 1. Static assertions on metadata & core hooks
assert.match(src, /@match\s+\*:\/\/\*\/\*/, 'Userscript must match all websites (*://*/*)');
assert.match(src, /code:\s*'th'/, 'SUBTITLE_LANG_OPTIONS must include Thai (th)');
assert.match(src, /windows-874/, 'decodeSubtitleBytes must support Windows-874 Thai encoding');
assert.match(src, /getJwPlayerInstance/, 'Must include JW Player 8.x adapter');
assert.match(src, /collectAllVideos/, 'Must include recursive Shadow DOM / iframe video collector');
assert.match(src, /fetchOpenSubtitles/, 'Must include OpenSubtitles Thai-capable fetcher');

// 2. Extract and execute pure/DOM-testable helpers in an isolated VM simulating https://ukdevilz.com/ + JW Player 8.34.5
function extractFunction(code, name) {
    const startRe = new RegExp(`(?:async\\s+)?function\\s+${name}\\s*\\(`);
    const match = startRe.exec(code);
    assert.ok(match, `Function ${name} not found`);
    let i = code.indexOf('{', match.index);
    let depth = 0;
    for (; i < code.length; i++) {
        if (code[i] === '{') depth++;
        else if (code[i] === '}') {
            depth--;
            if (depth === 0) return code.slice(match.index, i + 1);
        }
    }
    throw new Error(`Unclosed function ${name}`);
}

class MockElement {
    constructor(tag, { id = '', className = '', attrs = {}, width = 640, height = 360 } = {}) {
        this.tagName = tag.toUpperCase();
        this.id = id;
        this.className = className;
        this.classList = {
            contains: cls => this.className.split(/\s+/).filter(Boolean).includes(cls),
            add: cls => { if (!this.classList.contains(cls)) this.className = `${this.className} ${cls}`.trim(); }
        };
        this.attrs = attrs;
        this.children = [];
        this.parentElement = null;
        this.isConnected = true;
        this.shadowRoot = null;
        this.dataset = {};
        this._rect = { width, height, left: 0, top: 0, right: width, bottom: height };
        this.videoWidth = tag === 'video' ? width : 0;
        this.videoHeight = tag === 'video' ? height : 0;
        this.readyState = tag === 'video' ? 4 : 0;
    }
    appendChild(child) {
        child.parentElement = this;
        this.children.push(child);
        return child;
    }
    getAttribute(k) { return this.attrs[k] ?? null; }
    hasAttribute(k) { return k in this.attrs; }
    getBoundingClientRect() { return this._rect; }
    matches(selector) {
        return selector.split(',').map(s => s.trim()).some(part => {
            if (!part) return false;
            if (part === this.tagName.toLowerCase()) return true;
            if (part.startsWith('#') && this.id === part.slice(1)) return true;
            if (part.startsWith('.') && this.classList.contains(part.slice(1))) return true;
            if (part === 'video.jw-video') return this.tagName === 'VIDEO' && this.classList.contains('jw-video');
            return false;
        });
    }
    closest(selector) {
        let cur = this;
        while (cur) {
            if (cur.matches(selector)) return cur;
            cur = cur.parentElement;
        }
        return null;
    }
    querySelectorAll(selector) {
        const out = [];
        const walk = node => {
            for (const c of node.children) {
                if (selector === '*' || c.matches(selector)) out.push(c);
                walk(c);
            }
        };
        walk(this);
        return out;
    }
    querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
    }
}

// Build mock ukdevilz.com DOM with JW Player 8.34.5
const docRoot = new MockElement('html');
const body = docRoot.appendChild(new MockElement('body'));
const jwRoot = body.appendChild(new MockElement('div', { id: 'player', className: 'jwplayer jw-reset jw-state-playing', width: 854, height: 480 }));
const jwWrapper = jwRoot.appendChild(new MockElement('div', { className: 'jw-wrapper jw-reset', width: 854, height: 480 }));
const jwMedia = jwWrapper.appendChild(new MockElement('div', { className: 'jw-media jw-reset', width: 854, height: 480 }));
const jwVideo = jwMedia.appendChild(new MockElement('video', { className: 'jw-video jw-reset', width: 854, height: 480 }));

// Add a Shadow DOM video on the page as well to verify recursive Shadow DOM discovery
const shadowHost = body.appendChild(new MockElement('div', { id: 'shadow-host' }));
shadowHost.shadowRoot = new MockElement('shadow-root');
const shadowVideo = shadowHost.shadowRoot.appendChild(new MockElement('video', { width: 320, height: 180 }));

let selectedQualityIdx = -1;
const jwApi = {
    getVersion: () => '8.34.5',
    getContainer: () => jwRoot,
    getPlaylistItem: () => ({ title: 'SSIS-123 UKDevilz JW Player 8.34.5 Sample' }),
    getQualityLevels: () => [
        { label: 'Auto' },
        { label: '720p', height: 720 },
        { label: '1080p', height: 1080 }
    ],
    setCurrentQuality: idx => { selectedQualityIdx = idx; },
    on: () => {}
};

const helperBundle = [
    extractFunction(src, 'extractUniversalVideoCodeFromText'),
    extractFunction(src, 'getUniversalTitleHint'),
    extractFunction(src, 'normalizeSubtitleLangCode'),
    extractFunction(src, 'detectSubtitleLang'),
    extractFunction(src, 'subtitleLangBadgeText'),
    extractFunction(src, 'sortSubtitlesByPreferredLang'),
    extractFunction(src, 'looksLikeThai874'),
    extractFunction(src, 'decodeSubtitleBytes'),
    extractFunction(src, 'getJwPlayerInstance'),
    extractFunction(src, 'detectPlayerKind'),
    extractFunction(src, 'collectAllVideos'),
    extractFunction(src, 'playerContainer'),
    extractFunction(src, 'videoSurfaceSize'),
    extractFunction(src, 'playerMetricsOk'),
    extractFunction(src, 'findMainVideo'),
    extractFunction(src, 'applyVideoQuality'),
    extractFunction(src, 'availableQualities'),
    extractFunction(src, 'fetchCatSubtitles'),
    extractFunction(src, 'fetchOpenSubtitles'),
].join('\n\n');

const mockResponses = {
    'https://www.subtitlecat.com/index.php?search=SSIS-123': '<a href="subs/1001/SSIS-123.html">SSIS-123</a>',
    'https://www.subtitlecat.com/subs/1001/SSIS-123.html': '<a href="/subs/1001/SSIS-123-orig.srt">Orig</a><a href="/subs/1001/SSIS-123-en.srt">EN</a>',
    'https://www.opensubtitles.org/en/search2/sublanguageid-tha/moviename-SSIS-123':
        '<tr><td><a class="bnone" href="/en/subtitles/999">SSIS-123 Thai Sub</a></td><td><a href="/en/subtitleserve/sub/987654">Download</a> sublanguageid-tha</td></tr>'
};

const sandbox = {
    URL,
    TextDecoder,
    Uint8Array,
    Date,
    Math,
    Number,
    String,
    Array,
    Set,
    Boolean,
    Promise,
    decodeURIComponent,
    encodeURIComponent,
    document: docRoot,
    window: { jwplayer: () => jwApi },
    unsafeWindow: { jwplayer: () => jwApi },
    location: { hostname: 'ukdevilz.com', pathname: '/watch/ssis-123', search: '', href: 'https://ukdevilz.com/watch/ssis-123' },
    IS_GENERIC_SITE: true,
    PLAYER_HOST_SELECTOR: '.jw-wrapper, .jwplayer, .plyr, .video-js, .artplayer, .dplayer',
    ACTIVE_SELECTORS: { videoDirect: '.jwplayer video.jw-video, .jwplayer video, video' },
    MIN_PLAYER_WIDTH: 480,
    MIN_PLAYER_HEIGHT: 260,
    VIDEO_PROBE_TTL: 1000,
    videoProbeEl: null,
    videoProbeAt: 0,
    state: { video: jwVideo, player: null },
    settings: { subtitleSearchLang: 'th' },
    qualityDomAt: 0,
    qualityDomCache: [],
    debugLog: () => {},
    isPreviewVideo: () => false,
    cloudflareBlocked: () => false,
    playerScope: () => sandbox.unsafeWindow,
    gmRequest: async url => {
        if (mockResponses[url]) return mockResponses[url];
        throw new Error(`Unexpected URL in mock: ${url}`);
    }
};
sandbox.document.title = 'SSIS-123 Watch Online - UKDevilz';

vm.createContext(sandbox);
vm.runInContext(helperBundle, sandbox);

// --- Run assertions ---

// A. JW Player 8.34.5 on ukdevilz.com
const foundVideo = sandbox.findMainVideo();
assert.equal(foundVideo, jwVideo, 'findMainVideo should select JW Player 8.34.5 video');
assert.equal(sandbox.detectPlayerKind(foundVideo), 'JW Player', 'detectPlayerKind should identify JW Player');
assert.equal(sandbox.playerContainer(foundVideo), jwWrapper, 'playerContainer should resolve to .jw-wrapper');
assert.equal(sandbox.extractUniversalVideoCodeFromText(sandbox.getUniversalTitleHint()), 'SSIS-123', 'Should extract SSIS-123 from JW Player playlist item title');

const allVideos = sandbox.collectAllVideos(docRoot);
assert.equal(allVideos.length, 2, 'collectAllVideos should find both main JW Player video and Shadow DOM video');
assert.ok(allVideos.includes(shadowVideo), 'collectAllVideos should include Shadow DOM video');

const qual = sandbox.availableQualities(docRoot);
assert.deepEqual(qual.list, [1080, 720], 'availableQualities should parse JW Player 8.34.5 quality levels');
assert.equal(qual.highest, 1080, 'Highest quality should be 1080');
assert.equal(sandbox.applyVideoQuality(1080, docRoot), true, 'applyVideoQuality should succeed on JW Player 8.34.5');
assert.equal(selectedQualityIdx, 2, 'JW Player setCurrentQuality should select 1080p index (2)');

// B. Other universal players (Video.js, Plyr, Artplayer, DPlayer, HTML5)
const vjsWrap = new MockElement('div', { className: 'video-js' });
const vjsVid = vjsWrap.appendChild(new MockElement('video', { className: 'vjs-tech' }));
sandbox.unsafeWindow.jwplayer = undefined;
sandbox.window.jwplayer = undefined;
assert.equal(sandbox.detectPlayerKind(vjsVid), 'Video.js');

const plyrWrap = new MockElement('div', { className: 'plyr' });
const plyrVid = plyrWrap.appendChild(new MockElement('video'));
assert.equal(sandbox.detectPlayerKind(plyrVid), 'Plyr');

const artWrap = new MockElement('div', { className: 'artplayer' });
const artVid = artWrap.appendChild(new MockElement('video'));
assert.equal(sandbox.detectPlayerKind(artVid), 'Artplayer');

const dpWrap = new MockElement('div', { className: 'dplayer' });
const dpVid = dpWrap.appendChild(new MockElement('video'));
assert.equal(sandbox.detectPlayerKind(dpVid), 'DPlayer');

const nativeVid = new MockElement('video');
assert.equal(sandbox.detectPlayerKind(nativeVid), 'HTML5 Video');

// C. Thai (TH) subtitle detection, sorting, fetching, and Windows-874 decoding
assert.equal(sandbox.detectSubtitleLang({ name: 'SSIS-123-th.srt', url: 'https://example.com/a.srt' }), 'th');
assert.equal(sandbox.detectSubtitleLang({ name: '[TH] ซับไทย.srt', url: 'https://example.com/b.srt' }), 'th');
assert.equal(sandbox.detectSubtitleLang({ name: 'SSIS-123 泰语字幕.srt', url: '' }), 'th');
assert.equal(sandbox.detectSubtitleLang({ name: 'SSIS-123-zh-CN.srt', url: '' }), 'zh');
assert.equal(sandbox.detectSubtitleLang({ name: 'SSIS-123-en.srt', url: '' }), 'en');

const sorted = sandbox.sortSubtitlesByPreferredLang([
    { name: 'SSIS-123-en.srt', url: '1' },
    { name: 'SSIS-123-zh.srt', url: '2' },
    { name: 'SSIS-123-th.srt', url: '3' }
], 'th');
assert.equal(sorted[0].lang, 'th', 'Thai subtitle should be sorted first when preferredLang=th');

// SubtitleCat Thai link synthesis
const catSubs = await sandbox.fetchCatSubtitles('SSIS-123');
assert.ok(catSubs.some(s => s.lang === 'th' && s.url.endsWith('-th.srt')), 'SubtitleCat should synthesize/include Thai (-th.srt) subtitle');
assert.equal(catSubs[0].lang, 'th', 'Thai subtitle should be prioritized first in SubtitleCat results');

// OpenSubtitles Thai fetcher
const osSubs = await sandbox.fetchOpenSubtitles('SSIS-123');
assert.equal(osSubs.length, 1, 'OpenSubtitles should parse Thai subtitle result');
assert.equal(osSubs[0].lang, 'th', 'OpenSubtitles result should be tagged th');
assert.equal(osSubs[0].url, 'https://dl.opensubtitles.org/en/download/sub/987654');

// Windows-874 / TIS-620 Thai byte decoding ("สวัสดีครับ ทดสอบ")
const thai874Bytes = new Uint8Array([
    0xca, 0xc7, 0xd1, 0xca, 0xb4, 0xd5, 0xa4, 0xc3, 0xd1, 0xba, 0x20,
    0xb7, 0xb4, 0xca, 0xcd, 0xba
]);
assert.equal(sandbox.looksLikeThai874(thai874Bytes), true, 'looksLikeThai874 should detect Windows-874 Thai bytes');
assert.equal(sandbox.decodeSubtitleBytes(thai874Bytes, 'th'), 'สวัสดีครับ ทดสอบ', 'decodeSubtitleBytes should accurately decode Windows-874 Thai');

// UTF-8 Thai decoding
const utf8Thai = new TextEncoder().encode('1\n00:00:01,000 --> 00:00:03,000\nสวัสดีครับ ซับไทย\n');
assert.match(sandbox.decodeSubtitleBytes(utf8Thai, 'th'), /สวัสดีครับ ซับไทย/, 'decodeSubtitleBytes should decode UTF-8 Thai');

// D. v3.7.0: Permanent GM_getValue/GM_setValue persistence across domains
const persistBundle = [
    extractFunction(src, 'isPersistCacheKey'),
    extractFunction(src, 'persistPeek'),
    extractFunction(src, 'persistRead'),
    extractFunction(src, 'persistKnown'),
    extractFunction(src, 'persistWrite'),
].join('\n\n');

const gmStore = new Map();
const lsStore = new Map();
const persistBox = {
    Map,
    String,
    PERSIST_QUEUE: new Map(),
    PERSIST_WRITTEN: new Map(),
    PERSIST_STATE: { queued: 0, skipped: 0, ls: 0, gm: 0, written: 0, failed: 0 },
    PERSIST_DELAY: 50,
    persistTimer: 0,
    persistHook: () => {},
    persistFlush: () => {},
    setTimeout: () => 1,
    debugLog: () => {},
    GM_getValue: (k, def) => (gmStore.has(k) ? gmStore.get(k) : def),
    GM_setValue: (k, v) => { gmStore.set(k, v); },
    localStorage: {
        getItem: k => (lsStore.has(k) ? lsStore.get(k) : null),
        setItem: (k, v) => { lsStore.set(k, v); }
    }
};
vm.createContext(persistBox);
vm.runInContext(persistBundle, persistBox);

persistBox.persistWrite('avSub:uiLang', 'th');
persistBox.persistWrite('avSub:subtitleSearchLang', 'th');
persistBox.persistWrite('avSub:opacity', '0.85');
assert.equal(gmStore.get('avSub:uiLang'), 'th', 'uiLang must be written immediately to GM_setValue');
assert.equal(gmStore.get('avSub:subtitleSearchLang'), 'th', 'subtitleSearchLang must be written immediately to GM_setValue');
// Simulate switching to a brand-new site/domain with empty localStorage & empty pending queue
persistBox.PERSIST_QUEUE.clear();
lsStore.clear();
assert.equal(persistBox.persistRead('avSub:uiLang'), 'th', 'persistRead must restore uiLang from GM_getValue across domains');
assert.equal(persistBox.persistRead('avSub:opacity'), '0.85', 'persistRead must restore opacity from GM_getValue across domains');

// E. v3.7.0: Universal Outer-Page Panel & Cross-Origin Iframe Bridge
assert.match(src, /embed:\s*Boolean\(\(IS_EMBED_HOST \|\| IS_GENERIC_SITE\) && IN_IFRAME\)/, 'Generic iframes must activate embed bridge');
assert.match(src, /outer:\s*Boolean\(\(IS_123AV \|\| IS_GENERIC_SITE\) && !IN_IFRAME\)/, 'Generic outer pages must activate outer bridge');
assert.match(src, /if \(!\(\(IS_123AV_SITE \|\| IS_GENERIC_SITE\) && IN_IFRAME\)\) createPanel\(\);/, 'Settings panel must NOT mount inside generic player iframe');

// F. v3.7.0: Thai (th) UI language option
assert.match(src, /const LANGS = \['zh', 'en', 'ja', 'th'\];/, 'LANGS must include th');
assert.match(src, /th:\s*'ภาษาไทย'/, 'LANG_LABELS must include ภาษาไทย');
assert.match(src, /"常规透明":\s*"ความโปร่งใสปกติ"/, 'I18N.th must translate settings labels into Thai');
assert.match(src, /"设置":\s*"ตั้งค่า"/, 'I18N.th must translate Settings tab into Thai');

console.log('✅ All v3.7.0 tests (Universal JW Player 8.34.5, Outer-Page Panel Bridge, GM Persistence, Thai UI & Thai Subtitles) PASSED!');
