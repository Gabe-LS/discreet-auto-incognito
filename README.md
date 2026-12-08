# Discreet Auto Incognito

A Chrome extension that automatically opens listed sites in Incognito and keeps them out of your history.

**[Install from the Chrome Web Store][chrome-web-store]**

Add a site to your list once. From then on, whenever you open it (by typing the address, clicking a link or opening a bookmark), it opens in an Incognito window instead, and nothing about the visit is kept in your regular browsing history. The list itself is encrypted and hidden behind a password.

## Features

- **Automatic:** listed sites open in Incognito with no extra clicks.
- **Out of your history:** visits never stay in your browsing history.
- **Password-protected list:** the list is stored encrypted, and only your password shows it.
- **Domains and paths:** list a whole site (`example.com`) or just one section (`example.com/private`).
- **Import and export:** move your list between computers or keep a backup.
- **Lightweight:** no dependencies, no tracking, no network requests of its own.
- **Leaves nothing behind:** uninstalling removes everything it stored.

## Install

### From Chrome Web Store

1. Open [Discreet Auto Incognito on the Chrome Web Store][chrome-web-store].
2. Click **Add to Chrome**, then **Add extension**.
3. Pin the extension from the puzzle-piece menu so its icon is always visible.

The Web Store version updates automatically.

### From source (developer mode)

1. Clone this repository
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** and select the `extension/` folder

Chrome 116 or later. A copy installed from source doesn't update automatically. It always has the ID `ocbokfilhjencgihknhahmmhbdajljob` (set by the `key` in its manifest), so its list survives moving the folder, but it is kept separately from the Web Store version's list.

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
- **Line numbers:** lines with a problem are marked red (not valid) or amber (duplicate, or already covered by another entry). Hover over a number to see why.
- **Problem bar:** the bar under the list shows the first problem. Click it to jump to that line, and click again to go to the next one.
- **Sort A–Z:** sorts your entries alphabetically. Comment lines stay in place, so each group is sorted on its own.
- **Duplicates:** `example.com`, `Example.com` and `https://example.com/` are recognised as the same entry and only kept once.

## Settings menu

Open the **☰** menu at the top right of the settings page for:

- **About:** version and credits.
- **Import (merge):** add entries from a file to your list. Works while the list is locked, too.
- **Import (replace):** replace your list with the one in a file.
- **Export:** save your list as a `.json` file. **The file isn't encrypted**, so store it somewhere safe.
- **Change password**
- **Purge matching history:** remove visits to listed sites that happened before you added them.
- **Lock:** hide the list again right away.
- **Erase list and password:** shown while locked. Use it if you forget your password: it deletes the list so you can start over.

## How it works

When you start opening a listed site, the extension opens it in an Incognito window, and closes the original tab if it was new or sends it back to the page it was showing. Any visit that still reaches your history is removed at once.

To recognise listed sites without your password, the extension keeps only salted fingerprints (HMAC-SHA-256 hashes) of your entries. The readable list is encrypted (ECDH P-256 and AES-GCM), with the key protected by your password (PBKDF2-SHA-256, 600,000 iterations).

The extension can't run inside Incognito windows itself. That's deliberate, and it doesn't affect how it works.

### Known limits

- **A request may start before it's stopped.** If the extension has been idle, the site may receive the first request from your regular window before the tab is sent back. The visit is still removed from your history right away.
- **Some traces may remain.** If you open a listed site from a page in an existing tab, that tab's back/forward list can briefly keep an entry for it. Chrome doesn't let extensions remove it. Closed tabs showing a listed site or the settings page are removed from "Recently closed" as they appear, but a closed tab whose back/forward list includes a listed site further back keeps it there.
- **No wildcard endings or regular expressions.** `example.*` or a regex can't be matched against encrypted fingerprints, so list each site separately.
- **Chrome only.** Other Chromium browsers may work but aren't tested.

### Why Chrome warns at install

| Permission | Why it's needed |
|---|---|
| Read and change your browsing history (`history`, `sessions`) | Remove listed sites (and the settings page) from your history and from "Recently closed" |
| Read your browsing activity (`tabs`, `webNavigation`) | Notice when you open a listed site, and close or go back in the original tab |
| Storage | Keep your encrypted list on your computer |
| Alarms | Lock the list again 5 minutes after you stop using the settings page |

## Uninstalling

Right-click its icon and choose **Remove from Chrome**, or remove it from `chrome://extensions`. Chrome deletes everything the extension stored, and it leaves nothing anywhere else.

## Project structure

```
extension/
├── manifest.json
├── sw.js             background worker: recognising sites, opening Incognito, history clean-up
├── lib.js            shared: entry parsing, validation, sorting, hashing
├── options/
│   ├── options.html  settings page
│   ├── options.css
│   ├── options.js
│   └── vault.js      encryption of the readable list
└── icons/            16, 32, 48 and 128 px
```

There's no build step: the folder is the extension.

## Privacy

Everything stays on your device. The extension makes no network requests of its own, has no analytics, and sends your data nowhere.

- The list is stored encrypted with your password, and the extension recognises sites using salted fingerprints, never the entries themselves.
- After you unlock, the list stays open for **5 minutes after your last click or keypress**. That unlock exists only in memory, and Chrome forgets it when you quit. **Lock** ends it at once.
- **The password protects against casual snooping, not a determined attacker with access to your computer.** Someone who can open Chrome's developer tools on your computer could test guesses: "is facebook.com on the list?" can be answered from the fingerprints, even without the password.
- **Incognito hides your visits on this computer, not from the sites themselves or your network.** Your internet provider, employer or school can still see which sites you connect to.
- **Exports are plain text.**

See [PRIVACY.md](PRIVACY.md).

## Credits

Icon [designed by Cap Cool from Flaticon](https://www.flaticon.com/free-icon/secret_9930459) ("Secret"). It is used under Flaticon's licence, which requires this attribution.

## Support

Found a bug or have a question? [Open an issue](https://github.com/Gabe-LS/discreet-auto-incognito/issues).

## Licence

The code is released under the [MIT License](LICENSE). The icon is not covered by it: it belongs to its author and is used under [Flaticon's licence](https://www.flaticon.com/legal), which requires the credit above.

<!-- After publishing, replace this with the listing's address from the Chrome Web Store developer dashboard. It is the only place the link needs to be set. -->
[chrome-web-store]: https://chromewebstore.google.com/
