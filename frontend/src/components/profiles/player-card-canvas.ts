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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export async function renderPlayerCardAsset(
  data: PlayerCardCanvasData,
  format: PlayerCardShareFormat
): Promise<{ blob: Blob; dataUrl: string }> {
  const width = 1080;
  const height = format === "story" ? 1920 : 1350;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable.");
  }

  // Deep court backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#050B16");
  bg.addColorStop(0.55, "#0B1930");
  bg.addColorStop(1, "#070D19");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Outer ambient gold + cobalt glow
  const glow = ctx.createRadialGradient(
    width / 2,
    height * 0.34,
    40,
    width / 2,
    height * 0.34,
    560
  );
  glow.addColorStop(0, "rgba(255, 191, 36, 0.18)");
  glow.addColorStop(0.6, "rgba(37, 99, 235, 0.12)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const cardMarginX = 96;
  const cardMarginY = format === "story" ? 170 : 88;
  const cardW = width - cardMarginX * 2;
  const cardH = height - cardMarginY * 2;

  // Outer metallic golden rim
  const goldGrad = ctx.createLinearGradient(
    cardMarginX,
    cardMarginY,
    cardMarginX + cardW,
    cardMarginY + cardH
  );
  goldGrad.addColorStop(0, "#FDE68A");
  goldGrad.addColorStop(0.35, "#F59E0B");
  goldGrad.addColorStop(0.7, "#B45309");
  goldGrad.addColorStop(1, "#FDE68A");

  drawRoundedRect(ctx, cardMarginX, cardMarginY, cardW, cardH, 42);
  ctx.fillStyle = goldGrad;
  ctx.fill();

  // Inner deep navy collectible card body
  const inset = 10;
  drawRoundedRect(
    ctx,
    cardMarginX + inset,
    cardMarginY + inset,
    cardW - inset * 2,
    cardH - inset * 2,
    34
  );
  const cardBodyGrad = ctx.createLinearGradient(0, cardMarginY, 0, cardMarginY + cardH);
  cardBodyGrad.addColorStop(0, "#102342");
  cardBodyGrad.addColorStop(1, "#081224");
  ctx.fillStyle = cardBodyGrad;
  ctx.fill();

  // Inner thin gold frame
  drawRoundedRect(
    ctx,
    cardMarginX + 26,
    cardMarginY + 26,
    cardW - 52,
    cardH - 52,
    24
  );
  ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Header brand badge (top left)
  const headerY = cardMarginY + 78;
  drawRoundedRect(ctx, cardMarginX + 56, headerY - 28, 224, 62, 14);
  ctx.fillStyle = "#0B162C";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 22px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("RALLIES", cardMarginX + 76, headerY);
  ctx.fillStyle = "#93C5FD";
  ctx.font = "700 13px sans-serif";
  ctx.fillText("PLAYER CARD", cardMarginX + 76, headerY + 20);

  // Gold Category badge (top right)
  if (data.category) {
    drawRoundedRect(ctx, cardMarginX + cardW - 260, headerY - 26, 204, 58, 16);
    ctx.fillStyle = goldGrad;
    ctx.fill();
    ctx.fillStyle = "#0F172A";
    ctx.font = "800 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      data.category.toUpperCase().slice(0, 14),
      cardMarginX + cardW - 158,
      headerY + 10
    );
  }

  // Central avatar with double golden halo ring (larger portrait focus)
  const avatarCenterY =
    format === "story" ? cardMarginY + 440 : cardMarginY + 340;
  const avatarRadius = format === "story" ? 210 : 182;

  ctx.beginPath();
  ctx.arc(width / 2, avatarCenterY, avatarRadius + 16, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width / 2, avatarCenterY, avatarRadius + 6, 0, Math.PI * 2);
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 8;
  ctx.stroke();

  const avatarImg = data.avatarUrl ? await loadCorsImage(data.avatarUrl) : null;
  ctx.save();
  ctx.beginPath();
  ctx.arc(width / 2, avatarCenterY, avatarRadius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (avatarImg) {
    const scale = Math.max(
      (avatarRadius * 2) / avatarImg.width,
      (avatarRadius * 2) / avatarImg.height
    );
    const drawW = avatarImg.width * scale;
    const drawH = avatarImg.height * scale;
    ctx.drawImage(
      avatarImg,
      width / 2 - drawW / 2,
      avatarCenterY - drawH / 2,
      drawW,
      drawH
    );
  } else {
    ctx.fillStyle = "#0F294A";
    ctx.fillRect(
      width / 2 - avatarRadius,
      avatarCenterY - avatarRadius,
      avatarRadius * 2,
      avatarRadius * 2
    );
    const initials = data.displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "R";
    ctx.fillStyle = "#FDE68A";
    ctx.font = "800 96px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials, width / 2, avatarCenterY);
  }
  ctx.restore();
  ctx.textBaseline = "alphabetic";

  // Display Name, @username & location
  const nameY = avatarCenterY + avatarRadius + 64;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 54px sans-serif";
  ctx.textAlign = "center";
  const nameLines = wrapTextLines(ctx, data.displayName, cardW - 140, 2);
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, nameY + idx * 56);
  });

  const handleY = nameY + (nameLines.length - 1) * 56 + 42;
  ctx.fillStyle = "#38BDF8";
  ctx.font = "700 28px sans-serif";
  ctx.fillText(
    data.location ? `@${data.username}  •  ${data.location}` : `@${data.username}`,
    width / 2,
    handleY
  );

  // Club Pill (Logo + Name)
  const hasClub = Boolean(data.clubName?.trim());
  if (hasClub && data.clubName) {
    const clubLabel = data.clubName.trim();
    ctx.font = "700 21px sans-serif";
    const textW = Math.min(cardW - 220, ctx.measureText(clubLabel).width);
    const badgeW = Math.min(cardW - 120, textW + 84);
    const badgeH = 48;
    const badgeX = width / 2 - badgeW / 2;
    const badgeY = handleY + 24;

    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 24);
    ctx.fillStyle = "#122647";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const emblemSize = 34;
    const emblemRadius = emblemSize / 2;
    const emblemCenterX = badgeX + 10 + emblemRadius;
    const emblemCenterY = badgeY + badgeH / 2;
    const clubLogoImg = data.clubLogoUrl
      ? await loadCorsImage(data.clubLogoUrl)
      : null;

    ctx.save();
    ctx.beginPath();
    ctx.arc(emblemCenterX, emblemCenterY, emblemRadius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (clubLogoImg) {
      const cScale = Math.max(
        emblemSize / clubLogoImg.width,
        emblemSize / clubLogoImg.height
      );
      const cw = clubLogoImg.width * cScale;
      const ch = clubLogoImg.height * cScale;
      ctx.drawImage(
        clubLogoImg,
        emblemCenterX - cw / 2,
        emblemCenterY - ch / 2,
        cw,
        ch
      );
    } else {
      ctx.fillStyle = "#071122";
      ctx.fillRect(
        emblemCenterX - emblemRadius,
        emblemCenterY - emblemRadius,
        emblemSize,
        emblemSize
      );
      const cInitials =
        clubLabel
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? "")
          .join("") || "CL";
      ctx.fillStyle = "#FDE68A";
      ctx.font = "800 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(cInitials, emblemCenterX, emblemCenterY);
    }
    ctx.restore();
    ctx.textBaseline = "alphabetic";

    ctx.beginPath();
    ctx.arc(emblemCenterX, emblemCenterY, emblemRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(253, 230, 138, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#F1F5F9";
    ctx.font = "700 21px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      clubLabel.slice(0, 32),
      emblemCenterX + emblemRadius + 12,
      badgeY + 31
    );
  }

  // Spec pills row
  const pillsY = hasClub ? handleY + 90 : handleY + 46;
  const specs = [data.gripLabel, data.handLabel, data.playStyleLabel].filter(Boolean);
  const pillW = Math.floor((cardW - 140) / Math.max(specs.length, 1));
  specs.forEach((spec, idx) => {
    const px = cardMarginX + 58 + idx * (pillW + 12);
    drawRoundedRect(ctx, px, pillsY, pillW, 54, 14);
    ctx.fillStyle = "#162A4C";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "600 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(spec.slice(0, 20), px + pillW / 2, pillsY + 33);
  });

  // Gold Rating Highlight Bar
  const ratingY = pillsY + 76;
  drawRoundedRect(ctx, cardMarginX + 56, ratingY, cardW - 112, 84, 18);
  ctx.fillStyle = "#091324";
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = "#FDE68A";
  ctx.font = "800 30px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(data.ratingSummary, width / 2, ratingY + 52);

  // Footer
  ctx.fillStyle = "#94A3B8";
  ctx.font = "600 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(data.profileUrl.replace(/^https?:\/\//, ""), width / 2, cardMarginY + cardH - 52);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Failed to export player card PNG"));
      },
      "image/png",
      0.95
    );
  });

  return {
    blob,
    dataUrl: canvas.toDataURL("image/png")
  };
}
