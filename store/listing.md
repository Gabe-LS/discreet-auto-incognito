# Chrome Web Store submission

Everything the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole) asks for, ready to copy. Sections follow the dashboard's tabs.

## Before you start

- [ ] Register a Chrome Web Store developer account (one-time US$5 fee) and verify your contact email.
- [x] Publish this repository on GitHub (https://github.com/Gabe-LS/discreet-auto-incognito), so the privacy policy has a public address.
- [ ] Build the upload: `scripts/package.sh` → `dist/discreet-auto-incognito-<version>.zip`.
- [ ] Render the images: `scripts/store-images.sh` → `store/images/`.

## Package

Upload `dist/discreet-auto-incognito-<version>.zip`. The name, summary, version and icons come from the manifest inside it.

## Store listing

**Summary** (from the manifest, 81 of 132 characters)
```
Automatically opens listed sites in Incognito and keeps them out of your history.
```

**Description**
```
Some sites are nobody else's business: a health portal, your bank, a gift you're planning, a private journal. Discreet Auto Incognito makes sure they always open in an Incognito window and never stay in your browsing history.

Add a site to your list once. From then on, whenever you open it — by typing the address, clicking a link or opening a bookmark — it opens in Incognito instead, automatically.

KEY FEATURES
• Automatic: listed sites open in Incognito with no extra clicks.
• Out of your history: visits never stay in your browsing history.
• Password-protected list: the list is stored encrypted, and only your password shows it.
• Domains and paths: list a whole site (example.com) or just one section (example.com/private).
• Smart editor: line numbers, problem highlighting, duplicate detection and A–Z sorting.
• Import and export: move your list between computers or keep a backup.
• Clean up: remove visits to listed sites that happened before you added them.
• Lightweight: no tracking, no analytics, no network requests of its own.
• Leaves nothing behind: uninstalling removes everything it stored.

PRIVACY
Everything stays on your device. The extension never sends any data anywhere. To recognise listed sites without your password, it keeps only salted fingerprints of your entries, never the entries themselves.

GOOD TO KNOW
• Your password can't be recovered. If you forget it, you can erase the list and start over.
• Incognito hides visits on your computer, not from the sites themselves or your network.
• Exported lists are plain text files. Keep them somewhere safe.
```

**Category:** Privacy & Security
**Language:** English

**Graphic assets** (all in `store/images/`)

| Dashboard field | File | Size |
|---|---|---|
| Store icon | `store-icon-128.png` | 128 × 128 |
| Screenshots | `screenshot-1-list.png`, `screenshot-2-locked.png`, `screenshot-3-menu.png` | 1280 × 800 |
| Small promo tile | `promo-small-440x280.png` | 440 × 280 |

The marquee promo tile (1400 × 560) and promo video are optional; leave them empty.

**Additional fields**
- Official URL: none.
- Homepage URL: `https://github.com/Gabe-LS/discreet-auto-incognito`
- Support URL: `https://github.com/Gabe-LS/discreet-auto-incognito/issues`
- Mature content: No.

## Privacy

**Single purpose**
```
Automatically opens the websites the user lists in an Incognito window and keeps those visits out of the browsing history.
```

**Permission justifications**

`webNavigation`
```
Detects when the user starts opening a page, so a page on the user's list can be opened in an Incognito window instead. Page addresses are checked on the device and never stored or sent.
```

`tabs`
```
Reads the address of the tab where a listed page was opened, so the extension can close that tab (if it was new) or return it to the page it was showing.
```

`history`
```
Removes visits to the user's listed sites, and to the extension's own settings page, from the browsing history. It also powers the optional "Purge matching history" action, which deletes older visits to listed sites. History is never read for any other purpose, stored or sent.
```

`storage`
```
Stores the user's list on the device: encrypted with the user's password, plus salted hashes used for matching. Session storage (memory only) keeps the list unlocked for 5 minutes after the user's last activity.
```

`alarms`
```
Ends the 5-minute unlock period of the settings page, even when the page is closed, so the list locks again automatically.
```

**Remote code:** No, I am not using remote code.

**Data usage**

Under "What user data do you plan to collect from users now or in the future?", tick nothing. The extension processes page addresses and history entries only on the device, and never collects or transmits them. Re-read the dashboard's definitions when you submit, and if you consider local processing of web history to be "handling" under its wording, tick **Web history** and **Website content** instead. The three certifications below apply either way.

Certify all three:
- [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL**
```
https://github.com/Gabe-LS/discreet-auto-incognito/blob/main/PRIVACY.md
```

## Distribution

- Payments: Free.
- Visibility: Public (or Unlisted, to share with chosen people first).
- Regions: All regions.

## After publishing

1. Copy the listing's address from the dashboard. It looks like `https://chromewebstore.google.com/detail/discreet-auto-incognito/<id>`.
2. Paste it into the last line of `README.md` (`[chrome-web-store]: …`). It's the only place the link is set.
3. Optional: give your local copy the same ID as the published one, so both share one list. In the dashboard, open **Package → View public key**, and put that value into `"key"` in `src/manifest.json`.

## Each update

1. Increase `version` in `src/manifest.json`.
2. Run `scripts/package.sh` and upload the new zip under **Package**.
3. If the interface changed, run `scripts/store-images.sh` and replace the screenshots.
