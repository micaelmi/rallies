export type PodiumShareFormat = "post" | "story";

export type PodiumShareEntry = {
  placement: 1 | 2 | 3;
  name: string;
  club?: string | null;
  username?: string | null;
};

export type PodiumShareData = {
  tournamentName: string;
  categoryName: string;
  dateLabel?: string | null;
  location?: string | null;
  hasThirdPlaceMatch: boolean;
  podiumTitle: string;
  placeLabels: {
    first: string;
    second: string;
    third: string;
  };
  entries: PodiumShareEntry[];
  shareUrl: string;
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length >= maxLines) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    let last = lines[maxLines - 1] ?? "";
    while (ctx.measureText(`${last}...`).width > maxWidth && last.length > 3) {
      last = last.slice(0, -1);
    }
    const joined = lines.join(" ");
    if (joined.length < text.trim().length && !last.endsWith("...")) {
      lines[maxLines - 1] = `${last}...`;
    }
  }

  return lines;
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  let output = text;
  if (ctx.measureText(output).width > maxWidth) {
    while (
      output.length > 3 &&
      ctx.measureText(`${output}...`).width > maxWidth
    ) {
      output = output.slice(0, -1);
    }
    output = `${output}...`;
  }
  ctx.fillText(output, x, y);
}

type CardTheme = {
  bgStart: string;
  bgEnd: string;
  border: string;
  pillBg: string;
  pillText: string;
  rankNumber: string;
};

const RANK_THEMES: Record<1 | 2 | 3, CardTheme> = {
  1: {
    bgStart: "rgba(245, 158, 11, 0.24)",
    bgEnd: "rgba(30, 41, 59, 0.92)",
    border: "rgba(251, 191, 36, 0.65)",
    pillBg: "rgba(245, 158, 11, 0.24)",
    pillText: "#fcd34d",
    rankNumber: "#fbbf24"
  },
  2: {
    bgStart: "rgba(148, 163, 184, 0.20)",
    bgEnd: "rgba(30, 41, 59, 0.92)",
    border: "rgba(203, 213, 225, 0.50)",
    pillBg: "rgba(148, 163, 184, 0.20)",
    pillText: "#e2e8f0",
    rankNumber: "#cbd5e1"
  },
  3: {
    bgStart: "rgba(249, 115, 22, 0.20)",
    bgEnd: "rgba(30, 41, 59, 0.92)",
    border: "rgba(251, 146, 60, 0.50)",
    pillBg: "rgba(249, 115, 22, 0.20)",
    pillText: "#fdba74",
    rankNumber: "#fb923c"
  }
};

