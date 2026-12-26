"""Build the offline Windows ZIP and a standalone preview in a fresh output directory."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import uuid
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.5.0'
STEM = 'intelligence-ui-' + VERSION


def preview(work):
    # Use a temporary test profile. Never set a marker in the packager's own chat.
    env = dict(os.environ, CODEX_HOME=tempfile.mkdtemp(prefix='iui-home-', dir=work),
               CODEX_THREAD_ID=str(uuid.uuid4()))
    path = work / 'shortlist.html'

    def node(*args):
        subprocess.run(['node', *args], cwd=ROOT, env=env, check=True, stdout=subprocess.DEVNULL)

    node('runtime/scripts/entry.mjs', 'on')
    try:
        node('runtime/scripts/build.mjs', 'runtime/examples/shortlist.json', path)
    finally:
        node('runtime/scripts/entry.mjs', 'off')
    fragment = path.read_text(encoding='utf-8')
    # One static panel and no host state, so a fixed ID makes the release reproducible.
    panel_id = re.match(r'<section id="(iui-[0-9a-f-]{36})"', fragment).group(1)
    template = (ROOT / 'tools/preview.html').read_text(encoding='utf-8')
    return template.replace('<!-- PANEL -->', fragment.replace(panel_id, 'iui-preview')).encode()


def pack(work):
    work.mkdir(parents=True, exist_ok=False)
    # Limit packaging to runtime sources, command files and end-user documentation.
    files = {'Install.cmd':(ROOT / 'Install.cmd').read_bytes()}
    for name in ['iui.md', 'iui-0.3.1.txt', 'prompt.mjs', 'runtime-0.4.0.sha256.json']:
        files['desktop/' + name] = (ROOT / 'desktop' / name).read_bytes()
    with zipfile.ZipFile(ROOT / 'releases/intelligence-ui-0.4.0.zip') as old:
        manifest = {p[8:]:hashlib.sha256(old.read(p)).hexdigest()
                    for p in old.namelist() if p.startswith('runtime/')}
        if json.loads(files['desktop/runtime-0.4.0.sha256.json']) != manifest:
            raise ValueError('The rollback hashes do not match the original release.')
    for pattern in ['guide.md', 'scripts/*.mjs', 'references/*.md', 'assets/*.html',
                    'assets/*.js', 'assets/*.css', 'examples/*.json']:
        for path in (ROOT / 'runtime').glob(pattern):
            if path.is_symlink() or not path.resolve().is_relative_to(ROOT / 'runtime'):
                raise ValueError('Unexpected linked source')
            files[path.relative_to(ROOT).as_posix()] = path.read_bytes()
    demo = preview(work)
    (work / (STEM + '-preview.html')).write_bytes(demo)
    files['Preview.html'] = demo
    install = (ROOT / 'INSTALL.md').read_text(encoding='utf-8')
    files['INSTALL.md'] = install.replace('releases/' + STEM + '-preview.html', 'Preview.html').encode()
    output = work / (STEM + '.zip')
    with zipfile.ZipFile(output, 'x') as archive:
        for name, data in sorted(files.items()):
            info = zipfile.ZipInfo(name, date_time=(2026, 12, 26, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(output) as check:
        for name, data in files.items():
            if check.read(name) != data:
                raise ValueError('Archive verification failed for ' + name)
    print(output, len(files), 'files', output.stat().st_size, 'bytes')
    print('SHA256', hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Usage: python tools/package.py a-new-output-directory')
    pack(Path(sys.argv[1]).resolve())
