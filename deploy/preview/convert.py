import os
import subprocess
import sys


engine = os.environ.get('PREVIEW_BUILDER')
if engine not in ('docker', 'podman') or len(sys.argv) != 2:
    sys.exit('Specify PREVIEW_BUILDER and the source image.')
arguments = ['c2w', '--to-js', '--builder', '/usr/local/bin/preview-builder']
# Guest RAM in MiB. The QEMU WASM heap is fixed at 3 GiB and also holds a 500 MiB code cache.
arguments += ['--build-arg', 'VM_MEMORY_SIZE_MB=512']
# Guest CPUs. QEMU Wasm runs each one on its own host thread (MTTCG).
arguments += ['--build-arg', 'VM_CORE_NUMS=4']
if engine == 'podman':
    arguments += ['--legacy', '--target-arch=', '--build-arg', 'TARGETARCH=amd64', '--build-arg', 'TARGETPLATFORM=linux/amd64']
arguments += [sys.argv[1], '/out/']
sys.exit(subprocess.call(arguments))