function drawPodiumSlotCard(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    width: number;
    height: number;
    rank: 1 | 2 | 3;
    placeLabel: string;
    entry: PodiumShareEntry;
    compact?: boolean;
  }
) {
  const { x, y, width, height, rank, placeLabel, entry, compact = false } = opts;
  const theme = RANK_THEMES[rank];

  const cardGrad = ctx.createLinearGradient(x, y, x + width, y + height);
  cardGrad.addColorStop(0, theme.bgStart);
  cardGrad.addColorStop(1, theme.bgEnd);

  ctx.save();
  drawRoundedRect(ctx, x, y, width, height, 28);
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  const padX = compact ? 28 : 38;
  const padTop = compact ? 28 : 34;

  // Place pill badge
  ctx.font = `700 ${compact ? 22 : 24}px Inter, system-ui, -apple-system, sans-serif`;
  const pillLabel = placeLabel.toUpperCase();
  const pillWidth = Math.min(width - padX * 2, ctx.measureText(pillLabel).width + 38);
  drawRoundedRect(ctx, x + padX, y + padTop, pillWidth, 42, 21);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.fillStyle = theme.pillText;
  ctx.textBaseline = "middle";
  ctx.fillText(pillLabel, x + padX + 19, y + padTop + 21);

  // Rank numeral watermark on top right
  ctx.font = `800 ${compact ? 42 : 52}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = theme.rankNumber;
  ctx.textAlign = "right";
  ctx.fillText(`#${rank}`, x + width - padX, y + padTop + 24);
  ctx.textAlign = "left";

  // Athlete / Pair Name
  const nameSize = rank === 1 ? 46 : compact ? 32 : 38;
  ctx.font = `800 ${nameSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = "#f8fafc";
  ctx.textBaseline = "alphabetic";
  const textMaxW = width - padX * 2;
  const nameY = y + (compact ? 132 : rank === 1 ? 148 : 136);
  drawTruncatedText(ctx, entry.name, x + padX, nameY, textMaxW);

  // Subtitle: club & @username
  const subParts = [
    entry.club?.trim() || null,
    entry.username ? `@${entry.username.replace(/^@+/, "")}` : null
  ].filter(Boolean);
  if (subParts.length > 0) {
    ctx.font = `500 ${compact ? 23 : 26}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = "#94a3b8";
    drawTruncatedText(
      ctx,
      subParts.join(" · "),
      x + padX,
      nameY + (compact ? 40 : 44),
      textMaxW
    );
  }

  ctx.restore();
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function renderPodiumCardCanvas(
  data: PodiumShareData,
  format: PodiumShareFormat,
  logoImage?: HTMLImageElement | null
): HTMLCanvasElement {
  const width = 1080;
  const height = format === "story" ? 1920 : 1350;
  const isStory = format === "story";

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }

  // Deep slate gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#050914");
  bgGrad.addColorStop(0.55, "#0b1326");
  bgGrad.addColorStop(1, "#090f1d");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow circles
  const goldGlow = ctx.createRadialGradient(
    width * 0.8,
    height * 0.16,
    20,
    width * 0.8,
    height * 0.16,
    520
  );
  goldGlow.addColorStop(0, "rgba(245, 158, 11, 0.20)");
  goldGlow.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, width, height);

  const skyGlow = ctx.createRadialGradient(
    width * 0.15,
    height * 0.85,
    20,
    width * 0.15,
    height * 0.85,
    560
  );
  skyGlow.addColorStop(0, "rgba(56, 189, 248, 0.16)");
  skyGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = skyGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative table-tennis net line
  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 36);
  ctx.stroke();

  const marginX = 84;
  const contentWidth = width - marginX * 2;
  let cursorY = isStory ? 132 : 104;

  // Brand top pill
  ctx.font = "700 22px Inter, system-ui, -apple-system, sans-serif";
  const brandPillText = "RALLIES · OFFICIAL PODIUM";
  const brandPillWidth = ctx.measureText(brandPillText).width + 44;
  drawRoundedRect(ctx, marginX, cursorY, brandPillWidth, 46, 23);
  ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#7dd3fc";
  ctx.textBaseline = "middle";
  ctx.fillText(brandPillText, marginX + 22, cursorY + 23);
  cursorY += isStory ? 124 : 114;

  // Tournament Name
  ctx.font = `800 ${isStory ? 60 : 54}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  const titleLines = wrapTextLines(ctx, data.tournamentName, contentWidth, 2);
  const lineHeight = isStory ? 72 : 64;
  for (const line of titleLines) {
    ctx.fillText(line, marginX, cursorY);
    cursorY += lineHeight;
  }

  // Category & metadata row
  cursorY += 8;
  ctx.font = "700 32px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#fbbf24";
  drawTruncatedText(ctx, data.categoryName, marginX, cursorY, contentWidth);
  cursorY += 42;

  const metaParts = [data.dateLabel, data.location].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.font = "500 25px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#94a3b8";
    drawTruncatedText(ctx, metaParts.join(" · "), marginX, cursorY, contentWidth);
    cursorY += 44;
  }

  cursorY += isStory ? 44 : 24;

  // Podium Stack
  const firstEntry = data.entries.find((e) => e.placement === 1);
  const secondEntry = data.entries.find((e) => e.placement === 2);
  const thirdEntries = data.entries.filter((e) => e.placement === 3);

  const cardGap = isStory ? 34 : 26;
  const firstHeight = isStory ? 270 : 225;
  const secondHeight = isStory ? 245 : 205;
  const thirdHeight = isStory ? 245 : 205;

  if (firstEntry) {
    drawPodiumSlotCard(ctx, {
      x: marginX,
      y: cursorY,
      width: contentWidth,
      height: firstHeight,
      rank: 1,
      placeLabel: data.placeLabels.first,
      entry: firstEntry
    });
    cursorY += firstHeight + cardGap;
  }

  if (secondEntry) {
    drawPodiumSlotCard(ctx, {
      x: marginX,
      y: cursorY,
      width: contentWidth,
      height: secondHeight,
      rank: 2,
      placeLabel: data.placeLabels.second,
      entry: secondEntry
    });
    cursorY += secondHeight + cardGap;
  }

  if (thirdEntries.length === 1) {
    drawPodiumSlotCard(ctx, {
      x: marginX,
      y: cursorY,
      width: contentWidth,
      height: thirdHeight,
      rank: 3,
      placeLabel: data.placeLabels.third,
      entry: thirdEntries[0]!
    });
  } else if (thirdEntries.length >= 2) {
    const halfGap = 24;
    const halfWidth = (contentWidth - halfGap) / 2;
    drawPodiumSlotCard(ctx, {
      x: marginX,
      y: cursorY,
      width: halfWidth,
      height: thirdHeight,
      rank: 3,
      placeLabel: data.placeLabels.third,
      entry: thirdEntries[0]!,
      compact: true
    });
    drawPodiumSlotCard(ctx, {
      x: marginX + halfWidth + halfGap,
      y: cursorY,
      width: halfWidth,
      height: thirdHeight,
      rank: 3,
      placeLabel: data.placeLabels.third,
      entry: thirdEntries[1]!,
      compact: true
    });
  }

  // Footer
  const footerY = height - 92;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginX, footerY - 38);
  ctx.lineTo(width - marginX, footerY - 38);
  ctx.stroke();

  if (logoImage && logoImage.naturalWidth > 0 && logoImage.naturalHeight > 0) {
    const targetH = 42;
    const ratio = logoImage.naturalWidth / logoImage.naturalHeight;
    const targetW = targetH * ratio;
    ctx.drawImage(logoImage, marginX, footerY - targetH + 10, targetW, targetH);
  } else {
    ctx.font = "700 26px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#f8fafc";
    ctx.fillText("rallies", marginX, footerY);
  }

  ctx.font = "500 22px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.textAlign = "right";
  ctx.fillText("playrallies.com", width - marginX, footerY);
  ctx.textAlign = "left";

  return canvas;
}

export async function renderPodiumCardAsset(
  data: PodiumShareData,
  format: PodiumShareFormat
): Promise<{ blob: Blob | null; dataUrl: string }> {
  const logoImage = await loadCanvasImage("/logo.svg");
  const canvas = renderPodiumCardCanvas(data, format, logoImage);
  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), "image/png");
  });
  return { blob, dataUrl };
}
