import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import time


root = Path('/workspace')
exchange = Path('/exchange')


def checked_path(value, write=False):
    path = Path(value) if str(value).startswith('/') else root / 'work' / value
    resolved = path.resolve()
    boundary = root / 'work' if write else root
    if not resolved.is_relative_to(boundary) or resolved == boundary:
        raise ValueError('Specify a file inside the work folder.')
    return resolved


def installed(path):
    return path.name in ('node_modules', '__pycache__') or (path / 'pyvenv.cfg').is_file()


def walk():
    for directory, folders, names in os.walk(root):
        folders[:] = [name for name in folders if not installed(Path(directory, name))]
        for name in folders + names:
            yield Path(directory, name)


def snapshot():
    files = []
    size = 0
    for path in walk():
        if path.is_symlink():
            raise ValueError('Symbolic links cannot be saved.')
        if not path.is_file():
            continue
        if path.stat().st_size > 32 * 1024 * 1024:
            raise ValueError('A single file must be 32 MiB or smaller.')
        data = path.read_bytes()
        size += len(data)
        if len(data) > 32 * 1024 * 1024 or size > 64 * 1024 * 1024 or len(files) >= 1024:
            raise ValueError('The size or count of the work files exceeds the limit.')
        files.append({'path': str(path), 'data': base64.b64encode(data).decode(), 'mtimeMs': path.stat().st_mtime * 1000})
    return files


def command(request):
    name = request['name']
    args = request['args']
    if name == 'bash':
        script = args['command']
    elif name == 'read':
        path = checked_path(args['path'])
        script = 'python3 -c ' + quote('from pathlib import Path; print(Path(' + repr(str(path)) + ').read_text())')
    elif name == 'write':
        path = checked_path(args['path'], True)
        script = 'python3 -c ' + quote('from pathlib import Path; p=Path(' + repr(str(path)) + '); p.parent.mkdir(parents=True, exist_ok=True); p.write_text(' + repr(args['content']) + ')')
    elif name == 'edit':
        path = checked_path(args['path'], True)
        script = 'python3 -c ' + quote('from pathlib import Path; p=Path(' + repr(str(path)) + '); t=p.read_text(); a=' + repr(args['oldText']) + '; assert t.count(a)==1, "Exactly one match of the original text is required."; p.write_text(t.replace(a,' + repr(args['newText']) + ',1))')
    elif name in ('mark_final_result', 'register_skill'):
        path = checked_path(args['path'] if name == 'mark_final_result' else args['directory'])
        if not path.exists():
            raise ValueError('File or folder not found.')
        return 'File verified.', False
    else:
        raise ValueError('Unsupported tool.')
    with open('/tmp/preview-output', 'w+b') as output:
        process = subprocess.Popen(['/bin/sh', '-c', script], cwd='/workspace/work', stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT, user=1000, group=1000, extra_groups=[], start_new_session=True, env=environment)
        start = time.monotonic()
        try:
            while process.poll() is None:
                if time.monotonic() - start > 300 or output.tell() > 512 * 1024:
                    raise TimeoutError('The command time or output size exceeds the limit.')
                time.sleep(0.05)
        finally:
            try:
                os.killpg(process.pid, 9)
            except ProcessLookupError:
                pass
            process.wait()
        output.seek(0)
        return output.read(512 * 1024).decode(errors='replace'), process.returncode != 0


home = '/home/node'
environment = {
    **os.environ,
    'HOME': home,
    'PATH': home + '/.venv/bin:' + home + '/.local/bin:' + os.environ.get('PATH', '/usr/local/bin:/usr/bin:/bin'),
    'VIRTUAL_ENV': home + '/.venv',
    'PIP_DISABLE_PIP_VERSION_CHECK': '1',
    'PIP_BREAK_SYSTEM_PACKAGES': '1',
    'NPM_CONFIG_PREFIX': home + '/.local',
    'NPM_CONFIG_UPDATE_NOTIFIER': 'false',
    'NPM_CONFIG_FUND': 'false',
    'NPM_CONFIG_AUDIT': 'false',
}
if 'SSL_CERT_FILE' in os.environ:
    environment['PIP_CERT'] = os.environ['SSL_CERT_FILE']


def quote(value):
    import shlex
    return shlex.quote(value)


def restore(files):
    for file in files:
        path = checked_path(file['path'])
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(base64.b64decode(file['data'], validate=True))


def protect(paths):
    for path in paths:
        writable = path.is_relative_to(root / 'work')
        os.chmod(path, (0o755 if path.is_dir() else 0o644))
        if writable:
            os.chown(path, 1000, 1000)


def sync(files):
    folders = [root / name for name in ('common', 'project', 'skills')]
    for file in files:
        if not any(checked_path(file['path']).is_relative_to(folder) for folder in folders):
            raise ValueError('This path cannot be synced.')
    for folder in folders:
        shutil.rmtree(folder, ignore_errors=True)
    restore(files)
    protect([path for folder in folders if folder.exists() for path in (folder, *folder.rglob('*'))])
    return 'Files synced.', False


os.umask(0o077)
while not (exchange / 'initial.json').exists():
    time.sleep(0.1)
restore(json.loads((exchange / 'initial.json').read_text()))
protect(root.rglob('*'))
os.chmod(root, 0o755)
os.chmod(root / 'work', 0o755)
os.chown(root / 'work', 1000, 1000)
(exchange / 'ready').write_text('ready')
while True:
    request_path = exchange / 'request.json'
    text = request_path.read_text()
    if not text:
        time.sleep(0.1)
        continue
    request = json.loads(text)
    request_path.write_text('')
    try:
        output, is_error = sync(request['sync']) if 'sync' in request else command(request)
    except Exception as error:
        output, is_error = str(error), True
    try:
        result = {'id': request['id'], 'output': output, 'isError': is_error, 'files': snapshot()}
    except Exception as error:
        result = {'id': request['id'], 'error': str(error)}
    (exchange / 'response.json').write_text(json.dumps(result))
