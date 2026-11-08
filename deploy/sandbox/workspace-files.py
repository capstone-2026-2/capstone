import base64
import json
import os
import stat
import sys
import uuid

ROOT = "/workspace"
DIRECTORY = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW


def components(path):
    if path == ROOT:
        return []
    if not path.startswith(ROOT + "/"):
        raise ValueError("Path is outside the workspace")
    parts = path[len(ROOT) + 1:].split("/")
    if any(part in ("", ".", "..") or "\\" in part or "\0" in part for part in parts):
        raise ValueError("Invalid path")
    return parts


def open_directory(parts):
    descriptor = os.open(ROOT, DIRECTORY)
    try:
        for part in parts:
            child = os.open(part, DIRECTORY, dir_fd=descriptor)
            os.close(descriptor)
            descriptor = child
        return descriptor
    except BaseException:
        os.close(descriptor)
        raise


def list_files(parts):
    directory = open_directory(parts)
    try:
        names = os.listdir(directory)
        if len(names) > 2000:
            raise ValueError("A directory may contain at most 2000 entries")
        entries = []
        for name in names:
            try:
                info = os.stat(name, dir_fd=directory, follow_symlinks=False)
            except FileNotFoundError:
                continue
            kind = "symlink" if stat.S_ISLNK(info.st_mode) else "directory" if stat.S_ISDIR(info.st_mode) else "file" if stat.S_ISREG(info.st_mode) else None
            if kind:
                entries.append({"name": name, "path": "/".join(parts + [name]), "kind": kind, "size": info.st_size, "mtimeMs": info.st_mtime_ns // 1_000_000})
        return {"entries": entries}
    finally:
        os.close(directory)


def read_file(parts, limit):
    if not parts:
        raise ValueError("A regular file is required")
    directory = open_directory(parts[:-1])
    try:
        descriptor = os.open(parts[-1], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory)
        with os.fdopen(descriptor, "rb") as source:
            info = os.fstat(source.fileno())
            if not stat.S_ISREG(info.st_mode):
                raise ValueError("A regular file is required")
            if info.st_size > limit:
                raise ValueError("File exceeds the size limit")
            content = source.read(limit + 1)
            if len(content) > limit:
                raise ValueError("File exceeds the size limit")
            return {"data": base64.b64encode(content).decode("ascii")}
    finally:
        os.close(directory)


def upload_file(parts, source_path, limit, replace=False):
    if not parts:
        raise ValueError("A file name is required")
    directory = open_directory(parts[:-1])
    temporary_name = ".upload-" + uuid.uuid4().hex
    try:
        descriptor = os.open(temporary_name, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o644, dir_fd=directory)
        source_descriptor = os.open(source_path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(descriptor, "wb") as target, os.fdopen(source_descriptor, "rb") as source:
            if not stat.S_ISREG(os.fstat(source.fileno()).st_mode):
                raise ValueError("A regular upload file is required")
            size = 0
            while True:
                chunk = source.read(256 * 1024)
                if not chunk:
                    break
                size += len(chunk)
                if size > limit:
                    raise ValueError("Upload exceeds the size limit")
                target.write(chunk)
            target.flush()
            os.fsync(target.fileno())
        if replace:
            os.replace(temporary_name, parts[-1], src_dir_fd=directory, dst_dir_fd=directory)
        else:
            os.link(temporary_name, parts[-1], src_dir_fd=directory, dst_dir_fd=directory, follow_symlinks=False)
        os.fsync(directory)
        return {"ok": True}
    finally:
        try:
            os.unlink(temporary_name, dir_fd=directory)
        except FileNotFoundError:
            pass
        os.close(directory)


def main():
    operation = sys.argv[1]
    parts = components(sys.argv[2])
    if operation == "list":
        result = list_files(parts)
    elif operation == "read":
        result = read_file(parts, int(sys.argv[3]))
    elif operation == "upload":
        if not parts or parts[0] != "work":
            raise ValueError("Upload into /workspace/work")
        result = upload_file(parts, sys.argv[3], int(sys.argv[4]))
    elif operation == "prepare-library":
        if parts:
            raise ValueError("Invalid library root")
        for path in (["common"], ["project"], ["work"], ["work", "results"], ["work", "tmp"]):
            parent = open_directory(path[:-1])
            try:
                try:
                    os.mkdir(path[-1], 0o755, dir_fd=parent)
                except FileExistsError:
                    pass
                child = os.open(path[-1], DIRECTORY, dir_fd=parent)
                os.close(child)
            finally:
                os.close(parent)
        result = {"ok": True}
    elif operation == "install-skill":
        if len(parts) < 4 or parts[0] != "skills":
            raise ValueError("Invalid skill file")
        for index in range(1, len(parts)):
            parent = open_directory(parts[:index - 1])
            try:
                try:
                    os.mkdir(parts[index - 1], 0o755, dir_fd=parent)
                except FileExistsError:
                    pass
                child = os.open(parts[index - 1], DIRECTORY, dir_fd=parent)
                os.close(child)
            finally:
                os.close(parent)
        result = upload_file(parts, sys.argv[3], int(sys.argv[4]), replace=True)
    elif operation in ("install-library", "remove-library"):
        if len(parts) != 2 or parts[0] not in ("common", "project"):
            raise ValueError("Invalid library file")
        if operation == "install-library":
            result = upload_file(parts, sys.argv[3], int(sys.argv[4]), replace=True)
        else:
            directory = open_directory(parts[:-1])
            try:
                try:
                    os.unlink(parts[-1], dir_fd=directory)
                    os.fsync(directory)
                except FileNotFoundError:
                    pass
                result = {"ok": True}
            finally:
                os.close(directory)
    else:
        raise ValueError("Unknown operation")
    print(json.dumps(result, ensure_ascii=True))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        print(type(error).__name__, file=sys.stderr)
        sys.exit(1)
