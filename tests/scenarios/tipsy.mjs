import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  page.setDefaultTimeout(8000);
  await setup(page, { hud: true });
  const ev = (f, x) => page.evaluate(f, x);
  const say = (name, ok, extra = '') => console.log(`TIPSY ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await ev(() => {
    document.querySelector('#title').style.display = 'none';
    at(0, 60);
    adv(3);
  });
  const uni = () => ev(() => harmakyla.post.finalMaterial.uniforms.uTipsy.value.x);
  say('sober at first', (await uni()) === 0 && !(await ev(() => document.body.classList.contains('tipsy'))));
  await ev(() => {
    adv(1);
    harmakyla.render();
  });
  await shot('sober');
  await ev(() => {
    harmakyla.chauffeur.takeHome(5);
    adv(3);
    harmakyla.render();
  });
  await shot('t3');
  const first = await uni();
  const text = await ev(() => document.querySelector('#tipsy').innerText + ' | ' + getComputedStyle(document.querySelector('#tipsy')).display);
  await ev(() => {
    adv(12);
    harmakyla.render();
  });
  await shot('t15');
  const mid = await uni();
  await ev(() => {
    adv(10);
    harmakyla.render();
  });
  await shot('t25');
  const late = await uni();
  await ev(() => {
    adv(8);
    harmakyla.render();
  });
  const end = await uni();
  say('strong, weaker, gone', first > 0.8 && mid < first && late < mid && end === 0, [first, mid, late, end].map((x) => x.toFixed(2)).join(' '));
  say('text', /Sober in 2\d s/.test(text), text.replace(/\n/g, ' / '));
  const secondsAfter = (strength) => ev((strength) => { harmakyla.chauffeur.takeHome(strength); return harmakyla.chauffeur.secondsToSober; }, strength);
  const [weak, strong] = [await secondsAfter(2.2), await secondsAfter(11)];
  say('a strong drink lasts longer than a weak one', weak > 8 && strong > weak * 4, `${weak.toFixed(0)} s, ${strong.toFixed(0)} s`);
  await ev(() => { for (let i = 0; i < 200 && harmakyla.chauffeur.isDriving; i++) adv(1); adv(1); harmakyla.render(); });
  say('no pill afterwards', !(await ev(() => document.body.classList.contains('tipsy'))));
};
