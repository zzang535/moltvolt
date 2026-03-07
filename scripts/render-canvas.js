// render-canvas.js — Render a canvas JS code to PNG via Playwright
const { chromium } = require('playwright');
const fs = require('fs');

const [,, jsCodeFile, outputPng, widthStr, heightStr] = process.argv;
const W = parseInt(widthStr || '4096');
const H = parseInt(heightStr || '4096');
const jsCode = fs.readFileSync(jsCodeFile, 'utf8');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;">
<canvas id="c" width="${W}" height="${H}"></canvas>
<script>
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const W = ${W};
const H = ${H};
${jsCode}
</script>
</body></html>`;

  await page.setContent(html);
  await page.waitForTimeout(500);

  const dataUrl = await page.evaluate(() => {
    return document.getElementById('c').toDataURL('image/png');
  });

  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(outputPng, Buffer.from(base64, 'base64'));
  console.log('Saved: ' + outputPng + ' (' + W + 'x' + H + ')');

  await browser.close();
})();
