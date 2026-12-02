/* 用 Node fetch 走 Git Data API 推送：blobs → tree → commit → ref（--fresh 重置为单根提交）
   curl(WinSSL 7.55.1) 在本机链路上对 >1KB 的 POST 体有截断问题（GitHub 报 missing_field），
   Node 的 OpenSSL 栈没有这个问题。 */
const fs = require('fs');
const path = require('path');

const TOK = process.env.TOK;
const REPO = process.env.REPO || 'rc9tnd46r4-web/facai-ipa';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${REPO}`;
const STAGE = path.join(__dirname, '..', 'build', 'pushstage');

const HDRS = {
  Authorization: `token ${TOK}`,
  Accept: 'application/vnd.github+json',
  'Content-Type': 'application/json',
  'User-Agent': 'facai-push/1.0'
};

async function api(method, url, body, tries = 6) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        method,
        headers: HDRS,
        body: body ? JSON.stringify(body) : undefined
      });
      const text = await res.text();
      if (res.status === 200 || res.status === 201 || res.status === 204) {
        return text ? JSON.parse(text) : {};
      }
      console.log(`  http ${res.status} (try ${i + 1}) ${text.slice(0, 200)}`);
      if (res.status === 422 || res.status === 409) {
        // 明确的业务失败，重试无意义
        throw new Error(`API ${res.status}: ${text.slice(0, 300)}`);
      }
    } catch (e) {
      if (/^API \d+/.test(e.message)) throw e;
      console.log(`  net err (try ${i + 1}): ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  throw new Error('retries exhausted: ' + method + ' ' + url);
}

(async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(STAGE, 'manifest.json'), 'utf8'));
  const entries = [];
  for (let i = 0; i < manifest.length; i++) {
    const m = manifest[i];
    const payload = JSON.parse(fs.readFileSync(path.join(STAGE, m.payload_file), 'utf8'));
    const res = await api('POST', `${API}/git/blobs`, payload);
    entries.push({ path: m.path, mode: m.mode, type: 'blob', sha: res.sha });
    console.log(`blob ${i + 1}/${manifest.length} ${m.path} -> ${res.sha.slice(0, 10)}`);
  }
  fs.writeFileSync(path.join(STAGE, 'tree.json'), JSON.stringify(entries, null, 1));

  const tree = await api('POST', `${API}/git/trees`, { tree: entries });
  console.log('tree:', tree.sha);

  const commit = await api('POST', `${API}/git/commits`, {
    message: process.env.MSG || 'feat(facai): v1.4.3 六页壳全新构建',
    tree: tree.sha,
    parents: []   // --fresh：单根提交
  });
  console.log('commit:', commit.sha);

  // 根提交覆盖旧 HEAD 属非快进，必须 force
  try {
    await api('PATCH', `${API}/git/refs/heads/${BRANCH}`, { sha: commit.sha, force: true });
    console.log('ref patched (force)');
  } catch (e) {
    console.log('patch ref failed, trying create:', e.message);
    await api('POST', `${API}/git/refs`, { ref: `refs/heads/${BRANCH}`, sha: commit.sha });
    console.log('ref created');
  }
  console.log('PUSH DONE');
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
