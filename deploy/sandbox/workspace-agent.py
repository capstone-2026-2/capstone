import ctypes
import os
import platform
import sys


def restrict_filesystem(writable=("/workspace/work", "/home/sandbox", "/tmp")):
    if platform.machine() not in ("x86_64", "aarch64"):
        raise RuntimeError("Unsupported Landlock architecture")
    libc = ctypes.CDLL(None, use_errno=True)

    def checked(result):
        if result < 0:
            raise OSError(ctypes.get_errno(), "Landlock failed")
        return result

    abi = checked(libc.syscall(444, 0, 0, 1))
    if abi < 3:
        raise RuntimeError("Landlock ABI 3 or newer is required")
    rights = (1 << 15) - 1
    read = (1 << 0) | (1 << 2) | (1 << 3)
    ruleset_attr = ctypes.c_uint64(rights)
    ruleset = checked(libc.syscall(444, ctypes.byref(ruleset_attr), 8, 0))

    class PathRule(ctypes.Structure):
        _pack_ = 1
        _fields_ = [("allowed_access", ctypes.c_uint64), ("parent_fd", ctypes.c_int32)]

    def allow(path, access):
        descriptor = os.open(path, os.O_PATH | os.O_NOFOLLOW)
        try:
            rule = PathRule(access, descriptor)
            checked(libc.syscall(445, ruleset, 1, ctypes.byref(rule), 0))
        finally:
            os.close(descriptor)

    try:
        allow("/", read)
        for path in writable:
            allow(path, rights)
        allow("/dev/null", (1 << 1) | (1 << 2) | (1 << 14))
        checked(libc.prctl(38, 1, 0, 0, 0))
        checked(libc.syscall(446, ruleset, 0))
    finally:
        os.close(ruleset)


def main():
    try:
        restrict_filesystem()
        os.execv("/usr/local/bin/pi-env", ["pi-env", *sys.argv[1:]])
    except (OSError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
