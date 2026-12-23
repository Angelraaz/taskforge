// TaskForge Chrome Extension Service Worker (Manifest V3)

const SIDE_PANEL_MENU_ID = 'taskforge-open-sidepanel';

chrome.runtime.onInstalled.addListener(() => {
  try {
    chrome.contextMenus.create({
      id: SIDE_PANEL_MENU_ID,
      title: 'Abrir TaskForge en el panel lateral',
      contexts: ['action'],
    });
  } catch {
    // Menu may already exist on reload
  }
});

// Clicking the toolbar icon opens TaskForge in a full tab (or focuses the existing one)
chrome.action.onClicked.addListener(async () => {
  const appUrl = chrome.runtime.getURL('index.html');
  try {
    const existingTabs = await chrome.tabs.query({ url: `${appUrl}*` });
    if (existingTabs.length > 0 && existingTabs[0].id !== undefined) {
      await chrome.tabs.update(existingTabs[0].id, { active: true });
      if (existingTabs[0].windowId !== undefined) {
        await chrome.windows.update(existingTabs[0].windowId, { focused: true });
      }
      return;
    }
  } catch {
    // Fallback to opening a new tab
  }
  await chrome.tabs.create({ url: appUrl });
});

// Optional right-click action on toolbar icon to open TaskForge in Chrome's Side Panel
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === SIDE_PANEL_MENU_ID && chrome.sidePanel?.open) {
    try {
      const windowId = tab?.windowId;
      if (windowId !== undefined) {
        await chrome.sidePanel.open({ windowId });
      }
    } catch (err) {
      console.warn('No se pudo abrir el panel lateral:', err);
    }
  }
});
