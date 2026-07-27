const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { parseShotDeckHtml } = require('../src/parser');

function fixture(name) {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
}

test('parses a real ShotDeck detail capture', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-1.html'));

  assert.equal(shot.film, 'Back to Black');
  assert.equal(shot.year, '2024');
  assert.equal(shot.shotId, 'YV9XGDC7');
  assert.equal(shot.imageUrl, 'https://shotdeck.com/assets/images/stills/thumb/small_YV9XGDC7.jpg');
  assert.equal(shot.fields.Tags, 'sitting on bed, playing guitar, hairband, painted brick, writing song');
  assert.equal(shot.fields.Director, 'Sam Taylor-Johnson');
  assert.equal(shot.fields.Cinematographer, 'Polly Morgan');
  assert.equal(shot.fields['Shot Time'], '00:09:19');
  assert.equal(shot.fields['Frame Size'], 'Medium Wide');
  assert.equal(shot.fields['Story Location'], 'Earth > Europe > United Kingdom > England > London');
  assert.equal(shot.fields['Filming Location'], 'Earth > Europe > United Kingdom > England > London');
});

test('parses another shot from the same film without mixing fields', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-2.html'));

  assert.equal(shot.film, 'Back to Black');
  assert.equal(shot.year, '2024');
  assert.equal(shot.shotId, 'EOCDBMKH');
  assert.equal(shot.fields.Tags, 'sitting on bench, writing, notebook, holding pen, sweater');
  assert.equal(shot.fields['Shot Time'], '00:08:56');
});

test('uses the active shot details instead of a stale movie link elsewhere on the page', () => {
  const activeDetails = fixture('back-to-black-1.html').replace(
    '<div id="shot-details-body" data-film="Back to Black" data-year="2024">',
    '<div id="shot-details-body"><a class="plainlink" href="/browse/stills#/movie/55887~Back+to+Black">Back to Black</a><a href="/browse/stills#/year/2024-2024">2024</a>',
  );
  const pageWithStaleResult = [
    '<a href="/browse/stills#/movie/99999~Wolfs">Wolfs</a>',
    '<a href="/browse/stills#/year/2025-2025">2025</a>',
    activeDetails,
  ].join('');

  const shot = parseShotDeckHtml(pageWithStaleResult);

  assert.equal(shot.film, 'Back to Black');
  assert.equal(shot.year, '2024');
});

test('uses the newest detail panel when ShotDeck leaves an older panel in the page', () => {
  const stalePanel = fixture('back-to-black-1.html')
    .replace('data-film="Back to Black"', 'data-film="Wolfs"')
    .replace('data-year="2024"', 'data-year="2019"');
  const currentPanel = fixture('back-to-black-2.html');

  const shot = parseShotDeckHtml(`${stalePanel}${currentPanel}`);

  assert.equal(shot.film, 'Back to Black');
  assert.equal(shot.year, '2024');
  assert.equal(shot.shotId, 'EOCDBMKH');
});

test('parses the visible title of a commercial capture without a movie link', () => {
  const shot = parseShotDeckHtml(`
    <div id="shot-details-body">
      <h4 id="shotModalTitle">
        <a href="/browse/stills#/brand/Vogue">Vogue</a>,
        <a href="/browse/stills#/brand/Vogue+Italia">Vogue Italia</a> - “<a href="/browse/stills#/commercial/54268~Vogue">Put It On Your Face</a>”
        <span id="shotModalTitleYear">(<a href="/browse/stills#/year/2021-2021">2021</a>)</span>
      </h4>
      <div id="hero"><a href="/browse/recordviewajax/image/5C63F2JS/viewtype/full-size/show/1"><img id="shot_details_hero" src="https://shotdeck.com/assets/images/stills/thumb/small_5C63F2JS.jpg"></a></div>
      <div class="detail-group"><div class="detail-type">Tags:</div><div class="details">beauty, makeup, fashion</div></div>
      <div class="detail-group"><div class="detail-type">Shot Time:</div><div class="details">00:01:10</div></div>
      <div class="detail-group"><div class="detail-type">Frame Size:</div><div class="details">Close Up</div></div>
    </div>
  `);

  assert.equal(shot.film, 'Vogue, Vogue Italia - “Put It On Your Face”');
  assert.equal(shot.year, '2021');
  assert.equal(shot.shotId, '5C63F2JS');
  assert.equal(shot.fields['Shot Time'], '00:01:10');
});

test('keeps optional and previously unknown fields', () => {
  const shot = parseShotDeckHtml(fixture('dynamic-fields.html'));

  assert.equal(shot.fields['Costume Designer'], 'Example Designer');
  assert.equal(shot.fields['Original Aspect Ratio'], '2.39');
  assert.equal(shot.fields['Optical Format'], 'Anamorphic');
  assert.equal(shot.fields.VFX, 'Heavy VFX');
  assert.equal(shot.fields['Location Type'], 'Stage');
  assert.equal(shot.fields['Custom Field'], 'Keep me');
});

test('rejects captures without a film identity or detail fields', () => {
  assert.throws(() => parseShotDeckHtml('<div>not a shot</div>'), /无法识别/);
});
