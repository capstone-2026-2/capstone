#!/usr/bin/env python3
import os
import json
from pathlib import Path
import re
import subprocess
import sys
import uuid


def build_arguments(arguments):
    result = []
    destination = None
    index = 0
    while index < len(arguments):
        value = arguments[index]
        if value in ('--output', '--progress'):
            index += 1
            if index >= len(arguments):
                raise ValueError('Missing builder option value.')
            if value == '--output':
                destination = arguments[index]
        elif value.startswith('--output='):
            destination = value.split('=', 1)[1]
        elif not value.startswith('--progress='):
            result.append(value)
        index += 1
    if destination != 'type=local,dest=/out':
        raise ValueError('Only the /out export directory is supported.')
    return result


def podman_build(arguments):
    command = ['podman', '--remote']
    arguments = build_arguments(arguments)
    dockerfile = Path(arguments[arguments.index('-f') + 1])
    dockerfile.write_text(re.sub(r'(?im)^(\s*COPY\s+)--link(?=\s)', r'\1', dockerfile.read_text()))
    info = json.loads(subprocess.check_output(command + ['info', '--format', 'json'], text=True))
    seccomp_profile = info.get('host', {}).get('security', {}).get('seccompProfilePath')
    if not isinstance(seccomp_profile, str) or not seccomp_profile.startswith('/'):
        raise ValueError('The remote Podman engine must provide an absolute seccomp profile path.')
    tag = 'localhost/workspace-preview-export:' + uuid.uuid4().hex
    container_id = None
    built = False
    try:
        subprocess.run(command + ['build', '--format=docker', '--cap-add=MKNOD', '--security-opt', 'seccomp=' + seccomp_profile, '-t', tag] + arguments, check=True)
        built = True
        container_id = subprocess.check_output(command + ['create', tag, '/bin/true'], text=True).strip()
        if not re.fullmatch('[a-f0-9]{64}', container_id):
            container_id = None
            raise ValueError('The export container ID is invalid.')
        Path('/out').mkdir(exist_ok=True)
        subprocess.run(command + ['cp', container_id + ':/.', '/out'], check=True)
    finally:
        try:
            if container_id:
                subprocess.run(command + ['rm', container_id], check=True)
        finally:
            if built:
                subprocess.run(command + ['image', 'rm', tag], check=True)


def main(arguments):
    if not arguments:
        raise ValueError('A builder operation is required.')
    engine = os.environ.get('PREVIEW_BUILDER')
    if engine == 'docker':
        os.execvp('docker', ['docker'] + arguments)
    if engine != 'podman':
        raise ValueError('Unsupported container engine.')
    operation, *options = arguments
    if operation == 'buildx':
        return 1
    if operation == 'build':
        podman_build(options)
        return 0
    if operation == 'save':
        options = [value for value in options if not value.startswith('--platform=')]
        options = ['--format=docker-archive'] + options
    if operation not in ('image', 'pull', 'save'):
        raise ValueError('Unsupported builder operation.')
    os.execvp('podman', ['podman', '--remote', operation] + options)


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode)
    except (OSError, ValueError) as error:
        sys.exit(str(error))
