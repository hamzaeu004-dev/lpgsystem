// The receipt goes to WhatsApp as a picture. A WhatsApp link can only carry text, so:
// - phone: the share window opens with the picture, the user picks WhatsApp and the customer
// - computer: the picture is copied and the customer's chat opens, the user presses Ctrl + V there

const SCALE = 3; // sharp when the customer zooms in

// Draw the words of one text node exactly where the browser shows them
const drawText = (ctx, node, box) => {
  const css = getComputedStyle(node.parentElement);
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

// The lines between the parts of the slip are top borders
const drawLine = (ctx, element, box) => {
  const css = getComputedStyle(element);
  const width = parseFloat(css.borderTopWidth);
  if (!width || css.borderTopStyle === 'none') return;
  const rect = element.getBoundingClientRect();
  const y = rect.top - box.top + width / 2;
  ctx.lineWidth = width;
  ctx.setLineDash(css.borderTopStyle === 'dashed' ? [3, 2] : []);
  ctx.beginPath();
  ctx.moveTo(rect.left - box.left, y);
  ctx.lineTo(rect.right - box.left, y);
  ctx.stroke();
};

/** Picture (PNG file) of the slip on the screen. The slip is only black text and lines on white paper. */
export const slipToPicture = async (element, name) => {
  const box = element.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(box.width * SCALE);
  canvas.height = Math.ceil(box.height * SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.nodeType === Node.TEXT_NODE) drawText(ctx, node, box);
    else drawLine(ctx, node, box);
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
