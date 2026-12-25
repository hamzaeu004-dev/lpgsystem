// The receipt goes to WhatsApp as a picture. A WhatsApp link can only carry text, so:
// - phone: the share window opens with the picture, the user picks WhatsApp and the customer
// - computer: the picture is copied and the customer's chat opens, the user presses Ctrl + V there

const SCALE = 3; // sharp when the customer zooms in

// Draw the words of one text node exactly where the browser shows them
const drawText = (ctx, node, box) => {
  const css = getComputedStyle(node.parentElement);
  ctx.fillStyle = css.color; // white on the black bar
  ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = css.letterSpacing === 'normal' ? '0px' : css.letterSpacing;
  const range = document.createRange();

  for (const match of node.data.matchAll(/\S+/g)) {
    range.setStart(node, match.index);
    range.setEnd(node, match.index + match[0].length);
    const rect = range.getBoundingClientRect();
    const word = css.textTransform === 'uppercase' ? match[0].toUpperCase() : match[0];
    ctx.fillText(word, rect.left - box.left, rect.top - box.top + ctx.measureText(word).fontBoundingBoxAscent);
  }
};

// Black bars (backgrounds), lines and boxes (borders) of the slip
const drawBox = (ctx, element, box) => {
  const css = getComputedStyle(element);
  const r = element.getBoundingClientRect();
  const x = r.left - box.left;
  const y = r.top - box.top;

  if (css.backgroundColor !== 'rgba(0, 0, 0, 0)' && css.backgroundColor !== 'transparent') {
    ctx.fillStyle = css.backgroundColor;
    ctx.fillRect(x, y, r.width, r.height);
  }

  // [side, from x, from y, to x, to y], each line drawn in the middle of its border
  [
    ['Top', 0, 0.5, 1, 0.5], ['Bottom', 0, -0.5, 1, -0.5],
    ['Left', 0.5, 0, 0.5, 1], ['Right', -0.5, 0, -0.5, 1],
  ].forEach(([side, x1, y1, x2, y2]) => {
    const width = parseFloat(css[`border${side}Width`]);
    const style = css[`border${side}Style`];
    if (!width || style === 'none') return;
    // 0 / 1 = the edge of the element, +-0.5 = half a line inside it
    const px = (v) => x + (v === 0.5 ? width / 2 : v === -0.5 ? r.width - width / 2 : v * r.width);
    const py = (v) => y + (v === 0.5 ? width / 2 : v === -0.5 ? r.height - width / 2 : v * r.height);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = width;
    ctx.setLineDash(style === 'dashed' ? [3, 2] : []);
    ctx.beginPath();
    ctx.moveTo(px(x1), py(y1));
    ctx.lineTo(px(x2), py(y2));
    ctx.stroke();
  });
};

/** Picture (PNG file) of the slip on the screen. The slip is only black and white: text, lines, boxes and bars. */
export const slipToPicture = async (element, name) => {
  const box = element.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(box.width * SCALE);
  canvas.height = Math.ceil(box.height * SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, box.width, box.height);

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.nodeType === Node.TEXT_NODE) drawText(ctx, node, box);
    else drawBox(ctx, node, box);
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No picture');
  return new File([blob], `${name}.png`, { type: 'image/png' });
};

/** Phones and tablets that can share a file straight to WhatsApp */
export const canSharePicture = (file) =>
  window.matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }));

/** true when copied, false when this browser does not allow it */
export const copyPicture = async (file) => {
  try {
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': file })]);
    return true;
  } catch {
    return false;
  }
};

export const downloadPicture = (file) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
