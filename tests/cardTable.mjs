// Puts you at the bar of the pub with the first question open. P is the pub, and until() lets time pass.
export async function sitDownAtCards(page) {
  await page.evaluate(() => {
    for (const key of ['pub', 'purse']) localStorage.removeItem(`harmakyla-${key}`);
    const P = globalThis.P = harmakyla.stories.pub;
    Object.assign(P.memory, { isOpen: true, visits: 2, told: 0, debt: 0, age: 'young', known: [] });
    globalThis.until = (isSo, most = 60) => {
      for (let i = 0; i < most * 10; i++) {
        if (isSo()) return true;
        adv(0.1);
      }
      return isSo();
    };
    P.goIn();
  });
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  await page.evaluate(() => until(() => harmakyla.choice.isOpen, 30));
}
