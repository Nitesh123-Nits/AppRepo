const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/core.js');

test('parseLink accepts YouTube and Instagram, also inside shared text', () => {
  assert.equal(C.parseLink('https://youtu.be/abc123').site, 'youtube');
  assert.equal(C.parseLink('Watch this! https://www.youtube.com/shorts/xyz ok').url, 'https://www.youtube.com/shorts/xyz');
  assert.equal(C.parseLink('instagram.com/reel/CDUMkliABpa/').url, 'https://instagram.com/reel/CDUMkliABpa/');
  assert.equal(C.parseLink('http://m.youtube.com/watch?v=1').url, 'https://m.youtube.com/watch?v=1');
});

test('parseLink rejects other hosts, look-alikes, credentials, ports and option injection', () => {
  for (const bad of ['', 'hello', 'https://example.com/a', 'https://youtube.com.evil.com/watch?v=1',
    'https://evil.com/?u=youtube.com/x', 'https://user:pw@youtube.com/watch', 'https://youtube.com:8080/watch',
    'https://youtube.com/', 'https://youtube.com/playlist?list=PL1', 'https://youtube.com/@channel', 'https://instagram.com/someuser', 'file:///etc/passwd', '--exec=rm']) assert.equal(C.parseLink(bad), null, bad);
});

const carousel = {
  _type: 'playlist', id: 'P1', title: 'Post by x', channel: 'x', entries: [
    { id: 'a', formats: [], thumbnails: [{ url: 'small', width: 150, height: 150 }, { url: 'big', width: 1080, height: 1350 }] },
    { id: 'b', formats: [{ vcodec: 'h264', height: 1280 }, { vcodec: 'none' }], thumbnails: [{ url: 'poster', width: 720, height: 1280 }] },
    null,
    { id: 'c', formats: [] }
  ]
};

test('toMedia keeps image and video entries of a carousel with their playlist index', () => {
  const m = C.toMedia(carousel, 'instagram');
  assert.deepEqual(m.items.map(i => [i.item, i.type, i.image]), [[1, 'image', 'big'], [2, 'video', 'poster']]);
  assert.deepEqual(m.items[1].heights, [1280]);
});

test('toMedia: single YouTube video', () => {
  const m = C.toMedia({ id: 'v', title: 'T', uploader: 'U', formats: [{ vcodec: 'vp9', height: 2160 }, { vcodec: 'avc1', height: 1080 }, { vcodec: 'avc1', height: 1080 }] }, 'youtube');
  assert.equal(m.items[0].item, 0);
  assert.deepEqual(m.items[0].heights, [2160, 1080]);
});

test('vertical video resolution is its shorter side', () => {
  assert.deepEqual(C.toMedia({ id: 's', formats: [{ vcodec: 'vp9', width: 1080, height: 1920 }] }, 'youtube').items[0].heights, [1080]);
});

test('qualities only offers what the source has', () => {
  assert.deepEqual(C.qualities([1080, 720]).map(q => q.id), ['best', '720', '480', '360', 'mp3', 'm4a']);
  assert.deepEqual(C.qualities([]).map(q => q.id), ['best', 'mp3', 'm4a']);
});

test('fileName and duration', () => {
  assert.equal(C.fileName('a/b:c*?"<>|', 'pdf'), 'a b c.pdf');
  assert.equal(C.fileName('..', 'pdf'), 'savedesk.pdf');
  assert.equal(C.duration(3723), '1:02:03');
  assert.equal(C.duration(65), '1:05');
});

test('buildPdf has one page per image and a correct xref table', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const pdf = C.buildPdf([{ jpeg, width: 1080, height: 1350 }, { jpeg, width: 1350, height: 1080 }], 'a4');
  const s = Buffer.from(pdf).toString('latin1');
  assert.match(s, /\/Count 2/);
  const xref = Number(s.match(/startxref\n(\d+)/)[1]);
  assert.equal(s.slice(xref, xref + 4), 'xref');
  const offsets = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)].map(m => Number(m[1]));
  offsets.forEach((o, i) => assert.ok(s.startsWith(`${i + 1} 0 obj`, o), 'object ' + (i + 1)));
  assert.throws(() => C.buildPdf([], 'fit'));
});

test('friendlyError', () => {
  assert.match(C.friendlyError('ERROR: [Instagram] x: Instagram sent an empty media response', 'instagram'), /Sign in/);
  assert.equal(C.friendlyError('WARNING: y\nERROR: Unsupported URL', 'youtube'), 'Unsupported URL');
});
