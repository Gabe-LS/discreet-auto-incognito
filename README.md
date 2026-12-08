# Discreet Auto Incognito

A Chrome extension that automatically opens listed sites in Incognito and keeps them out of your history.

**[Install from the Chrome Web Store][chrome-web-store]**

Add a site to your list once. From then on, whenever you open it — by typing the address, clicking a link or opening a bookmark — it opens in an Incognito window instead, and nothing about the visit is kept in your regular browsing history. The list itself is encrypted and hidden behind a password.

## Features

- **Automatic** — listed sites open in Incognito with no extra clicks.
- **Out of your history** — visits never stay in your browsing history.
- **Password-protected list** — the list is stored encrypted; only your password shows it.
- **Domains and paths** — list a whole site (`example.com`) or just one section (`example.com/private`).
- **Import and export** — move your list between computers or keep a backup.
- **Lightweight** — no dependencies, no tracking, no network requests of its own.
- **Leaves nothing behind** — uninstalling removes everything it stored.

## Installation

Requires Google Chrome 116 or later.

### From the Chrome Web Store (recommended)

1. Open [Discreet Auto Incognito on the Chrome Web Store][chrome-web-store].
2. Click **Add to Chrome**, then **Add extension**.
3. Pin the extension from the puzzle-piece menu so its icon is always visible.

The Web Store version updates automatically.

### From source

For trying out changes or reading the code first:

1. Download this repository (**Code → Download ZIP**) and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `src` folder.
4. Pin the extension from the puzzle-piece menu so its icon is always visible.

A copy installed from source doesn't update automatically. Its list is also kept separately from the Web Store version's.

## Getting started

1. Click the extension's icon to open its settings.
2. Create a password. **It can't be recovered**, so keep it somewhere safe, such as a password manager.
3. Type the sites you want to open in Incognito, one per line, and click **Save**.

That's it. Next time you open one of those sites, it opens in an Incognito window.

## Adding sites

One entry per line:

| You write | It covers |
|---|---|
| `example.com` | example.com and all its subdomains, such as `www.example.com` and `mail.example.com` |
| `example.com/private` | only `/private` and the pages below it, such as `/private/photos` (not `/private-notes`) |
| `# Work` | a comment, useful as a heading to group entries |

You can also paste a full address such as `https://www.example.com/page?id=1`: the extension keeps what matters and ignores the rest. A leading `*.` or a trailing `*` is accepted too.

The editor helps you keep the list tidy:
- **Line numbers** — lines with a problem are marked red (not valid) or amber (duplicate, or already covered by another entry). Hover over a number to see why.
- **Problem bar** — the bar under the list shows the first problem. Click it to jump to that line, and click again to go to the next one.
- **Sort A–Z** — sorts your entries alphabetically. Comment lines stay in place, so each group is sorted on its own.
- **Duplicates** — `example.com`, `Example.com` and `https://example.com/` are recognised as the same entry and only kept once.

## Settings menu

Open the **☰** menu at the top right of the settings page for:

- **About** — version and credits.
- **Import (merge)** — add entries from a file to your list. Works while the list is locked, too.
- **Import (replace)** — replace your list with the one in a file.
- **Export** — save your list as a `.json` file. **The file isn't encrypted**, so store it somewhere safe.
- **Change password**
- **Purge matching history** — remove visits to listed sites that happened before you added them.
- **Lock** — hide the list again right away.
- **Erase list and password** — shown while locked. Use it if you forget your password: it deletes the list so you can start over.

## Privacy and security

**What stays private**

- The list is stored encrypted with your password. Without it, the list can't be read from the settings page.
- To recognise sites while your list is locked, the extension keeps only scrambled fingerprints (salted hashes) of your entries, never the entries themselves.
- You can add sites while the list is locked, and you don't need the password to do so.
- After you unlock, the list stays open for **5 minutes after your last click or keypress**, so reloading the page doesn't ask for the password again. That unlock exists only in memory, and Chrome forgets it when you quit. **Lock** ends it at once.
- The extension makes no network requests of its own, has no analytics, and sends your data nowhere. See the [privacy policy](PRIVACY.md).

**What to keep in mind**

