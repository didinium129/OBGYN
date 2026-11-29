# The Rotation Room

A responsive, buildless OB/GYN clerkship dashboard for planning shifts, tracking study tasks, and keeping a learning log and study notes.

## Run locally

Serve the website from the repository root.

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. The app uses standard HTML, CSS, and JavaScript and needs no package installation.

## Customize

Select the date in the header to change the rotation window. It defaults to December 2026 through January 31, 2027, with an optional exact start date. The schedule starts empty. Use the schedule, learning log, and study notes pages to add and edit entries. Changes are saved in the current browser via local storage. Clearing browser data clears those edits.

Text Pass generates editable drafts from the fields you fill in. The forms work in the browser, keep drafts in memory for the current page session, and copy text on request. The Rotation Guides reader uses a reference file hosted on the private rotation site.

Use the learning log for general observations and takeaways. Keep patient identifiers and clinical records in approved systems.
