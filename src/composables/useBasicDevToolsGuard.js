import { onMounted, onUnmounted } from "vue";

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "reset",
  "submit",
]);
const DEVTOOLS_SHORTCUT_KEYS = new Set(["i", "j", "c"]);

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest('[role="textbox"]')) return true;

  if (target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
  return (
    target.tagName === "INPUT" &&
    !NON_TEXT_INPUT_TYPES.has(target.type.toLowerCase())
  );
}

function isBlockedShortcut(event) {
  if (event.key === "F12") return true;
  if (isEditableTarget(event.target)) return false;

  const key = event.key.toLowerCase();
  const opensDevTools =
    DEVTOOLS_SHORTCUT_KEYS.has(key) &&
    ((event.ctrlKey && event.shiftKey) || (event.metaKey && event.altKey));
  const viewsSource = key === "u" && (event.ctrlKey || event.metaKey);

  return opensDevTools || viewsSource;
}

export function useBasicDevToolsGuard() {
  if (!import.meta.env.PROD) return;

  const onContextMenu = (event) => {
    if (!isEditableTarget(event.target)) event.preventDefault();
  };
  const onKeydown = (event) => {
    if (isBlockedShortcut(event)) event.preventDefault();
  };

  onMounted(() => {
    document.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeydown, true);
  });

  onUnmounted(() => {
    document.removeEventListener("contextmenu", onContextMenu);
    window.removeEventListener("keydown", onKeydown, true);
  });
}