- **The password protects against casual snooping, not a determined attacker with access to your computer.** Someone who can open Chrome's developer tools on your computer could test guesses: "is facebook.com on the list?" can be answered from the fingerprints, even without the password.
- **Incognito hides your visits on this computer, not from the sites themselves or your network.** Your internet provider, employer or school can still see which sites you connect to.
- **Exports are plain text.**

## Permissions

| Permission | Why it's needed |
|---|---|
| Read and change your browsing history | Remove listed sites (and the settings page) from your history |
| Read your browsing activity (`tabs`, `webNavigation`) | Notice when you open a listed site, and close or go back in the original tab |
| Storage | Keep your encrypted list on your computer |
| Alarms | Lock the list again 5 minutes after you stop using the settings page |

The extension can't run inside Incognito windows itself. That's deliberate, and it doesn't affect how it works.

## Known limitations

- **A request may start before it's stopped.** If the extension has been idle, the site may receive the first request from your regular window before the tab is sent back. The visit is still removed from your history right away.
- **Some traces may remain.** If you open a listed site from a page in an existing tab, that tab's back/forward list can briefly keep an entry for it. If Chrome is slow to close a new tab, it can appear under "Recently closed". Chrome doesn't let extensions remove either.
- **No wildcard endings or regular expressions.** `example.*` or a regex can't be matched against encrypted fingerprints, so list each site separately.
- **Chrome only.** Other Chromium browsers may work but aren't tested.

## Uninstalling

Right-click its icon and choose **Remove from Chrome**, or remove it from `chrome://extensions`. Chrome deletes everything the extension stored, and it leaves nothing anywhere else.

## Development

There's no build step: `src/` is the extension.

```
Discreet Auto Incognito/
├── src/                  the extension: load this folder unpacked; it is what gets published
│   ├── manifest.json
│   ├── sw.js             background worker: recognising sites, opening Incognito, history clean-up
│   ├── lib.js            shared: entry parsing, validation, sorting, hashing
│   ├── options/          settings page (vault.js holds the list encryption)
│   └── icons/
├── assets/icon.png       512 px source of every icon (not shipped)
├── scripts/
│   ├── icons.sh          regenerates src/icons/ from assets/icon.png
│   ├── package.sh        builds the Chrome Web Store upload into dist/
│   ├── store-images.sh   renders the Web Store images into store/images/
│   └── render.swift      the WebKit renderer it uses
├── store/
│   ├── listing.md        everything the Web Store dashboard asks for, ready to paste
│   ├── pages/            pages the store images are rendered from
│   └── images/           store icon, screenshots and promo tile
├── dist/                 build output (git-ignored)
├── PRIVACY.md            privacy policy (also the Web Store privacy policy URL)
└── LICENSE               MIT License
```

To build the file to upload to the Chrome Web Store:

```sh
scripts/package.sh
```

This creates `dist/discreet-auto-incognito-<version>.zip`. It needs `python3` and `zip`, both built into macOS. The script removes the manifest's `key` field, checks that every file the manifest refers to exists, and refuses to run if a private key (`*.pem`) is inside `src/`. Increase `version` in `src/manifest.json` before each upload.

`scripts/icons.sh` regenerates the extension icons in `src/icons/` from `assets/icon.png`.

`scripts/store-images.sh` renders the store icon, screenshots and promo tile from `store/pages/`, using the extension's own stylesheet. It uses macOS's built-in WebKit through `scripts/render.swift`, so no browser is needed, only the Xcode Command Line Tools (`xcode-select --install`). [`store/listing.md`](store/listing.md) has the listing text, permission justifications and data-use answers for the dashboard, plus the steps for publishing and updating.

The `key` field in `src/manifest.json` gives the unpacked extension a fixed ID (`ocbokfilhjencgihknhahmmhbdajljob`), so your saved list survives moving the folder. Only the public key is stored; there's no private signing key, because publishing through the Chrome Web Store doesn't need one.

## Credits

[Icon created by Cap Cool (Flaticon)](https://www.flaticon.com/free-icon/secret_9930459), used under the Flaticon free licence.

## License

The code is released under the [MIT License](LICENSE). The icon is not covered by it: it belongs to its author and is used under [Flaticon's licence](https://www.flaticon.com/legal), which requires the credit above.

<!-- After publishing, replace this with the listing's address from the Chrome Web Store developer dashboard. It is the only place the link needs to be set. -->
[chrome-web-store]: https://chromewebstore.google.com/
