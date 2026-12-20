// Inject on click only (activeTab), so the extension needs no host permissions.
chrome.action.onClicked.addListener((tab) => {
  chrome.scripting.executeScript(
    { target: { tabId: tab.id }, files: ['logic.js', 'anims.js', 'overlay.js'] },
    () => void chrome.runtime.lastError // chrome:// and store pages refuse injection; nothing to do
  );
});
