import { toCanvas } from "html-to-image";

export type PlayerCardShareFormat = "card" | "story";

export type PlayerCardCanvasData = {
  displayName: string;
  username: string;
  location: string;
  category: string | null;
  gripLabel: string;
  handLabel: string;
  playStyleLabel: string;
  ratingSummary: string;
  clubName?: string | null;
  clubLogoUrl?: string | null;
  achievements?: string[];
  avatarUrl: string | null;
  profileUrl: string;
};

const activeCaptures = new WeakMap<HTMLElement, { count: number; transform: string; priority: string }>();

function removeCardTilt(card: HTMLElement): () => void {
  let capture = activeCaptures.get(card);
  if (!capture) {
    capture = {
      count: 0,
      transform: card.style.getPropertyValue("transform"),
      priority: card.style.getPropertyPriority("transform")
    };
    activeCaptures.set(card, capture);
    card.style.setProperty("transform", "none", "important");
  }
  capture.count++;
  return () => {
    if (--capture.count > 0) return;
    if (capture.transform) card.style.setProperty("transform", capture.transform, capture.priority);
    else card.style.removeProperty("transform");
    activeCaptures.delete(card);
  };
}

export async function renderPlayerCardAsset(
  element: HTMLElement,
  format: PlayerCardShareFormat
): Promise<{ blob: Blob; dataUrl: string }> {
  await document.fonts.ready;
  const images = Array.from(element.querySelectorAll("img"));
  await Promise.all(images.map(async (image) => {
    await image.decode();
    // Do not silently export an image with a missing avatar or club crest.
    const response = await fetch(image.currentSrc || image.src, { mode: "cors" });
    if (!response.ok) throw new Error("A card image could not be loaded for export.");
  }));

  // Export the same DOM, without the transient pointer tilt.
  const card = element.querySelector<HTMLElement>('[data-testid="public-player-collectible-card"]');
  const restoreTilt = card ? removeCardTilt(card) : () => {};
  let rendered: HTMLCanvasElement;
  try {
    rendered = await toCanvas(element, {
      pixelRatio: 2,
      cacheBust: false,
      includeQueryParams: true,
      style: { perspective: "none" }
    });
  } finally {
    restoreTilt();
  }

  let canvas = rendered;
  if (format === "story") {
    canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D context unavailable.");
    context.fillStyle = "#070D19";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(960 / rendered.width, 1760 / rendered.height);
    const width = rendered.width * scale;
    const height = rendered.height * scale;
    context.drawImage(rendered, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Failed to export player card PNG")), "image/png");
  });
  return { blob, dataUrl: canvas.toDataURL("image/png") };
}
