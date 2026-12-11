import sharp from 'sharp';
const [,, src, out] = process.argv;
const m = await sharp(src).metadata();
const h = Math.round(m.height * 0.925), w = Math.round(h * 3 / 4);
const left = Math.round((m.width - w) / 2);
await sharp(src).extract({ left, top: 0, width: w, height: h }).resize(1200, 1600).png({ compressionLevel: 9 }).toFile(out);
console.log(out, m.width, m.height, '->', w, h);
