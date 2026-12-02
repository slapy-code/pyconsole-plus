const $ = s => document.querySelector(s);
const out = $('#out'), inp = $('#inp'), ps = $('#ps'), status = $('#status');
let py, cons, busy = false, buf = '', hist = [], hi = 0;
const lsGet = k => { try { return localStorage.getItem(k) } catch { return null } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v) } catch {} };

// Thème
document.documentElement.dataset.t = lsGet('pc-theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
$('#theme').onclick = () => { const t = document.documentElement.dataset.t === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.t = t; lsSet('pc-theme', t) };

// Exemples
const EX = {
  'Bonjour': 'nom = "Python"\nprint(f"Bonjour {nom} !")\n\nfor i in range(1, 6):\n    print(i, "au carré =", i**2)\n',
  'Saisie (input)': 'nom = input("Votre prénom ? ")\nprint(f"Bonjour {nom} !")\n',
  'Graphique (matplotlib)': 'import numpy as np\nimport matplotlib.pyplot as plt\n\nx = np.linspace(0, 2 * np.pi, 200)\nplt.plot(x, np.sin(x), label="sin")\nplt.plot(x, np.cos(x), label="cos")\nplt.legend(); plt.grid(True)\nplt.title("Sinus et cosinus")\nplt.show()\n',
  'Tableau (pandas)': 'import pandas as pd\n\ndf = pd.DataFrame({"ville": ["Paris", "Lyon", "Lille"], "habitants": [2.1, 0.5, 0.23]})\nprint(df.describe())\ndf\n',
  'Calcul formel (sympy)': 'from sympy import symbols, diff, integrate, sin\n\nx = symbols("x")\nprint(diff(x**3 * sin(x), x))\nprint(integrate(x * sin(x), x))\n',
  'Installer un paquet': '%pip install emoji\nimport emoji\nprint(emoji.emojize("Python :snake: dans le navigateur :rocket:"))\n'
};
for (const k in EX) $('#ex').add(new Option(k, k));
$('#ex').onchange = e => { if (e.target.value) cm.setValue(EX[e.target.value]); e.target.value = '' };

// Éditeur
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
let start = lsGet('pc2-code') ?? EX['Bonjour'];
const h = location.hash.match(/^#c=(.+)/);
if (h) { try { start = unb64(h[1]) } catch {} }
const cm = CodeMirror($('#ed'), {
  value: start, mode: 'python', theme: 'pc', lineNumbers: true, indentUnit: 4,
  matchBrackets: true, autoCloseBrackets: true,
  extraKeys: { 'Ctrl-/': 'toggleComment', 'Cmd-/': 'toggleComment', 'Ctrl-Enter': run, 'Cmd-Enter': run, Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.execCommand('insertSoftTab') }
});
cm.on('change', () => lsSet('pc2-code', cm.getValue()));

// Autocomplétion et erreurs
function hint(c) {
  const cur = c.getCursor(), line = c.getLine(cur.line).slice(0, cur.ch);
  if (!cons || !line.trim()) return;
  try { const [m, s] = cons.complete(line).toJs(); if (m.length) return { list: m.slice(0, 40), from: CodeMirror.Pos(cur.line, s), to: cur } } catch {}
}
cm.on('inputRead', (c, ch) => { if (!busy && cons && /[\w.]/.test(ch.text[0]) && !c.state.completionActive) c.showHint({ hint, completeSingle: false }) });
let errLines = [];
function clearErr() { errLines.forEach(l => cm.removeLineClass(l, 'background', 'errline')); errLines = [] }
function markErr(msg, off) {
  const m = [...msg.matchAll(/File "<exec>", line (\d+)/g)].pop(); if (!m) return;
  const l = +m[1] - 1 + off; cm.addLineClass(l, 'background', 'errline'); errLines.push(l); cm.scrollIntoView({ line: l, ch: 0 }, 80);
}
$('#reset').onclick = () => { if (!py || busy) return; py.runPython('_reset()'); after(); echo('Variables réinitialisées.', 'info') };
let fs = +lsGet('pc-fs') || 13.5;
const setFs = d => { fs = Math.min(24, Math.max(10, fs + d)); document.documentElement.style.setProperty('--fs', fs + 'px'); lsSet('pc-fs', fs); cm.refresh() };
$('#fm').onclick = () => setFs(-1); $('#fp').onclick = () => setFs(1); setFs(0);
$('#gut').onpointerdown = e => {
  const g = e.target, r = $('main').getBoundingClientRect(); g.setPointerCapture(e.pointerId);
  g.onpointermove = ev => { $('main').style.setProperty('--lw', Math.min(r.width - 220, Math.max(220, ev.clientX - r.left)) + 'px'); cm.refresh() };
  g.onpointerup = () => { g.onpointermove = g.onpointerup = null };
};

// Fichiers et partage
$('#open').onclick = () => $('#file').click();
$('#file').onchange = async e => { const f = e.target.files[0]; if (f) cm.setValue(await f.text()); e.target.value = '' };
$('#save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([cm.getValue()], { type: 'text/plain' })); a.download = 'script.py'; a.click() };
$('#share').onclick = async () => {
  location.hash = 'c=' + b64(cm.getValue());
  try { await navigator.clipboard.writeText(location.href); echo('Lien copié dans le presse-papiers.', 'info') } catch { echo('Copiez le lien depuis la barre d’adresse.', 'info') }
};

// Console
function echo(t, c = '') { const d = document.createElement('div'); d.className = 'l ' + c; d.textContent = t; out.append(d); out.scrollTop = out.scrollHeight }
function setStatus(t, c = '') { status.textContent = t; status.className = c }
function lock(b) { busy = b; inp.disabled = b; $('#run').disabled = b; if (!b) inp.focus() }
const wait = f => new Promise((ok, ko) => f.add_done_callback(t => { try { ok(t.result()) } catch (e) { ko(e) } }));
const repr = v => py.globals.get('repr')(v);

async function load(code) {
  try { await py.loadPackagesFromImports(code, { messageCallback: m => echo(m, 'info'), errorCallback: m => echo(m, 'err') }) } catch {}
}
const pipify = src => src.replace(/^%pip install (.+)$/gm, (_, p) => `import micropip; await micropip.install(${JSON.stringify(p.trim().split(/\s+/))})`);

async function after() {
  const f = py.globals.get('_figs')();
  if (f) f.split(',').forEach(s => { const i = new Image(); i.className = 'fig'; i.src = 'data:image/png;base64,' + s; out.append(i) });
  const rows = JSON.parse(py.globals.get('_vars')()), tb = $('#vars tbody');
  tb.innerHTML = ''; $('#novars').hidden = rows.length > 0;
  rows.forEach(r => { const tr = document.createElement('tr'); r.forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.append(td) }); tb.append(tr) });
  out.scrollTop = out.scrollHeight;
}

async function push(line) {
  echo(ps.textContent + ' ' + line, 'cmd');
  buf += line + '\n';
  setStatus('Exécution…', 'busy');
  if (!/^\s/.test(line) || buf.includes('\n')) await load(buf);
  const f = cons.push(pipify(line));
  try {
    if (f.syntax_check === 'incomplete') { ps.textContent = '...'; return }
    buf = ''; ps.textContent = '>>>';
    if (f.syntax_check === 'syntax-error') { echo(f.formatted_error.trimEnd(), 'err'); return }
    try { const v = await wait(f); if (v !== undefined) echo(repr(v)) }
    catch (e) { echo((f.formatted_error || e.message).trimEnd(), 'err') }
    await after();
  } finally { f.destroy(); setStatus('Python ' + ver + ' prêt', 'ok') }
}

async function run() {
  if (busy || !py) return;
  lock(true); setStatus('Exécution…', 'busy');
  const code = cm.somethingSelected() ? cm.getSelection() : cm.getValue();
  const off = cm.somethingSelected() ? cm.getCursor('from').line : 0;
  echo('▶ Exécution du script', 'cmd');
  clearErr(); await load(code);
  const t0 = performance.now(); let good = true;
  try { await py.runPythonAsync(pipify(code)) } catch (e) { good = false; echo(e.message.trimEnd(), 'err'); markErr(e.message, off) }
  echo((good ? '✓ Terminé en ' : '✗ Échec après ') + ((performance.now() - t0) / 1000).toFixed(2) + ' s', good ? 'ok' : 'err');
  await after(); lock(false); setStatus('Python ' + ver + ' prêt', 'ok');
}
$('#run').onclick = run;

inp.addEventListener('keydown', async e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const v = inp.value; inp.value = ''; inp.style.height = 'auto';
    if (v.trim()) { hist.push(v); hi = hist.length }
    lock(true);
    for (const l of v.split('\n')) await push(l);
    lock(false);
  } else if (e.key === 'ArrowUp' && !inp.value.includes('\n') && hi > 0) { e.preventDefault(); inp.value = hist[--hi] }
  else if (e.key === 'ArrowDown' && !inp.value.includes('\n')) { e.preventDefault(); inp.value = hi < hist.length - 1 ? hist[++hi] : (hi = hist.length, '') }
  else if (e.key === 'Tab') {
    e.preventDefault();
    const [m, s] = cons.complete(inp.value).toJs();
    if (m.length === 1) inp.value = inp.value.slice(0, s) + m[0];
    else if (m.length) echo(m.join('   '), 'info');
  } else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); out.innerHTML = '' }
});
inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = inp.scrollHeight + 'px' });
$('#clr').onclick = () => { out.innerHTML = ''; inp.focus() };
out.onclick = () => { if (!getSelection().toString()) inp.focus() };
document.querySelectorAll('.tab').forEach(t => t.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t));
  $('#cons').hidden = t.dataset.p !== 'cons'; $('#vars').hidden = t.dataset.p !== 'vars';
});

