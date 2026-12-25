"""Runs inside a fresh networkless filesystem with only this request mounted."""
import io
import json
import math
import re
import subprocess
import sys
import zipfile
from pathlib import Path

import pymupdf as pdf
from PIL import Image, ImageOps, ImageEnhance, ImageFilter, ImageSequence
import pillow_heif

pillow_heif.register_heif_opener()
Image.MAX_IMAGE_PIXELS = 45000000
MM = 72 / 25.4
LIMIT = 400
IMAGES = 'jpg jpeg png webp heic heif bmp tif tiff'.split()


def require(ok, reason='Invalid print settings'):
    if not ok:
        raise ValueError(reason)


def office(source):
    profile = Path('/tmp/profile/user')
    profile.mkdir(parents=True)
    (profile / 'registrymodifications.xcu').write_text('''<oor:items xmlns:oor="http://openoffice.org/2001/registry">
    <item oor:path="/org.openoffice.Office.Common/Security/Scripting">
    <prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop>
    <prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop>
    </item></oor:items>''')
    subprocess.run(['libreoffice', '-env:UserInstallation=file:///tmp/profile', '--headless',
                    '--norestore', '--convert-to', 'pdf', '--outdir', '/tmp', source],
                   stdout=subprocess.DEVNULL, check=True, timeout=80)
    return pdf.open('/tmp/source.pdf')


def add_image(doc, source):
    with Image.open(source, formats=['JPEG','PNG','WEBP','HEIF','BMP','TIFF']) as image:
        for frame in ImageSequence.Iterator(image):
            require(len(doc) < LIMIT and frame.width * frame.height <= Image.MAX_IMAGE_PIXELS, 'Image limit exceeded')
            im = ImageOps.exif_transpose(frame).convert('RGBA')
            canvas = Image.new('RGB', im.size, 'white')
            canvas.paste(im, mask=im.getchannel('A'))
            page = doc.new_page(width=canvas.width*.75, height=canvas.height*.75)
            page.insert_image(page.rect, stream=png(canvas))


def png(im):
    data = io.BytesIO()
    im.save(data, 'PNG', compress_level=2)
    return data.getvalue()


def convert(ext):
    source = Path('/in/0/source.' + ext)
    doc = pdf.open()
    if ext in IMAGES:
        add_image(doc, source)
    elif ext in ('cbz', 'zip'):
        with zipfile.ZipFile(source) as archive:
            entries = archive.infolist()
            require(len(entries) <= 600 and sum(i.file_size for i in entries) <= 256*1024**2, 'Archive too large')
            for item in sorted(entries, key=lambda i: re.sub(r'\d+', lambda m:m[0].zfill(12), i.filename.lower())):
                require('..' not in item.filename.replace('\\','/').split('/') and not item.filename.startswith(('/','\\')), 'Unsafe archive path')
                if item.filename.lower().split('.')[-1] in IMAGES:
                    with archive.open(item) as stream:
                        add_image(doc, stream)
    elif ext in ('pdf','epub','svg'):
        if ext == 'pdf':
            with source.open('rb') as f:
                require(f.read(5)==b'%PDF-', 'Invalid PDF')
        original = pdf.open(source, filetype=ext)
        require(not original.needs_pass and 0 < len(original) <= LIMIT, 'Unlock the document or check page count')
        if original.is_pdf:
            doc.insert_pdf(original, links=False)
        else:
            doc = pdf.open('pdf', original.convert_to_pdf())
    else:
        doc = office(source)
    require(0 < len(doc) <= LIMIT, 'No printable pages or too many pages')
    doc.save('/out/document.pdf', deflate=True)
    return dict(count=len(doc))


