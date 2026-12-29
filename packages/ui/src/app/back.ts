import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** What the way back means, the most urgent first: the careful answer, closing, going back. */
const WAYS = ['.dialog [data-answer="no"]', '.dialog [data-deal="close"]', '[data-back]'];

/** Does what a tap on the way back would do. False on the title screen and while a chance is played. */
export function goBack(): boolean {
  for (const way of WAYS) {
    const button = [...document.querySelectorAll<HTMLElement>(way)]
      .filter((each) => each.checkVisibility({ visibilityProperty: true }))
      .at(-1);
    if (!button) continue;
    button.click();
    return true;
  }
  return false;
}

/** The back button or gesture of the phone moves inside the game before it leaves it. */
export function listenForBack(): void {
  if (Capacitor.isNativePlatform()) {
    void App.addListener('backButton', () => {
      if (!goBack()) void App.minimizeApp();
    });
    return;
  }
  // In a browser there has to be something to go back from. Without a touch it would not count.
  let armed = false;
  const arm = (): void => {
    if (armed) return;
    armed = true;
    history.pushState('inside', '');
  };
  window.addEventListener('pointerup', arm);
  window.addEventListener('popstate', () => {
    armed = false;
    if (goBack()) arm();
  });
}