// Démarrage de Pyodide
let ver = '';
(async () => {
  try {
    py = await loadPyodide();
    py.setStdout({ batched: s => echo(s) });
    py.setStderr({ batched: s => echo(s, 'err') });
    py.runPython(`
import os, sys, io, base64, json, types, builtins, js
os.environ['MPLBACKEND'] = 'AGG'
def _inp(p=''):
    r = js.prompt(str(p)) or ''
    print(str(p) + r)
    return r
builtins.input = _inp
def _figs():
    if 'matplotlib.pyplot' not in sys.modules: return ''
    plt = sys.modules['matplotlib.pyplot']; res = []
    for n in plt.get_fignums():
        b = io.BytesIO(); plt.figure(n).savefig(b, format='png', dpi=110, bbox_inches='tight')
        res.append(base64.b64encode(b.getvalue()).decode())
    plt.close('all')
    return ','.join(res)
def _vars():
    return json.dumps([[k, type(v).__name__, repr(v)[:80]] for k, v in list(globals().items())
                       if not k.startswith('_') and not isinstance(v, types.ModuleType)])
def _reset():
    for k in [k for k in list(globals()) if k not in _keep and not k.startswith('_')]:
        del globals()[k]
_keep = set(globals()) | {'_keep'}
`);
    const { PyodideConsole } = py.pyimport('pyodide.console');
    cons = PyodideConsole(py.globals);
    ver = py.runPython('sys.version.split()[0]');
    echo('Python ' + ver + ' (Pyodide ' + py.version + ')', 'info');
    echo('Les paquets (numpy, matplotlib, pandas, sympy…) se chargent tout seuls à l’import. Pour les autres : %pip install nom', 'info');
    setStatus('Python ' + ver + ' prêt', 'ok'); lock(false);
  } catch (e) { setStatus('Échec du chargement', ''); echo('Impossible de charger Python : ' + e.message, 'err') }
})();
