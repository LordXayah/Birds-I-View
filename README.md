# Birds I View

A website for Birds I View Resort in Taytay, Rizal. Guests can check day and night availability, find contact information and FAQs, and share feedback. Availability is an inquiry guide, not an online reservation.

## Run locally

Requires Node.js 18 or newer; no dependencies are required.

```sh
STAFF_PASSWORD='choose-a-strong-password' npm start
```

Open `http://localhost:3000`. There is no default staff password: replace `choose-a-strong-password` above with a strong password of your choice when starting the server. Staff can open **Staff access** in the availability section, enter that password, and mark the selected day or night as booked or available. Without `STAFF_PASSWORD`, staff updates are disabled. Keep the password private and use HTTPS in production.

Bookings and guest feedback are stored in `data/resort.json`. Set `DATA_DIR` to a persistent, writable directory for deployment (particularly on hosts with ephemeral filesystems), and back it up regularly. Set `PORT` to change the listening port. Run a single server instance against the data directory.

The photographs currently shown are illustrative stock images, not verified photographs of the resort. Replace the image URLs in `public/style.css` with approved resort photographs when available. The [supplied Google Drive folder](https://drive.google.com/drive/folders/1zJYJ2pYf2b2yKdidplNuWF3Wh2nrRdLO?usp=sharing) could not be accessed during development. Contact details should be confirmed by the resort before publication.