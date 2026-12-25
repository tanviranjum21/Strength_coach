// Run "node stamp.js" before every push that changes a script. It tags each script in the HTML with a hash of its
// content, so a browser or GitHub's cache can never mix files from two releases.
const fs = require('fs'), crypto = require('crypto');
for (const page of ['index.html', 'stop.html']) {
  const html = fs.readFileSync(page, 'utf8');
  fs.writeFileSync(page, html.replace(/<script src="([^"?]+\.js)(\?v=\w+)?"/g, (_, f) => `<script src="${f}?v=${crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 10)}"`));
}
