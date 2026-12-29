# Puvan & Suganthi: wedding invitation

A static website with no build step. `index.html` is the page, and any static host can serve it.

To preview it on a computer, run `python3 -m http.server` in this folder and open http://localhost:8000.
Opening the file directly also works, but the paintings stay still.

## Connect the RSVP form to Google Sheets

1. Open the RSVP Google Sheet (tabs *RSVP* and *Totals*), then choose **Extensions > Apps Script**.
2. Replace the code there with `google-apps-script/Code.gs` and save. `BOOK` at the top is the code of the sheet that replies go to.
3. Choose **Deploy > New deployment > Web app**. Set **Execute as** to *Me* and **Who has access** to *Anyone*.
4. Copy the web app address (it ends in `/exec`) into `rsvpEndpoint` in `js/config.js`.

After changing the script, use **Deploy > Manage deployments > Edit > New version** so the address stays the same.

Until step 4 is done, replies are **not** collected and the thank-you message says so.
A guest who changes their reply on the same phone updates their own row.

## Where things are

| To change | Edit |
| --- | --- |
| Names, date, venue, wording | `index.html` (also `assets/wedding.ics` and the calendar links) |
| Gold scroll prompts | `data-next` on each page in `index.html` |
| Background music | `assets/music.mp3` (starts when the door is pressed, loops, no controls) |
| How quickly words appear | `--pace` at the top of `css/style.css` |
| Pace of the page changes | `soak` and `glideTo` in `js/main.js` |
| Largest party size | `maxPax` in `js/config.js` |
| Colours and type | the top of `css/style.css` |
| How the paintings move | `js/painting.js` and `assets/mask-*.png` |
| WhatsApp link preview | the `og:` tags in `index.html` and `assets/share.jpg` |

After editing anything in `css/` or `js/`, run `./version.sh` before committing. It stops phones from mixing the new page with an old saved style.
