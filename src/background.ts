// Zorgt dat het side panel opent als je op het extensie-icoon klikt.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error("setPanelBehavior faalde", err));

// Sneltoets (standaard Ctrl/Cmd+Shift+Y) opent het side panel direct, zodat je
// tijdens het testen snel een notitie kunt vastleggen zonder naar de muis te grijpen.
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "open_panel") return;
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.windowId == null) return;
  try {
    await chrome.sidePanel.open({ windowId: tab.windowId });
  } catch (err) {
    console.error("side panel openen faalde", err);
  }
});
