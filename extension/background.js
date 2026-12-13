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

async function sendToApp(text, source) {
  let url = APP_URL + HASH_KEY + encodeURIComponent(text);

  // The link back to where the text came from (for Slack, the message
  // itself). The app saves it with the task so it can be reopened.
  if (source && /^https?:\/\//i.test(source)) {
    url += "&momentuhm-source=" + encodeURIComponent(source.slice(0, 2000));
  }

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

// Runs inside the page. Returns the selected text and, on Slack, the
// permalink of the message the selection is in. Slack marks every message
// with its timestamp and renders a timestamp link that is the permalink.
function pageSelectionProbe() {
  const selection = window.getSelection();
  const text = String(selection || "").trim();
  if (!text) return { text: "", link: "" };

  let link = "";

  if (/(^|\.)slack\.com$/.test(location.hostname) && selection.anchorNode) {
    const anchor =
      selection.anchorNode.nodeType === 1
        ? selection.anchorNode
        : selection.anchorNode.parentElement;

    const message =
      anchor &&
      anchor.closest(
        '[data-msg-ts], [data-item-key], .c-message_kit__background, [role="listitem"]'
      );

    const stamp = message && message.querySelector("a.c-timestamp[href]");

    if (stamp) link = stamp.href;
  }

  return { text, link };
}

async function readSelection(tab) {
  if (!tab || tab.id === undefined) return { text: "", link: "" };

  try {
    // Look in every frame: selections inside iframes (common in Jira,
    // Slack and embedded docs) are invisible to the top frame.
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: pageSelectionProbe,
    });

    const found = (results || [])
      .map((entry) => entry && entry.result)
      .filter((value) => value && value.text);

    // Prefer the longest selection if several frames report one.
    return (
      found.sort((a, b) => b.text.length - a.text.length)[0] || {
        text: "",
        link: "",
      }
    );
  } catch (_) {
    // Restricted pages (chrome://, other extensions' pages, the Web Store)
    // cannot be read by an extension.
    return { text: "", link: "" };
  }
}

// Toolbar button and keyboard shortcut: send the selection, or fall back
// to the page title and address when nothing is selected.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    const selection = await readSelection(tab);

    let text = "";
    let source = tab && tab.url;

    if (selection.text) {
      text = clip(selection.text);
      source = selection.link || source;
    } else if (tab && tab.url && tab.title) {
      text = clip(tab.title);
    } else {
      // Nothing could be read, so do not send an empty "Page" capture.
      // Right-click the selection and use the menu, or copy and paste.
      await chrome.action.setTitle({
        tabId: tab && tab.id,
        title:
          "Momentuhm can't read this page. Right-click the selected text and choose Send selection to Momentuhm.",
      });
      flash(tab && tab.id, false);
      return;
    }

    await sendToApp(text, source);
    flash(tab && tab.id, true);
  } catch (_) {
    flash(tab && tab.id, false);
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    let text = "";
    let source = (tab && tab.url) || "";

    if (info.menuItemId === "send-selection") {
      text = clip(info.selectionText || "");

      // Best effort: on Slack, link to the exact message.
      const probe = await readSelection(tab);
      source = probe.link || source;
    } else if (info.menuItemId === "send-link") {
      text = info.linkUrl || "";
      source = (tab && tab.url) || info.linkUrl || "";
    } else if (info.menuItemId === "send-page") {
      text = (tab && tab.title) || "Page";
    }

    if (!text.trim()) return;

    await sendToApp(text, source);
    flash(tab && tab.id, true);
  } catch (_) {
    flash(tab && tab.id, false);
  }
});
