# Momentuhm quick capture (Chrome extension)

Send selected text, a link or the current page to Momentuhm. The app opens
with the Extract action items modal already filled in.

## Use

- Select text on any page, then press **Alt+Shift+M** or click the toolbar icon.
- Right-click a selection, link or page and choose **Send … to Momentuhm**.
- With nothing selected, the toolbar icon and shortcut send the page title and address.

The link back to where the text came from is saved with the task and shown as
an "Open in …" link. On Slack (web) it is the link to the exact message. On
other sites it is the page address.

If a Momentuhm tab is already open it is reused, otherwise a new tab opens.
The shortcut can be changed at `chrome://extensions/shortcuts`.

## Install while developing

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select this `extension` folder.

To test against a local build, change `APP_URL` in `background.js` and add the
same origin to `host_permissions` in `manifest.json`, then reload the extension.

## How it works

The text is placed in the URL hash (`/app#momentuhm-extract=…&momentuhm-source=…`). Browsers never
send the hash to a server, so the captured text is not logged. The app reads it
once, removes it from the address bar and opens the Extract modal. The user's
normal Momentuhm sign-in is used, so the extension stores no credentials.

Permissions: `contextMenus` (right-click items), `activeTab` and `scripting`
(read the selection when you press the shortcut), and access to the Momentuhm
domain (to reuse an open tab).

## Publish

Zip the contents of this folder and upload it in the Chrome Web Store
developer dashboard. Edge accepts the same package.
