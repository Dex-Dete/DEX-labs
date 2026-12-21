const videoId = /^[\w-]{11}$/;
const playlistId = /^[\w-]{2,160}$/;
const hosts = new Set(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be','www.youtu.be']);
const choices = {
  mp4: ['best', '4320', '2160', '1440', '1080', '720', '480', '360', '240', '144'],
  mkv: ['best', '4320', '2160', '1440', '1080', '720', '480', '360', '240', '144'],
  mp3: ['best','320','256','192','160','128','96','64'],
  audio: ['best'],
};

function parse(input) {
  if (typeof input?.url !== 'string' || input.url.length > 2048) throw Error('Paste a YouTube link.');
  let u;
  try { u = new URL(input.url.trim()); } catch { throw Error('Enter a full YouTube URL.'); }
  if (!['https:', 'http:'].includes(u.protocol) || !hosts.has(u.hostname) || u.port || u.username || u.password)
    throw Error('Only YouTube links are supported.');
  const parts = u.pathname.split('/');
  const id = u.hostname.endsWith('youtu.be') ? parts[1] : u.pathname === '/watch' ? u.searchParams.get('v') :
    ['shorts','live','embed'].includes(parts[1]) ? parts[2] : '';
  const list = u.searchParams.get('list');
  const playlist = input.playlist === true || u.pathname === '/playlist';
  if (playlist ? !list || !playlistId.test(list) : !id || !videoId.test(id))
    throw Error(playlist ? 'Paste a playlist link with a list ID.' : 'Paste a video or playlist link.');
  const url = 'https://www.youtube.com/' + (playlist ? 'playlist?list=' + list : 'watch?v=' + id);
  const { format, quality } = input;
  if (typeof format !== 'string' || !Object.hasOwn(choices,format) || !choices[format].includes(quality))
    throw Error('Choose a supported format and quality.');
  const range = playlist ? input.range || '' : '';
  if (typeof range !== 'string' || range.length > 150 || (range && !range.split(',').every(part => {
    const [start,end] = part.split('-').map(Number);
    return /^[1-9]\d{0,5}(-[1-9]\d{0,5})?$/.test(part) && (!end || end >= start);
  }))) throw Error('Use playlist positions such as 1-5,8,12.');
  return { url, playlist, range, format, quality };
}

function argsFor({ url, playlist, range, format, quality }) {
  const args = ['--force-ipv4','--ignore-config','--no-plugin-dirs','--no-cache-dir','--no-colors',
    '--js-runtimes','node:' + process.execPath,'--socket-timeout','20','--retries','3',
    '--extractor-retries','2','--no-overwrites','--windows-filenames','--no-write-playlist-metafiles',
    '--newline','--progress','--progress-delta','1','--no-simulate',
    '--progress-template','download:PROGRESS %(progress._percent_str)s',
    '--print','before_dl:TITLE %(title)j','--print','after_move:FILE %(filepath)j',
    '--match-filter','!is_live','-o',(playlist ? '%(playlist_index)05d - ' : '') + '%(title).100B [%(id)s].%(ext)s',
    playlist ? '--yes-playlist' : '--no-playlist'];
  if (range) args.push('--playlist-items', range);
  if (format === 'mp3') args.push('-f','ba/b','-x','--audio-format','mp3','--audio-quality',quality === 'best' ? '0' : quality + 'K');
  else if (format === 'audio') args.push('-f','ba/b','-x');
  else {
    const cap = quality === 'best' ? '' : '[height<=' + quality + ']';
    args.push('-f','bv*' + cap + '+ba/b' + cap,'--merge-output-format',format,'--remux-video',format);
    if (format === 'mp4') args.push('-S','res,vcodec:h264,acodec:aac');
  }
  return [...args, '--', url];
}
module.exports = { parse, argsFor, choices };
