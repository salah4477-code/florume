// خادم محلي صغير لمجلد التطبيق. بيضيف خطاف للاختبار بس (window.__dbg) عشان نقرا قاعدة الأصناف.
const http = require('http'), fs = require('fs'), path = require('path');
const T = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const HOOK_AT = '<script>\n{\nconst $=s=>';
function start(root, opts = {}) {
  return new Promise(res => {
    const srv = http.createServer((q, s) => {
      let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
      const f = path.join(root, u);
      if (opts.block && opts.block(u)) { s.writeHead(404); return s.end('blocked'); }
      if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end('nf'); }
      let b = fs.readFileSync(f);
      if (f.endsWith('.html')) {
        const h = b.toString(); if (u === '/index.html' && !h.includes(HOOK_AT)) throw new Error('مكان خطاف الاختبار اتغير في index.html');
        b = Buffer.from(h.replace(HOOK_AT, '<script>\n{\nwindow.__dbg=()=>({FOOD,DRINK,PIECE,CATOF,CATS,FOODSRC,prof,FOODX});window.__glob=()=>Object.assign(window,{MP,MPS,day,key,today,addD,wlog,docs,mpWeek,mpG});const $=s=>'));
      }
      s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(b);
    }).listen(0, () => res({ url: 'http://localhost:' + srv.address().port + '/', close: () => srv.close() }));
  });
}
module.exports = { start };
