// Every step down has to draw fewer pixels, on a phone too.
export default async (page) => {
  const pixels = {};
  for (const level of ['high', 'medium', 'low']) {
    await page.evaluate((chosen) => localStorage.setItem('harmakyla-quality', `"${chosen}"`), level);
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
    pixels[level] = await page.evaluate(() => {
      Object.defineProperty(window, 'devicePixelRatio', { value: 3 });
      harmakyla.resize();
      const { width, height } = harmakyla.canvas;
      return width * height;
    });
  }
  console.log(`LEVELS ${pixels.high > pixels.medium && pixels.medium > pixels.low ? 'ok' : 'BAD'} ${JSON.stringify(pixels)}`);
};
