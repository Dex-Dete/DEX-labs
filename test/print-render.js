// Run with the optional isolated Linux print dependencies. No CUPS calls.
process.env.DEX_PRINT_PACKAGES ||= require('path').resolve('.printer/packages');
const { render } = require('../lib/printer/worker');
const { options } = require('../lib/printer/settings');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const dir = fs.mkdtempSync('/tmp/dex-render-');
const python = (code) =>
  execFileSync('python3', ['-c', code], {
    cwd: dir,
    env: {
      ...process.env,
      PYTHONPATH: path.resolve(
        process.env.DEX_PRINT_PACKAGES || '.printer/packages',
      ),
    },
  });
const make = (name) => fs.mkdirSync(path.join(dir, name), { recursive: true });
async function run() {
  const input = make('input');
  python(`import pymupdf as p,zipfile
from PIL import Image
doc=p.open()
for i in range(8):
 page=doc.new_page(width=176*72/25.4,height=250*72/25.4)
 page.draw_rect(page.rect+ (1,1,-1,-1),color=(0,0,1),width=2)
 page.insert_text((40,85),'B5   /   PAGE '+str(i+1),fontsize=38,color=(.1,.5,.3))
 for y in range(150,570,24):page.insert_text((40,y),'DEX Labs     The quick brown fox jumps over the lazy dog.',fontsize=13)
doc.save('input/source.pdf')
Image.new('RGB',(1200,400),'red').save('input/source.jpg')
with zipfile.ZipFile('input/source.cbz','w') as z:z.writestr('../escape.png','file')
open('input/source.txt','w').write('DEX Labs office')`);
  const convert = (ext) => render({ op: 'convert', ext }, [input], make(ext));
  assert.equal((await convert('pdf')).count, 8);
  assert.equal((await convert('txt')).count, 1);
  await assert.rejects(convert('cbz'), /Unsafe archive/);
  await convert('jpg');
  const layout = (name, opts, order = [], source = 'pdf') =>
    render(
      {
        op: 'layout',
        options: { ...options(opts), order, stack: true, invert: false },
      },
      [path.join(dir, source)],
      make(name),
    );
  const novel = await layout(
    'novel',
    { color: 'Gray', n: 4, lines: true },
    [1, 2, 3, 4],
  );
  assert.equal(novel.count, 1);
  assert.equal(novel.colors, 0);
  assert.equal(
    (
      await layout(
        'manga',
        { color: 'Gray', contrast: 110, dpi: 300, trim: true },
        [1],
      )
    ).colors,
    0,
  );
  assert.equal(
    (await layout('photo', { landscape: true }, [], 'jpg')).colors,
    1,
  );
  const duplex = await layout(
    'duplex',
    { duplex: 'Short', n: 2 },
    [1, 2, 3, 4, 5],
  );
  assert.deepEqual(duplex.sides, [
    [1, 2],
    [3, 4],
    [5, null],
    [null, null],
  ]);
  const booklet = await layout('booklet', { booklet: true }, [1, 2, 3, 4, 5]);
  assert.deepEqual(booklet.sides, [
    [null, 1],
    [2, null],
    [null, 3],
    [4, 5],
  ]);
  const linear = await layout('linear', { novel: true, color: 'Gray' });
  assert.deepEqual(linear.sides, [
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
  ]);
  const cut = await layout('cut', { cutStack: true, binding: 6 });
  assert.deepEqual(cut.sides, [
    [1, 5],
    [6, 2],
    [3, 7],
    [8, 4],
  ]);
  const ln = await layout('ln', {
    booklet: true,
    color: 'Gray',
    image: 'Text',
    gap: 6,
  });
  assert.deepEqual(ln.sides, [
    [8, 1],
    [2, 7],
    [6, 3],
    [4, 5],
  ]);
  assert.equal(ln.sheets, 2);
  assert.equal(ln.colors, 0);
  await render({ op: 'calibration' }, [], make('calibration'));
  python(`import pymupdf as p
for file,pairs in [('document',[(8,1),(2,7),(6,3),(4,5)]),('front',[(8,1),(6,3)]),('back',[(4,5),(2,7)])]:
 doc=p.open('ln/'+file+'.pdf')
 assert len(doc)==len(pairs)
 for page,(left,right) in zip(doc,pairs):
  assert round(page.rect.width*25.4/72)==297 and round(page.rect.height*25.4/72)==210
  assert page.search_for('PAGE '+str(left))[0].x0<page.rect.width/2<page.search_for('PAGE '+str(right))[0].x0
for file,pairs in [('front',[(1,2),(5,6)]),('back',[(7,8),(3,4)])]:
 doc=p.open('linear/'+file+'.pdf')
 assert len(doc)==2
 for page,(left,right) in zip(doc,pairs):
  assert page.search_for('PAGE '+str(left))[0].x0<page.rect.width/2<page.search_for('PAGE '+str(right))[0].x0
for file,labels in [('front',['FRONT 1','FRONT 2']),('back',['BACK A','BACK B'])]:
 doc=p.open('calibration/'+file+'.pdf')
 assert len(doc)==2 and all(label in page.get_text() for page,label in zip(doc,labels))
for name in ['manga','photo','novel','duplex','booklet']:
 doc=p.open(name+'/document.pdf')
 for page in doc:
  assert sorted(round(i*25.4/72,2) for i in (page.rect.width,page.rect.height))==[210,297]
  if name=='novel':
   assert page.get_text().count('PAGE')==4
   for i in range(4):
    r=page.search_for('PAGE '+str(i+1))[0]
    assert (r.x0>295)==bool(i%2) and (r.y0>420)==bool(i//2)
  if name=='photo':
   box=page.get_image_info()[0]['bbox']
   assert abs((box[2]-box[0])/(box[3]-box[1])-3)<.01
   assert box[0]>=14 and box[2]<829
back=p.open('duplex/back.pdf')
assert not back[0].get_text().strip() and 'PAGE 3' in back[1].get_text()`);
  await render(
    { op: 'preview', dpi: 90, page: 0 },
    [path.join(dir, 'novel')],
    make('preview'),
  );
  console.log('Passed A4 render tests', dir);
}
run().finally(() => {
  if (!process.env.KEEP_PRINT_SAMPLE)
    fs.rmSync(dir, { recursive: true, force: true });
});
