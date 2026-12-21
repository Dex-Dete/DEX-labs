"""Local CUPS bridge. No uploaded filenames, destinations or command strings."""
import json
from pathlib import Path
import sys
import cups

QUEUE = 'G2010_series'
cups.setServer('/run/cups/cups.sock')
conn = cups.Connection()


def connected():
    for usb in Path('/sys/bus/usb/devices').glob('*/idVendor'):
        try:
            if usb.read_text().strip()=='04a9' and usb.with_name('idProduct').read_text().strip()=='183a':
                return True
        except OSError:
            pass
    return False


def status():
    if QUEUE not in conn.getPrinters():
        return dict(state='Unavailable', reason='Missing Canon queue or driver')
    a = conn.getPrinterAttributes(QUEUE)
    if not a.get('device-uri','').startswith('usb://Canon/G2010%20series?') or 'G2000 series - CUPS+Gutenprint v5.3.5' not in a['printer-make-and-model']:
        return dict(state='Unavailable',reason='Driver or device changed. Verify the Canon A4 profile.')
    if 'iso_a4_210x297mm' not in a.get('media-supported',[]):
        return dict(state='Unavailable',reason='A4 missing from the queue. No fallback allowed.')
    if not connected():
        return dict(state='Offline',reason='Check USB and power')
    reasons = [s for s in a.get('printer-state-reasons',[]) if s!='none']
    state = {3:'Ready',4:'Printing',5:'Stopped'}.get(a['printer-state'],'Unknown')
    if any(any(k in s for k in ('jam','media-empty','offline','error','connecting','paused')) for s in reasons) or not a['printer-is-accepting-jobs']:
        state = 'Error'
    return dict(state=state,reason=', '.join(reasons) or a.get('printer-state-message',''),driver=a['printer-make-and-model'])


def run(t):
    op = t['op']
    if op=='status':
        return status()
    if op=='send':
        o = t['options']
        if status()['state']!='Ready':
            return dict(state='waiting')
        resolution = {'Draft':'300dpi','Economy':'300dpi','Standard':'602x600dpi','High':'600dpi','Maximum':'600dpi'}[o['quality']]
        if o['media']!='Plain':
            resolution = '603x600dpi' if o['media']=='PhotoPlusGloss2' and o['quality']=='Maximum' else '604x600dpi'
        options = dict(media='A4',PageSize='A4',MediaType=o['media'],Resolution=resolution,
                       ColorModel='RGB' if o['color']=='Color' else 'Gray',copies='1',
                       StpFullBleed='False',StpImageType=o['image'],StpiShrinkOutput='Crop',
                       sides='one-sided', **{'ipp-attribute-fidelity':'true','print-scaling':'none','number-up':'1','job-sheets':'none,none'})
        job = conn.printFile(QUEUE,t['file'],t['title'],options)
        # Privacy policies can withhold the title. Persist the immutable IPP identity.
        try:
            identity = conn.getJobAttributes(job)['job-uuid']
        except (KeyError, cups.IPPError):
            return dict(id=job, state='uncertain')
        return dict(id=job, uuid=identity)
    job = t['id']
    try:
        a = conn.getJobAttributes(job)
    except cups.IPPError as exc:
        if exc.args[0] == cups.IPP_NOT_FOUND:
            return dict(state='uncertain')
        raise
    if not t.get('uuid') or a.get('job-uuid')!=t['uuid'] or not a['job-printer-uri'].endswith('/'+QUEUE):
        return dict(state='uncertain')
    if op=='cancel':
        conn.cancelJob(job)
    elif op=='pause':
        conn.setJobHoldUntil(job,'indefinite')
    elif op=='resume':
        conn.setJobHoldUntil(job,'no-hold')
    return dict(state={3:'submitted',4:'held',5:'printing',6:'stopped',7:'cancelled',8:'failed',9:'spooled'}[a['job-state']])


print(json.dumps(run(json.load(sys.stdin))))
