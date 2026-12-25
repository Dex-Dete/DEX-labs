const choices = {
  n: [1, 2, 4, 6, 9],
  copies: [1, 20, 1],
  dpi: [300, 150, 600],
  fit: ['Fit', 'Actual', 'Fill'],
  color: ['Color', 'Gray', 'Binary'],
  quality: ['Standard', 'Draft', 'Economy', 'High', 'Maximum'],
  media: [
    'Plain',
    'Coated',
    'PhotopaperMatte',
    'PhotoPlusGloss2',
    'GlossyPaperStandard',
    'PhotoProLuster',
    'PhotoProSemiGloss',
    'PhotopaperOther',
  ],
  image: ['TextGraphics', 'LineArt', 'Photo', 'Text', 'Graphics'],
  duplex: ['Off', 'Long', 'Short'],
  gap: [0, 15, 3],
  binding: [0, 25, 0],
  width: [0, 297, 0],
  height: [0, 297, 0],
  scale: [10, 100, 100],
  brightness: [10, 200, 100],
  contrast: [10, 200, 100],
  saturation: [0, 200, 100],
  gamma: [20, 300, 100],
  landscape: false,
  annotations: true,
  rotate: true,
  numbers: false,
  rtl: false,
  lines: false,
  cuts: false,
  booklet: false,
  novel: false,
  cutStack: false,
  sharp: false,
  trim: false,
  collate: true,
  saveInk: false,
};
const ranges =
  'copies gap binding width height scale brightness contrast saturation gamma'.split(
    ' ',
  );
function options(input = {}) {
  const o = {};
  for (const [k, v] of Object.entries(choices)) {
    const range = ranges.includes(k);
    const val = input[k] ?? (range ? v[2] : Array.isArray(v) ? v[0] : v);
    if (
      !(range
        ? Number.isInteger(val) && val >= v[0] && val <= v[1]
        : Array.isArray(v)
          ? v.includes(val)
          : typeof val === 'boolean')
    )
      throw Error('Invalid ' + k);
    o[k] = val;
  }
  if (o.cutStack && o.booklet) throw Error('Choose either cutting or folding');
  if (o.cutStack) o.novel = true;
  if (o.novel) {
    if (o.booklet) o.cuts = false;
    o.rtl = false;
    o.rotate = false;
    if (o.cutStack) o.cuts = true;
  }
  if (o.booklet || o.novel) {
    o.duplex = 'Short';
    o.n = 2;
    o.collate = true;
    o.landscape = true;
  }
  if (o.media !== 'Plain' && !['High', 'Maximum'].includes(o.quality))
    throw Error('Select High or Maximum for photo media');
  return o;
}
module.exports = { choices, ranges, options };
