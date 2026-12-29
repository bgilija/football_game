import { appConfig } from '../app.config.ts';

export interface Version {
  /** Seven letters of the commit. */
  readonly id: string;
  readonly date: string;
  /** First line of the commit message. */
  readonly title: string;
  /** Commits until then. It is also the version code of the Android app. */
  readonly number: number;
  readonly apk: boolean;
  /** Whether the app was signed with the key of the owner. */
  readonly signed: boolean;
}

const escape = (text: string): string =>
  text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);

/** A plain page with all versions for people who test the game. It is not part of the game. */
export function page(versions: readonly Version[]): string {
  const rows = versions.map(({ id, date, title, number, apk, signed }, index) => {
    const app = apk
      ? `<a class="button" href="apk/pixel-career-${number}.apk" download>APK ${number}</a>`
      : '<span class="none">no APK</span>';
    const warning = apk && !signed ? '<p class="none">Test key: remove the old app first.</p>' : '';
    return `<li>
      <h2>${escape(title)}</h2>
      <p><time>${date.slice(0, 16).replace('T', ' ')}</time> · ${id}</p>
      <p><a class="button" href="${index === 0 ? './' : `v/${id}/`}">Play</a> ${app}</p>${warning}
    </li>`;
  });
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>${appConfig.title}: versions</title>
    <style>
      body { margin: 0 auto; max-width: 560px; padding: 20px; font: 18px/1.4 system-ui, sans-serif;
        color: #f4f1de; background: ${appConfig.themeColor}; }
      h1 { font-size: 26px; }
      h2 { margin: 0; font-size: 18px; }
      p { margin: 8px 0 0; }
      ul { display: grid; gap: 12px; padding: 0; list-style: none; }
      li { padding: 16px; background: #234b2f; }
      time, .none { color: #c9d3c4; }
      .button { display: inline-block; padding: 12px 18px; font-weight: 700; text-decoration: none;
        color: ${appConfig.themeColor}; background: #f2c14e; }
    </style>
  </head>
  <body>
    <h1>${appConfig.title}: versions</h1>
    <p>“Play” opens a version in the browser, from where it can be added to the home screen. The APK
    is for Android. All versions in the browser share their saved games.</p>
    <ul>
    ${rows.join('\n    ')}
    </ul>
  </body>
</html>
`;
}
