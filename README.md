# SaqBol

**Paste a suspicious message and see why it looks like a scam, in Kazakh, Russian or English. The text never leaves your device.**

[Қазақша нұсқасы](README.kk.md) | [Live demo](https://ramazanabdimalik.github.io/saqbol/)

![SaqBol marks the dangerous phrases in a message and explains each one](docs/screenshots/result.png)

## The problem

In the first eleven months of 2026, Kazakhstan registered [18,888 internet fraud cases](https://rus.baq.kz/kiberbezopasnost-v-kazahstane-kak-zaschischali-tsifrovye-prava-grazhdan-v-2026-godu-320061079/). That is fewer than a year earlier, but the money lost grew: [over 10.3 billion tenge in nine months, up 24.3%](https://taspanews.kz/novosti-kazakhstana/v-kazakhstane-internet-moshennichestv-stalo-na-22-menshe-no-ushcherb-prevysil-10-mlrd-tenge-815458319728/).

Many of these schemes start with a message or a call: "your card is blocked", "I'm from the bank, tell me the code", "Mum, this is my new number". The person reading it is frightened and in a hurry, and needs a clear answer in their own language.

## What SaqBol does

- **Checks a message.** It gives a risk level, highlights the exact suspicious phrases and explains each one in a sentence.
- **Checks links without opening them.** It spots sites that imitate known organisations, hidden addresses, shortened links and swapped Latin and Cyrillic letters.
- **Says what to do next.** Every result ends with concrete steps and can be copied to send to a relative.
- **Trains people.** "Scam or real?" is an eight-message game that shows what gave each scam away.
- **Helps after the fact.** One page lists the first five steps and the hotlines of the police and major banks, taken from [gov.kz](https://www.gov.kz/situations/733/intro?lang=ru).

| Check | Practice | If you were scammed |
| --- | --- | --- |
| ![Input page](docs/screenshots/check.png) | ![Practice game](docs/screenshots/train.png) | ![Help page](docs/screenshots/help.png) |

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

```bash
git clone https://github.com/ramazanabdimalik/saqbol.git
cd saqbol
npm start
```

Open http://localhost:8080.

```bash
npm test           # automated tests
npm run evaluate   # results on the example messages
```

## How it works

```mermaid
flowchart LR
  A[Message] --> B[Find links]
  A --> C[Undo swapped letters]
  B --> D[Judge each address]
  C --> E[Match fraud signs]
  D --> F[Combine weights]
  E --> F
  F --> G[Risk level]
  F --> H[Highlights and explanations]
```

1. `src/links.js` finds links and compares each address with a list of official domains and commonly imitated names.
2. `src/analyze.js` turns look-alike letters back, so `Kаspi` with a Cyrillic `а` is still recognised.
3. `src/signals.js` holds the fraud signs. Each has a weight and patterns in three languages. A genuine warning such as "never share this code" is not counted as a request for the code.
4. The weights are combined into a score from 0 to 100. From 25 the message is "suspicious", from 60 it is "high risk". The score is not a probability, so the interface shows only the level.

**Why rules and not a language model?** Rules work offline, cost nothing to run, keep private messages private, and can always show which phrase caused the warning.

**Privacy is enforced, not just promised.** The page's Content Security Policy sets `connect-src 'none'`, so the browser itself blocks scripts from sending data out.

**No dependencies.** Plain HTML, CSS and JavaScript modules, with no build step.

## How well it works

The example messages were written by the author, not collected from real victims, so **real-world accuracy has not been measured**.

Two sets of 36 messages were each run once before the rules had been adjusted to them:

| Set | Scams flagged | Real messages flagged by mistake |
| --- | --- | --- |
| Check set 1, first run | 10 of 18 | 0 of 18 |
| Check set 2, first run | 14 of 18 | 2 of 18 |

After each run the rules were extended to cover the misses. All 110 example messages now get the right verdict, but that only guards against regressions. It is not an accuracy figure.

## Limitations

- New schemes and unusual wording can be missed. "No clear signs" does not mean "safe", and the interface says so.
- It reads text only: no voice calls, screenshots or attachments.
- The list of official domains is short and has to be kept up to date by hand.

## Next steps

1. Collect real, anonymised messages with consent and measure accuracy properly.
2. Read text from screenshots on the device.
3. Add a Telegram bot and a "Share to SaqBol" option on phones.
4. Have a fraud specialist and native speakers review the rules and texts.

## Project structure

```
index.html, styles.css   page and styling
src/app.js               interface
src/analyze.js           scoring and highlighting
src/signals.js           fraud signs and weights
src/links.js             link checks
src/i18n.js              all texts in three languages
data/                    example messages
test/                    automated tests
docs/                    submission texts and pitch
```

Code comments are in Kazakh.

## Credits

Built with the help of Claude, an AI assistant by Anthropic. Typeface: [Golos Text](https://github.com/googlefonts/golos-text), SIL Open Font License 1.1. Code: [MIT](LICENSE).

SaqBol is an independent project and is not affiliated with any bank or government body named in it.
