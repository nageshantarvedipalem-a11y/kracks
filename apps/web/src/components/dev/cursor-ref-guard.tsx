"use client";

const CURSOR_REF = "data-cursor-ref";

function installCursorRefGuard() {
  if (typeof window === "undefined") return;
  const marker = window as Window & { __kracsCursorGuard?: string };
  if (marker.__kracsCursorGuard === "on") return;
  marker.__kracsCursorGuard = "on";

  const attributes = Object.getOwnPropertyDescriptor(Element.prototype, "attributes");
  if (attributes?.get) {
    const readAttributes = attributes.get;
    Object.defineProperty(Element.prototype, "attributes", {
      configurable: true,
      enumerable: attributes.enumerable,
      get() {
        const map = readAttributes.call(this) as NamedNodeMap;
        for (let index = map.length - 1; index >= 0; index -= 1) {
          if (map[index]?.name === CURSOR_REF) this.removeAttribute(CURSOR_REF);
        }
        return map;
      },
    });
  }

  const observer = new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.type === "attributes" && record.target instanceof Element) {
        record.target.removeAttribute(CURSOR_REF);
      }
      record.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return;
        node.removeAttribute(CURSOR_REF);
        node.querySelectorAll(`[${CURSOR_REF}]`).forEach((element) => element.removeAttribute(CURSOR_REF));
      });
    });
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [CURSOR_REF],
    childList: true,
    subtree: true,
  });
}

installCursorRefGuard();

export function CursorRefGuard() {
  return null;
}
