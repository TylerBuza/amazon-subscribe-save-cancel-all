# Chrome Web Store submission

- **Name:** Amazon Subscribe & Save: Cancel All & Reminders
- **Publisher:** Tyler Buza
- **Item ID:** `lfolfbnoncelnmacofhfjlldpfbdodji`
- **Submitted version:** 1.1.3
- **Submitted:** November 15, 2026
- **Submission result:** Google confirmed “Your extension was submitted for review.”
- **Publishing:** Public, free of charge, automatically publish after approval.
- **Category / language:** Shopping / English (United States).

[Developer dashboard](https://chrome.google.com/webstore/devconsole/ab29281a-4e54-4af0-b988-88e466d7d857/lfolfbnoncelnmacofhfjlldpfbdodji/edit/status)

[Public listing](https://chromewebstore.google.com/detail/amazon-subscribe-save-can/lfolfbnoncelnmacofhfjlldpfbdodji)

## Listing files

- `listing.json`: description, URLs, permission explanations, and data disclosures.
- `screenshot-01.png` through `screenshot-05.png`: 1280 × 800 screenshots in
  gallery order: product cards, Cancel All panel, toolbar menu, delivery
  reminder, and new subscription confirmation.
- `promo-small.png`: 440 × 280 search tile featuring “Cancel All or keep a few.”
- `icon128.png`: store icon.
- `../PRIVACY.md`: public privacy policy, linked from the listing and README.

## Rebuilding the artwork

Run `.\store\build-assets.ps1` from the repository root in Windows PowerShell
with Node.js 18+ and Google Chrome installed. Set `CHROME_PATH` if Chrome is
installed outside the default location.

All five images use the public captures in `screenshots/`. The last two
render `reminder.js` in a temporary Chrome profile, using the two unstarred
products, their photos, and their November 15 delivery estimate. The order
summary, clock, storage, and IDs are local fixtures. No Amazon login is needed.
Rebuilding the artwork does not update the live listing.

## Reviewer instructions submitted

No extension login. Use an Amazon test account on amazon.com, amazon.ca, or
amazon.co.uk. Open /auto-deliveries/viewsubscriptions with an active Subscribe
& Save subscription. Test Keep in the panel and toolbar menu; kept items are
excluded from Cancel All. Cancel only a test subscription you intend to end.
Reminders appear on other Amazon pages when a saved delivery estimate is within
7 days. If Amazon says No active subscriptions, old reminders clear.

No personal Amazon credentials were supplied.

## Original submission verification

- 20 cancellation and reminder regression tests passed.
- Both browser ZIPs were checked for the correct name, version, content scripts,
  and privacy policy.
- The original listing included two screenshots, the store icon, and promotional
  tile before submission.
- Live cancellation was not performed during this store submission.
