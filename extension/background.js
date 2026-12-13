// Momentuhm quick capture.
//
// Sends text to the Momentuhm app by opening /app#momentuhm-extract=<text>.
// The text is kept in the URL hash, so it is never sent to a server or
// written to server logs. The app reads it once, clears it from the URL and
// opens the Extract action items modal. Sign-in is the user's normal one.

// Change this to http://localhost:3000/app when testing a local build, and
// add the matching origin to "host_permissions" in manifest.json.
const APP_URL = "https://www.momentuhm.com/app";

// Keeps the URL comfortably below browser limits.
const MAX_CHARS = 6000;

const HASH_KEY = "#momentuhm-extract=";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "send-selection",
      title: "Send selection to Momentuhm",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: "send-link",
      title: "Send link to Momentuhm",
      contexts: ["link"],
    });
    chrome.contextMenus.create({
      id: "send-page",
      title: "Send this page to Momentuhm",
      contexts: ["page"],
    });
  });
});

function clip(text) {
  const clean = String(text || "").trim();
  return clean.length > MAX_CHARS
    ? clean.slice(0, MAX_CHARS) + "\n…(truncated)"
    : clean;
}

function withSource(text, tab) {
  const source = tab && tab.url ? `\n\nSource: ${tab.url}` : "";
  return clip(text) + source;
}

async function flash(tabId, ok) {
  try {
    await chrome.action.setBadgeBackgroundColor({
      color: ok ? "#0B6EFF" : "#B42318",
    });
    await chrome.action.setBadgeText({ text: ok ? "✓" : "!", tabId });
    setTimeout(() => chrome.action.setBadgeText({ text: "", tabId }), 1500);
  } catch (_) {
    /* the tab may have closed */
  }
}

async function sendToApp(text) {
  const url = APP_URL + HASH_KEY + encodeURIComponent(text);
  const origin = new URL(APP_URL).origin;

  // Reuse an open Momentuhm tab if there is one. Only the hash changes, so
  // the app receives it through its hashchange listener without reloading.
  const existing = await chrome.tabs.query({ url: origin + "/app*" });

  if (existing.length > 0 && existing[0].id !== undefined) {
    await chrome.tabs.update(existing[0].id, { url, active: true });
    if (existing[0].windowId !== undefined) {
      await chrome.windows.update(existing[0].windowId, { focused: true });
    }
    return;
  }

  await chrome.tabs.create({ url });
}

async function readSelection(tab) {
  if (!tab || tab.id === undefined) return "";

  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: false },
      func: () => String(window.getSelection() || ""),
    });
    return (result && result.result) || "";
  } catch (_) {
    // Restricted pages (chrome://, the Web Store) cannot be read.
    return "";
  }
}

// Toolbar button and keyboard shortcut: send the selection, or fall back
// to the page title and address when nothing is selected.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    const selection = (await readSelection(tab)).trim();

    const text = selection
      ? withSource(selection, tab)
      : clip(`${(tab && tab.title) || "Page"}`) +
        (tab && tab.url ? `\n\nSource: ${tab.url}` : "");

    await sendToApp(text);
    flash(tab && tab.id, true);
  } catch (_) {
    flash(tab && tab.id, false);
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    let text = "";

    if (info.menuItemId === "send-selection") {
      text = withSource(info.selectionText || "", tab);
    } else if (info.menuItemId === "send-link") {
      text = `${info.linkUrl}\n\nFound on: ${(tab && tab.url) || ""}`;
    } else if (info.menuItemId === "send-page") {
      text = `${(tab && tab.title) || "Page"}\n\nSource: ${(tab && tab.url) || ""}`;
    }

    if (!text.trim()) return;

    await sendToApp(text);
    flash(tab && tab.id, true);
  } catch (_) {
    flash(tab && tab.id, false);
  }
});