def impose(pages, n, booklet, duplex, copies, collate, cut_stack=False):
    pages = list(pages)
    pages += [None] * (-len(pages) % (4 if booklet or cut_stack else n))
    if cut_stack:
        # After cutting, the left pile precedes the right. Backs mirror the fronts.
        middle = len(pages)//2
        sides = []
        for i in range(0,middle,2):
            sides.extend([[pages[i],pages[middle+i]],[pages[middle+i+1],pages[i+1]]])
    elif booklet:
        sides = []
        # Each nested section starts with its own outside sheet.
        for offset in range(0, len(pages), 120):
            section = pages[offset:offset+120]
            for i in range(0, len(section)//2, 2):
                sides.extend([[section[-1-i], section[i]],
                              [section[i+1], section[-2-i]]])
    else:
        sides = [pages[i:i+n] for i in range(0,len(pages),n)]
    if duplex and len(sides)%2:
        sides.append([None]*n)
    step = 2 if duplex else 1
    sheets = [sides[i:i+step] for i in range(0,len(sides),step)]
    sheets = sheets*copies if collate else [s for s in sheets for _ in range(copies)]
    return [side for sheet in sheets for side in sheet]


def adjusted(page, clip, scale, o):
    matrix = pdf.Matrix(scale,scale)
    require(clip.width*clip.height*scale**2 <= 42000000, 'Reduce rendering DPI')
    pix = page.get_pixmap(matrix=matrix, clip=clip)
    im = Image.frombytes('RGB', (pix.width,pix.height), pix.samples)
    for key, cls in [('saturation',ImageEnhance.Color),('contrast',ImageEnhance.Contrast),('brightness',ImageEnhance.Brightness)]:
        if o[key]!=100:
            im = cls(im).enhance(o[key]/100)
    if o['gamma']!=100:
        im = im.point([round(255*(v/255)**(100/o['gamma'])) for v in range(256)]*3)
    if o['saveInk']:
        im = Image.blend(im,Image.new('RGB', im.size,'white'),.18)
    if o['sharp']:
        im = im.filter(ImageFilter.UnsharpMask(radius=1,percent=100,threshold=3))
    if o['color']!='Color':
        im = im.convert('L')
        if o['color']=='Binary':
            im = im.point(lambda p:255 if p>=128 else 0, '1')
    return png(im)


def layout(o):
    docs = [pdf.open(d/'document.pdf') for d in sorted(Path('/in').iterdir(),key=lambda p:int(p.name))]
    pages = [(d,i) for d in docs for i in range(len(d))]
    require(len(pages)<=LIMIT)
    for d in docs:
        if o['annotations']:
            d.bake()
    order = o['order'] or list(range(1,len(pages)+1))
    require(0<len(order)<=LIMIT and all(type(i)==int and 1<=i<=len(pages) for i in order),'Check page numbers')
    booklet = o['booklet']
    duplex = o['duplex']!='Off'
    landscape = booklet or o['landscape']
    n = 2 if booklet else o['n']
    columns,rows = {1:(1,1),2:(1,2),4:(2,2),6:(2,3),9:(3,3)}[n]
    if landscape:
        columns,rows = rows,columns
    sides = impose(order,n,booklet,duplex,o['copies'],o['collate'],o['cutStack'])
    require(len(sides)<=LIMIT, 'Limit of 400 printed sides')
    output = pdf.open()
    smallest = 1
    raster = o['color']=='Binary' or o['sharp'] or o['saveInk'] or any(o[k]!=100 for k in ('contrast','brightness','gamma','saturation'))
    width,height = (297,210) if landscape else (210,297)
    # Reserve both possible trailing edges when rotating a sheet.
    mx,my = (6,4) if landscape else (4,6)
    gap = o['gap']
    # Keep the fold centered. In a booklet the binding space belongs at the spine.
    binding = o['binding']
    if booklet:
        gap += 2 * binding
        binding = 0
    leaf_binding = binding if o['cutStack'] else 0
    if o['cutStack']:
        binding = 0
    cw = (width-2*mx-binding-(columns-1)*gap)/columns
    ch = (height-2*my-(rows-1)*gap)/rows
    for index,side in enumerate(sides):
        target = output.new_page(width=width*MM,height=height*MM)
        left = mx + (0 if duplex and index%2 else binding)
        for j,num in enumerate(side):
            col,row = j%columns,j//columns
            if o['rtl']:
                col = columns-1-col
            x,y = left+col*(cw+gap), my+row*(ch+gap)
            if o['lines'] or o['cuts']:
                if col:
                    target.draw_line(((x-gap/2)*MM,y*MM),((x-gap/2)*MM,(y+ch)*MM),width=.35,dashes='[3 4] 0' if o['cuts'] else None)
                if row:
                    target.draw_line((x*MM,(y-gap/2)*MM),((x+cw)*MM,(y-gap/2)*MM),width=.35,dashes='[3 4] 0' if o['cuts'] else None)
            if not num:
                continue
            if leaf_binding and index%2==0:
                x += leaf_binding
            cell = cw-leaf_binding
            h = ch
            if o['numbers']:
                h -= 5
                target.insert_text(((x+cell/2-2)*MM,(y+h+3.5)*MM),str(num),fontsize=8)
            doc,i = pages[num-1]
            src = doc[i]
            if src.rotation:
                src.remove_rotation()
            clip = src.rect
            require(min(clip.width,clip.height)>0 and max(clip.width,clip.height)<50000, 'Unsupported page dimensions')
            if o['trim']:
                p = src.get_pixmap(matrix=pdf.Matrix(1000/max(clip.width,clip.height),1000/max(clip.width,clip.height)),colorspace=pdf.csGRAY)
                box = Image.frombytes('L',(p.width,p.height),p.samples).point(lambda v:255 if v<251 else 0).getbbox()
                if box:
                    clip = (pdf.Rect(box)* (pdf.Rect(0,0,p.width,p.height).torect(src.rect)) + (-2,-2,2,2)) & src.rect
            wbox = min(cell,o['width'] or cell)*MM
            hbox = min(h,o['height'] or h)*MM
            rotate = o['rotate'] and (clip.width>clip.height)!=(wbox>hbox)
            bw,bh = (hbox,wbox) if rotate else (wbox,hbox)
            if o['fit']=='Fill':
                ratio = max(bw/clip.width,bh/clip.height)
                dx,dy = (clip.width-bw/ratio)/2,(clip.height-bh/ratio)/2
                clip = clip+(dx,dy,-dx,-dy)
            ratio = min(bw/clip.width,bh/clip.height,1 if o['fit']=='Actual' else math.inf)*o['scale']/100
            smallest = min(smallest,ratio)
            w,t = clip.width*ratio,clip.height*ratio
            if rotate:
                w,t = t,w
            cx,cy = (x+cell/2)*MM,(y+h/2)*MM
            rect = pdf.Rect(cx-w/2,cy-t/2,cx+w/2,cy+t/2)
            if raster:
                target.insert_image(rect,stream=adjusted(src,clip,ratio*o['dpi']/72,o),rotate=90 if rotate else 0)
            elif src.get_contents():
                target.show_pdf_page(rect,doc,i,clip=clip,rotate=90 if rotate else 0)
        if duplex and index%2 and ((o['duplex']=='Short') != landscape) != o['invert']:
            target.set_rotation(180)
            target.remove_rotation()
    dest = '/out/document.pdf'
    if not raster and o['color']=='Gray':
        output.save('/tmp/color.pdf',deflate=True)
        subprocess.run(['gs','-q','-dSAFER','-dBATCH','-dNOPAUSE','-sDEVICE=pdfwrite','-dAutoRotatePages=/None','-sColorConversionStrategy=Gray','-sOutputFile='+dest,'/tmp/color.pdf'],check=True,stdout=subprocess.DEVNULL)
    else:
        output.save(dest,deflate=True)
    final = pdf.open(dest)
    require(len(final)==len(sides))
    colors = 0
    coverage = 0
    for page in final:
        require(abs(page.rect.width-width*MM)<.1 and abs(page.rect.height-height*MM)<.1, 'A4 validation failed')
        data = page.get_pixmap(dpi=12).samples
        coverage += 1-sum(data)/(255*len(data))
        colors += any(max(rgb)-min(rgb)>6 for rgb in zip(*[iter(data)]*3))
    if duplex:
        for parity,name in enumerate(['front','back']):
            indices = list(range(parity,len(final),2))
            if parity and o['stack']:
                indices.reverse()
            with pdf.open(dest) as part:
                part.select(indices)
                part.save('/out/'+name+'.pdf',garbage=1)
    return dict(count=len(final),original=len(pages),selected=len(order),sheets=len(final)//(2 if duplex else 1),
                colors=colors,coverage=round(100*coverage/len(final),1),scale=round(smallest*100),sides=sides)


def calibration():
    doc = pdf.open()
    for text in ['FRONT 1','FRONT 2','BACK A','BACK B']:
        page = doc.new_page(width=210*MM,height=297*MM)
        page.insert_text((65,78),'TOP    /    DEX Labs duplex test',fontsize=14)
        page.insert_text((65,190),text,fontsize=60)
        if text.startswith('FRONT'):
            page.insert_text((65,235),'Keep both sheets together. Let the ink dry.',fontsize=14)
            page.insert_text((65,259),'Reload blank sides up. The edge nearest you in the output',fontsize=14)
            page.insert_text((65,283),'tray goes at the top of the rear tray. Tap Confirm backs.',fontsize=14)
        else:
            page.insert_text((65,235),'Which letter is behind FRONT 1?',fontsize=14)
            page.insert_text((65,259),'Is this text upright when you turn the page like a book?',fontsize=14)
    doc.select([0,2,1,3])
    doc.save('/out/document.pdf')
    for name, indices in [('front',[0,2]),('back',[1,3])]:
        with pdf.open('/out/document.pdf') as part:
            part.select(indices)
            part.save('/out/'+name+'.pdf',garbage=1)
    return dict(count=4,sheets=2,original=4,selected=4,colors=0,scale=100,sides=[[1],[2],[3],[4]])


if __name__=='__main__':
    task = json.load(sys.stdin)
    try:
        if task['op']=='preview':
            page = pdf.open('/in/0/document.pdf')[task['page']]
            page.get_pixmap(matrix=pdf.Matrix(min(task['dpi']/72,2400/max(page.rect.width,page.rect.height)),min(task['dpi']/72,2400/max(page.rect.width,page.rect.height)))).save('/out/view.png')
            result = {}
        elif task['op']=='layout':
            result = layout(task['options'])
        elif task['op']=='calibration':
            result = calibration()
        else:
            result = convert(task['ext'])
        print(json.dumps(result))
    except ValueError as exc:
        print(json.dumps(dict(error=str(exc)[:120])))
