# Discreet Auto Incognito: privacy policy

Last updated: 9 December 2026

Discreet Auto Incognito is a browser extension that opens the websites you list in an Incognito window and keeps them out of your browsing history. This policy explains what data it handles and what it does with that data.

## Summary

- Everything stays on your device. The extension sends nothing anywhere.
- It has no accounts, analytics, tracking, advertising or remote code.
- Uninstalling it deletes everything it stored.

## Data the extension handles

**Your list of sites**
The sites you add are stored on your device, in the browser's extension storage. The list is kept in two forms:
- encrypted with your password, so it can be shown to you on the settings page;
- as salted one-way hashes (fingerprints), so the extension can recognise listed sites without your password.

Your password itself is never stored.

**The addresses of pages you open**
To recognise a listed site, the extension checks the address of each page you open against the hashes of your list. This check happens on your device and in memory only. Addresses are not recorded, stored or sent anywhere.

**Your browsing history**
The extension uses the browser's history permission only to *remove* entries for listed sites (and for its own settings page). It doesn't read, keep or send your history. If you use **Purge matching history**, it searches your history on your device to find and delete visits to listed sites.

**Unlock session**
After you unlock the list, the key that opens it is kept in the browser's session memory for 5 minutes after your last activity. It is never written to disk, and the browser discards it when it quits.

**Exports**
If you export your list, the file is saved where you choose. It isn't encrypted. Keeping it safe is up to you.

## What the extension does not do

- It doesn't collect, transmit, sell or share any data.
- It doesn't contact any server, including the developer's.
- It doesn't use your data for advertising, profiling or credit decisions, or for anything other than its single purpose described above.
- It doesn't load or run code from outside the extension.

## Permissions

- **Web navigation and tabs:** recognises when you open a listed site, open it in Incognito, and close or go back in the original tab.
- **History:** removes listed sites and the extension's settings page from your history.
- **Sessions:** finds closed tabs showing a listed site or the settings page, so they can be removed from "Recently closed". Nothing about them is kept.
- **Storage:** keeps your encrypted list and its hashes on your device.
- **Alarms:** locks the list again 5 minutes after you stop using the settings page.

## Deleting your data

- **Erase list and password**, in the settings menu while the list is locked, deletes the list.
- Uninstalling the extension deletes everything it stored.

## Changes and contact

If this policy changes, the new version will appear here with a new date.

For questions about this policy, open an issue at [github.com/Gabe-LS/discreet-auto-incognito](https://github.com/Gabe-LS/discreet-auto-incognito/issues).
