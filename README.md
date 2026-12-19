# Info — Church Event & Gathering Counter

A live, installable Progressive Web App (PWA) for counting church event, education, and gathering participants by **age group** and **incharge leader** — using participant names (not raw numbers), automatic real-time totals, audit stamps, QR code sharing, and an admin console.

- **Live Firebase URL**: `https://info-sni-church.web.app`
- **Custom Domain**: `https://info.sni.org.in`
- **Firebase Project**: `info-sni-church`

## Features

- **Mandatory Authentication**: Google Sign-In & Email/Password login, sign-up, and password reset.
- **Custom Age Groups**: Defaults to *Adult Male, Adult Female, Youth Male, Youth Female, Student Male, Student Female, Children* — with Add, Edit, Reorder, Color, and Remove options.
- **Unlimited Incharges & Name-Based Counting**: Every leader adds their name as a row and enters actual participant names under each age group (auto-counted live).
- **Full Audit Stamps**: Subtle **Added by**, **Edited by**, and **Removed by** stamps on every entry, plus soft-delete and restore support.
- **Totals**: Incharge row totals, Age Group column totals, and Grand Total update in real time.
- **Multiple Views & Filters**:
  - **Table View**: Sticky left *Incharge Name* column with horizontally scrollable age groups, sticky right row total, and sticky bottom totals row.
  - **List View**: Full participant log with audit stamps.
  - **Grid View**: Mobile-friendly cards per incharge.
  - **Summary View**: Bar breakdown by age group and incharge, CSV export, and print-ready report.
- **Share via Link or QR Code**: Any logged-in user who opens a shared link or scans the QR opens the event directly inside their app.
- **Admin Console** (admin account only): View/remove/restore all users and view/manage all information pages.
- **PWA Installable App**: Custom `Info` app icon, startup install prompt popup, and permanent Install App button.

## Local Development

```bash
npm install
npm run dev
```

## Build & Deploy

```bash
npm run build
npx -y firebase-tools@latest deploy --project info-sni-church
```
