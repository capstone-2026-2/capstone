"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // node_modules/.pnpm/@bjorn3+browser_wasi_shim@0.2.21/node_modules/@bjorn3/browser_wasi_shim/dist/wasi_defs.js
  var wasi_defs_exports = {};
  __export(wasi_defs_exports, {
    ADVICE_DONTNEED: () => ADVICE_DONTNEED,
    ADVICE_NOREUSE: () => ADVICE_NOREUSE,
    ADVICE_NORMAL: () => ADVICE_NORMAL,
    ADVICE_RANDOM: () => ADVICE_RANDOM,
    ADVICE_SEQUENTIAL: () => ADVICE_SEQUENTIAL,
    ADVICE_WILLNEED: () => ADVICE_WILLNEED,
    CLOCKID_MONOTONIC: () => CLOCKID_MONOTONIC,
    CLOCKID_PROCESS_CPUTIME_ID: () => CLOCKID_PROCESS_CPUTIME_ID,
    CLOCKID_REALTIME: () => CLOCKID_REALTIME,
    CLOCKID_THREAD_CPUTIME_ID: () => CLOCKID_THREAD_CPUTIME_ID,
    Ciovec: () => Ciovec,
    Dirent: () => Dirent,
    ERRNO_2BIG: () => ERRNO_2BIG,
    ERRNO_ACCES: () => ERRNO_ACCES,
    ERRNO_ADDRINUSE: () => ERRNO_ADDRINUSE,
    ERRNO_ADDRNOTAVAIL: () => ERRNO_ADDRNOTAVAIL,
    ERRNO_AFNOSUPPORT: () => ERRNO_AFNOSUPPORT,
    ERRNO_AGAIN: () => ERRNO_AGAIN,
    ERRNO_ALREADY: () => ERRNO_ALREADY,
    ERRNO_BADF: () => ERRNO_BADF,
    ERRNO_BADMSG: () => ERRNO_BADMSG,
    ERRNO_BUSY: () => ERRNO_BUSY,
    ERRNO_CANCELED: () => ERRNO_CANCELED,
    ERRNO_CHILD: () => ERRNO_CHILD,
    ERRNO_CONNABORTED: () => ERRNO_CONNABORTED,
    ERRNO_CONNREFUSED: () => ERRNO_CONNREFUSED,
    ERRNO_CONNRESET: () => ERRNO_CONNRESET,
    ERRNO_DEADLK: () => ERRNO_DEADLK,
    ERRNO_DESTADDRREQ: () => ERRNO_DESTADDRREQ,
    ERRNO_DOM: () => ERRNO_DOM,
    ERRNO_DQUOT: () => ERRNO_DQUOT,
    ERRNO_EXIST: () => ERRNO_EXIST,
    ERRNO_FAULT: () => ERRNO_FAULT,
    ERRNO_FBIG: () => ERRNO_FBIG,
    ERRNO_HOSTUNREACH: () => ERRNO_HOSTUNREACH,
    ERRNO_IDRM: () => ERRNO_IDRM,
    ERRNO_ILSEQ: () => ERRNO_ILSEQ,
    ERRNO_INPROGRESS: () => ERRNO_INPROGRESS,
    ERRNO_INTR: () => ERRNO_INTR,
    ERRNO_INVAL: () => ERRNO_INVAL,
    ERRNO_IO: () => ERRNO_IO,
    ERRNO_ISCONN: () => ERRNO_ISCONN,
    ERRNO_ISDIR: () => ERRNO_ISDIR,
    ERRNO_LOOP: () => ERRNO_LOOP,
    ERRNO_MFILE: () => ERRNO_MFILE,
    ERRNO_MLINK: () => ERRNO_MLINK,
    ERRNO_MSGSIZE: () => ERRNO_MSGSIZE,
    ERRNO_MULTIHOP: () => ERRNO_MULTIHOP,
    ERRNO_NAMETOOLONG: () => ERRNO_NAMETOOLONG,
    ERRNO_NETDOWN: () => ERRNO_NETDOWN,
    ERRNO_NETRESET: () => ERRNO_NETRESET,
    ERRNO_NETUNREACH: () => ERRNO_NETUNREACH,
    ERRNO_NFILE: () => ERRNO_NFILE,
    ERRNO_NOBUFS: () => ERRNO_NOBUFS,
    ERRNO_NODEV: () => ERRNO_NODEV,
    ERRNO_NOENT: () => ERRNO_NOENT,
    ERRNO_NOEXEC: () => ERRNO_NOEXEC,
    ERRNO_NOLCK: () => ERRNO_NOLCK,
    ERRNO_NOLINK: () => ERRNO_NOLINK,
    ERRNO_NOMEM: () => ERRNO_NOMEM,
    ERRNO_NOMSG: () => ERRNO_NOMSG,
    ERRNO_NOPROTOOPT: () => ERRNO_NOPROTOOPT,
    ERRNO_NOSPC: () => ERRNO_NOSPC,
    ERRNO_NOSYS: () => ERRNO_NOSYS,
    ERRNO_NOTCAPABLE: () => ERRNO_NOTCAPABLE,
    ERRNO_NOTCONN: () => ERRNO_NOTCONN,
    ERRNO_NOTDIR: () => ERRNO_NOTDIR,
    ERRNO_NOTEMPTY: () => ERRNO_NOTEMPTY,
    ERRNO_NOTRECOVERABLE: () => ERRNO_NOTRECOVERABLE,
    ERRNO_NOTSOCK: () => ERRNO_NOTSOCK,
    ERRNO_NOTSUP: () => ERRNO_NOTSUP,
    ERRNO_NOTTY: () => ERRNO_NOTTY,
    ERRNO_NXIO: () => ERRNO_NXIO,
    ERRNO_OVERFLOW: () => ERRNO_OVERFLOW,
    ERRNO_OWNERDEAD: () => ERRNO_OWNERDEAD,
    ERRNO_PERM: () => ERRNO_PERM,
    ERRNO_PIPE: () => ERRNO_PIPE,
    ERRNO_PROTO: () => ERRNO_PROTO,
    ERRNO_PROTONOSUPPORT: () => ERRNO_PROTONOSUPPORT,
    ERRNO_PROTOTYPE: () => ERRNO_PROTOTYPE,
    ERRNO_RANGE: () => ERRNO_RANGE,
    ERRNO_ROFS: () => ERRNO_ROFS,
    ERRNO_SPIPE: () => ERRNO_SPIPE,
    ERRNO_SRCH: () => ERRNO_SRCH,
    ERRNO_STALE: () => ERRNO_STALE,
    ERRNO_SUCCESS: () => ERRNO_SUCCESS,
    ERRNO_TIMEDOUT: () => ERRNO_TIMEDOUT,
    ERRNO_TXTBSY: () => ERRNO_TXTBSY,
    ERRNO_XDEV: () => ERRNO_XDEV,
    EVENTRWFLAGS_FD_READWRITE_HANGUP: () => EVENTRWFLAGS_FD_READWRITE_HANGUP,
    EVENTTYPE_CLOCK: () => EVENTTYPE_CLOCK,
    EVENTTYPE_FD_READ: () => EVENTTYPE_FD_READ,
    EVENTTYPE_FD_WRITE: () => EVENTTYPE_FD_WRITE,
    FDFLAGS_APPEND: () => FDFLAGS_APPEND,
    FDFLAGS_DSYNC: () => FDFLAGS_DSYNC,
    FDFLAGS_NONBLOCK: () => FDFLAGS_NONBLOCK,
    FDFLAGS_RSYNC: () => FDFLAGS_RSYNC,
    FDFLAGS_SYNC: () => FDFLAGS_SYNC,
    FD_STDERR: () => FD_STDERR,
    FD_STDIN: () => FD_STDIN,
    FD_STDOUT: () => FD_STDOUT,
    FILETYPE_BLOCK_DEVICE: () => FILETYPE_BLOCK_DEVICE,
    FILETYPE_CHARACTER_DEVICE: () => FILETYPE_CHARACTER_DEVICE,
    FILETYPE_DIRECTORY: () => FILETYPE_DIRECTORY,
    FILETYPE_REGULAR_FILE: () => FILETYPE_REGULAR_FILE,
    FILETYPE_SOCKET_DGRAM: () => FILETYPE_SOCKET_DGRAM,
    FILETYPE_SOCKET_STREAM: () => FILETYPE_SOCKET_STREAM,
    FILETYPE_SYMBOLIC_LINK: () => FILETYPE_SYMBOLIC_LINK,
    FILETYPE_UNKNOWN: () => FILETYPE_UNKNOWN,
    FSTFLAGS_ATIM: () => FSTFLAGS_ATIM,
    FSTFLAGS_ATIM_NOW: () => FSTFLAGS_ATIM_NOW,
    FSTFLAGS_MTIM: () => FSTFLAGS_MTIM,
    FSTFLAGS_MTIM_NOW: () => FSTFLAGS_MTIM_NOW,
    Fdstat: () => Fdstat,
    Filestat: () => Filestat,
    Iovec: () => Iovec,
    OFLAGS_CREAT: () => OFLAGS_CREAT,
    OFLAGS_DIRECTORY: () => OFLAGS_DIRECTORY,
    OFLAGS_EXCL: () => OFLAGS_EXCL,
    OFLAGS_TRUNC: () => OFLAGS_TRUNC,
    PREOPENTYPE_DIR: () => PREOPENTYPE_DIR,
    Prestat: () => Prestat,
    PrestatDir: () => PrestatDir,
    RIFLAGS_RECV_PEEK: () => RIFLAGS_RECV_PEEK,
    RIFLAGS_RECV_WAITALL: () => RIFLAGS_RECV_WAITALL,
    RIGHTS_FD_ADVISE: () => RIGHTS_FD_ADVISE,
    RIGHTS_FD_ALLOCATE: () => RIGHTS_FD_ALLOCATE,
    RIGHTS_FD_DATASYNC: () => RIGHTS_FD_DATASYNC,
    RIGHTS_FD_FDSTAT_SET_FLAGS: () => RIGHTS_FD_FDSTAT_SET_FLAGS,
    RIGHTS_FD_FILESTAT_GET: () => RIGHTS_FD_FILESTAT_GET,
    RIGHTS_FD_FILESTAT_SET_SIZE: () => RIGHTS_FD_FILESTAT_SET_SIZE,
    RIGHTS_FD_FILESTAT_SET_TIMES: () => RIGHTS_FD_FILESTAT_SET_TIMES,
    RIGHTS_FD_READ: () => RIGHTS_FD_READ,
    RIGHTS_FD_READDIR: () => RIGHTS_FD_READDIR,
    RIGHTS_FD_SEEK: () => RIGHTS_FD_SEEK,
    RIGHTS_FD_SYNC: () => RIGHTS_FD_SYNC,
    RIGHTS_FD_TELL: () => RIGHTS_FD_TELL,
    RIGHTS_FD_WRITE: () => RIGHTS_FD_WRITE,
    RIGHTS_PATH_CREATE_DIRECTORY: () => RIGHTS_PATH_CREATE_DIRECTORY,
    RIGHTS_PATH_CREATE_FILE: () => RIGHTS_PATH_CREATE_FILE,
    RIGHTS_PATH_FILESTAT_GET: () => RIGHTS_PATH_FILESTAT_GET,
    RIGHTS_PATH_FILESTAT_SET_SIZE: () => RIGHTS_PATH_FILESTAT_SET_SIZE,
    RIGHTS_PATH_FILESTAT_SET_TIMES: () => RIGHTS_PATH_FILESTAT_SET_TIMES,
    RIGHTS_PATH_LINK_SOURCE: () => RIGHTS_PATH_LINK_SOURCE,
    RIGHTS_PATH_LINK_TARGET: () => RIGHTS_PATH_LINK_TARGET,
    RIGHTS_PATH_OPEN: () => RIGHTS_PATH_OPEN,
    RIGHTS_PATH_READLINK: () => RIGHTS_PATH_READLINK,
    RIGHTS_PATH_REMOVE_DIRECTORY: () => RIGHTS_PATH_REMOVE_DIRECTORY,
    RIGHTS_PATH_RENAME_SOURCE: () => RIGHTS_PATH_RENAME_SOURCE,
    RIGHTS_PATH_RENAME_TARGET: () => RIGHTS_PATH_RENAME_TARGET,
    RIGHTS_PATH_SYMLINK: () => RIGHTS_PATH_SYMLINK,
    RIGHTS_PATH_UNLINK_FILE: () => RIGHTS_PATH_UNLINK_FILE,
    RIGHTS_POLL_FD_READWRITE: () => RIGHTS_POLL_FD_READWRITE,
    RIGHTS_SOCK_SHUTDOWN: () => RIGHTS_SOCK_SHUTDOWN,
    ROFLAGS_RECV_DATA_TRUNCATED: () => ROFLAGS_RECV_DATA_TRUNCATED,
    SDFLAGS_RD: () => SDFLAGS_RD,
    SDFLAGS_WR: () => SDFLAGS_WR,
    SIGNAL_ABRT: () => SIGNAL_ABRT,
    SIGNAL_ALRM: () => SIGNAL_ALRM,
    SIGNAL_BUS: () => SIGNAL_BUS,
    SIGNAL_CHLD: () => SIGNAL_CHLD,
    SIGNAL_CONT: () => SIGNAL_CONT,
    SIGNAL_FPE: () => SIGNAL_FPE,
    SIGNAL_HUP: () => SIGNAL_HUP,
    SIGNAL_ILL: () => SIGNAL_ILL,
    SIGNAL_INT: () => SIGNAL_INT,
    SIGNAL_KILL: () => SIGNAL_KILL,
    SIGNAL_NONE: () => SIGNAL_NONE,
    SIGNAL_PIPE: () => SIGNAL_PIPE,
    SIGNAL_POLL: () => SIGNAL_POLL,
    SIGNAL_PROF: () => SIGNAL_PROF,
    SIGNAL_PWR: () => SIGNAL_PWR,
    SIGNAL_QUIT: () => SIGNAL_QUIT,
    SIGNAL_SEGV: () => SIGNAL_SEGV,
    SIGNAL_STOP: () => SIGNAL_STOP,
    SIGNAL_SYS: () => SIGNAL_SYS,
    SIGNAL_TERM: () => SIGNAL_TERM,
    SIGNAL_TRAP: () => SIGNAL_TRAP,
    SIGNAL_TSTP: () => SIGNAL_TSTP,
    SIGNAL_TTIN: () => SIGNAL_TTIN,
    SIGNAL_TTOU: () => SIGNAL_TTOU,
    SIGNAL_URG: () => SIGNAL_URG,
    SIGNAL_USR1: () => SIGNAL_USR1,
    SIGNAL_USR2: () => SIGNAL_USR2,
    SIGNAL_VTALRM: () => SIGNAL_VTALRM,
    SIGNAL_WINCH: () => SIGNAL_WINCH,
    SIGNAL_XCPU: () => SIGNAL_XCPU,
    SIGNAL_XFSZ: () => SIGNAL_XFSZ,
    SUBCLOCKFLAGS_SUBSCRIPTION_CLOCK_ABSTIME: () => SUBCLOCKFLAGS_SUBSCRIPTION_CLOCK_ABSTIME,
    WHENCE_CUR: () => WHENCE_CUR,
    WHENCE_END: () => WHENCE_END,
    WHENCE_SET: () => WHENCE_SET
  });
  var FD_STDIN = 0;
  var FD_STDOUT = 1;
  var FD_STDERR = 2;
  var CLOCKID_REALTIME = 0;
  var CLOCKID_MONOTONIC = 1;
  var CLOCKID_PROCESS_CPUTIME_ID = 2;
  var CLOCKID_THREAD_CPUTIME_ID = 3;
  var ERRNO_SUCCESS = 0;
  var ERRNO_2BIG = 1;
  var ERRNO_ACCES = 2;
  var ERRNO_ADDRINUSE = 3;
  var ERRNO_ADDRNOTAVAIL = 4;
  var ERRNO_AFNOSUPPORT = 5;
  var ERRNO_AGAIN = 6;
  var ERRNO_ALREADY = 7;
  var ERRNO_BADF = 8;
  var ERRNO_BADMSG = 9;
  var ERRNO_BUSY = 10;
  var ERRNO_CANCELED = 11;
  var ERRNO_CHILD = 12;
  var ERRNO_CONNABORTED = 13;
  var ERRNO_CONNREFUSED = 14;
  var ERRNO_CONNRESET = 15;
  var ERRNO_DEADLK = 16;
  var ERRNO_DESTADDRREQ = 17;
  var ERRNO_DOM = 18;
  var ERRNO_DQUOT = 19;
  var ERRNO_EXIST = 20;
  var ERRNO_FAULT = 21;
  var ERRNO_FBIG = 22;
  var ERRNO_HOSTUNREACH = 23;
  var ERRNO_IDRM = 24;
  var ERRNO_ILSEQ = 25;
  var ERRNO_INPROGRESS = 26;
  var ERRNO_INTR = 27;
  var ERRNO_INVAL = 28;
  var ERRNO_IO = 29;
  var ERRNO_ISCONN = 30;
  var ERRNO_ISDIR = 31;
  var ERRNO_LOOP = 32;
  var ERRNO_MFILE = 33;
  var ERRNO_MLINK = 34;
  var ERRNO_MSGSIZE = 35;
  var ERRNO_MULTIHOP = 36;
  var ERRNO_NAMETOOLONG = 37;
  var ERRNO_NETDOWN = 38;
  var ERRNO_NETRESET = 39;
  var ERRNO_NETUNREACH = 40;
  var ERRNO_NFILE = 41;
  var ERRNO_NOBUFS = 42;
  var ERRNO_NODEV = 43;
  var ERRNO_NOENT = 44;
  var ERRNO_NOEXEC = 45;
  var ERRNO_NOLCK = 46;
  var ERRNO_NOLINK = 47;
  var ERRNO_NOMEM = 48;
  var ERRNO_NOMSG = 49;
  var ERRNO_NOPROTOOPT = 50;
  var ERRNO_NOSPC = 51;
  var ERRNO_NOSYS = 52;
  var ERRNO_NOTCONN = 53;
  var ERRNO_NOTDIR = 54;
  var ERRNO_NOTEMPTY = 55;
  var ERRNO_NOTRECOVERABLE = 56;
  var ERRNO_NOTSOCK = 57;
  var ERRNO_NOTSUP = 58;
  var ERRNO_NOTTY = 59;
  var ERRNO_NXIO = 60;
  var ERRNO_OVERFLOW = 61;
  var ERRNO_OWNERDEAD = 62;
  var ERRNO_PERM = 63;
  var ERRNO_PIPE = 64;
  var ERRNO_PROTO = 65;
  var ERRNO_PROTONOSUPPORT = 66;
  var ERRNO_PROTOTYPE = 67;
  var ERRNO_RANGE = 68;
  var ERRNO_ROFS = 69;
  var ERRNO_SPIPE = 70;
  var ERRNO_SRCH = 71;
  var ERRNO_STALE = 72;
  var ERRNO_TIMEDOUT = 73;
  var ERRNO_TXTBSY = 74;
  var ERRNO_XDEV = 75;
  var ERRNO_NOTCAPABLE = 76;
  var RIGHTS_FD_DATASYNC = 1 << 0;
  var RIGHTS_FD_READ = 1 << 1;
  var RIGHTS_FD_SEEK = 1 << 2;
  var RIGHTS_FD_FDSTAT_SET_FLAGS = 1 << 3;
  var RIGHTS_FD_SYNC = 1 << 4;
  var RIGHTS_FD_TELL = 1 << 5;
  var RIGHTS_FD_WRITE = 1 << 6;
  var RIGHTS_FD_ADVISE = 1 << 7;
  var RIGHTS_FD_ALLOCATE = 1 << 8;
  var RIGHTS_PATH_CREATE_DIRECTORY = 1 << 9;
  var RIGHTS_PATH_CREATE_FILE = 1 << 10;
  var RIGHTS_PATH_LINK_SOURCE = 1 << 11;
  var RIGHTS_PATH_LINK_TARGET = 1 << 12;
  var RIGHTS_PATH_OPEN = 1 << 13;
  var RIGHTS_FD_READDIR = 1 << 14;
  var RIGHTS_PATH_READLINK = 1 << 15;
  var RIGHTS_PATH_RENAME_SOURCE = 1 << 16;
  var RIGHTS_PATH_RENAME_TARGET = 1 << 17;
  var RIGHTS_PATH_FILESTAT_GET = 1 << 18;
  var RIGHTS_PATH_FILESTAT_SET_SIZE = 1 << 19;
  var RIGHTS_PATH_FILESTAT_SET_TIMES = 1 << 20;
  var RIGHTS_FD_FILESTAT_GET = 1 << 21;
  var RIGHTS_FD_FILESTAT_SET_SIZE = 1 << 22;
  var RIGHTS_FD_FILESTAT_SET_TIMES = 1 << 23;
  var RIGHTS_PATH_SYMLINK = 1 << 24;
  var RIGHTS_PATH_REMOVE_DIRECTORY = 1 << 25;
  var RIGHTS_PATH_UNLINK_FILE = 1 << 26;
  var RIGHTS_POLL_FD_READWRITE = 1 << 27;
  var RIGHTS_SOCK_SHUTDOWN = 1 << 28;
  var Iovec = class _Iovec {
    static read_bytes(view, ptr) {
      const iovec = new _Iovec();
      iovec.buf = view.getUint32(ptr, true);
      iovec.buf_len = view.getUint32(ptr + 4, true);
      return iovec;
    }
    static read_bytes_array(view, ptr, len) {
      const iovecs = [];
      for (let i = 0; i < len; i++) {
        iovecs.push(_Iovec.read_bytes(view, ptr + 8 * i));
      }
      return iovecs;
    }
  };
  var Ciovec = class _Ciovec {
    static read_bytes(view, ptr) {
      const iovec = new _Ciovec();
      iovec.buf = view.getUint32(ptr, true);
      iovec.buf_len = view.getUint32(ptr + 4, true);
      return iovec;
    }
    static read_bytes_array(view, ptr, len) {
      const iovecs = [];
      for (let i = 0; i < len; i++) {
        iovecs.push(_Ciovec.read_bytes(view, ptr + 8 * i));
      }
      return iovecs;
    }
  };
  var WHENCE_SET = 0;
  var WHENCE_CUR = 1;
  var WHENCE_END = 2;
  var FILETYPE_UNKNOWN = 0;
  var FILETYPE_BLOCK_DEVICE = 1;
  var FILETYPE_CHARACTER_DEVICE = 2;
  var FILETYPE_DIRECTORY = 3;
  var FILETYPE_REGULAR_FILE = 4;
  var FILETYPE_SOCKET_DGRAM = 5;
  var FILETYPE_SOCKET_STREAM = 6;
  var FILETYPE_SYMBOLIC_LINK = 7;
  var Dirent = class {
    head_length() {
      return 24;
    }
    name_length() {
      return this.dir_name.byteLength;
    }
    write_head_bytes(view, ptr) {
      view.setBigUint64(ptr, this.d_next, true);
      view.setBigUint64(ptr + 8, this.d_ino, true);
      view.setUint32(ptr + 16, this.dir_name.length, true);
      view.setUint8(ptr + 20, this.d_type);
    }
    write_name_bytes(view8, ptr, buf_len) {
      view8.set(this.dir_name.slice(0, Math.min(this.dir_name.byteLength, buf_len)), ptr);
    }
    constructor(next_cookie, name, type) {
      this.d_ino = 1n;
      const encoded_name = new TextEncoder().encode(name);
      this.d_next = next_cookie;
      this.d_namlen = encoded_name.byteLength;
      this.d_type = type;
      this.dir_name = encoded_name;
    }
  };
  var ADVICE_NORMAL = 0;
  var ADVICE_SEQUENTIAL = 1;
  var ADVICE_RANDOM = 2;
  var ADVICE_WILLNEED = 3;
  var ADVICE_DONTNEED = 4;
  var ADVICE_NOREUSE = 5;
  var FDFLAGS_APPEND = 1 << 0;
  var FDFLAGS_DSYNC = 1 << 1;
  var FDFLAGS_NONBLOCK = 1 << 2;
  var FDFLAGS_RSYNC = 1 << 3;
  var FDFLAGS_SYNC = 1 << 4;
  var Fdstat = class {
    write_bytes(view, ptr) {
      view.setUint8(ptr, this.fs_filetype);
      view.setUint16(ptr + 2, this.fs_flags, true);
      view.setBigUint64(ptr + 8, this.fs_rights_base, true);
      view.setBigUint64(ptr + 16, this.fs_rights_inherited, true);
    }
    constructor(filetype, flags) {
      this.fs_rights_base = 0n;
      this.fs_rights_inherited = 0n;
      this.fs_filetype = filetype;
      this.fs_flags = flags;
    }
  };
  var FSTFLAGS_ATIM = 1 << 0;
  var FSTFLAGS_ATIM_NOW = 1 << 1;
  var FSTFLAGS_MTIM = 1 << 2;
  var FSTFLAGS_MTIM_NOW = 1 << 3;
  var OFLAGS_CREAT = 1 << 0;
  var OFLAGS_DIRECTORY = 1 << 1;
  var OFLAGS_EXCL = 1 << 2;
  var OFLAGS_TRUNC = 1 << 3;
  var Filestat = class {
    write_bytes(view, ptr) {
      view.setBigUint64(ptr, this.dev, true);
      view.setBigUint64(ptr + 8, this.ino, true);
      view.setUint8(ptr + 16, this.filetype);
      view.setBigUint64(ptr + 24, this.nlink, true);
      view.setBigUint64(ptr + 32, this.size, true);
      view.setBigUint64(ptr + 38, this.atim, true);
      view.setBigUint64(ptr + 46, this.mtim, true);
      view.setBigUint64(ptr + 52, this.ctim, true);
    }
    constructor(filetype, size) {
      this.dev = 0n;
      this.ino = 0n;
      this.nlink = 0n;
      this.atim = 0n;
      this.mtim = 0n;
      this.ctim = 0n;
      this.filetype = filetype;
      this.size = size;
    }
  };
  var EVENTTYPE_CLOCK = 0;
  var EVENTTYPE_FD_READ = 1;
  var EVENTTYPE_FD_WRITE = 2;
  var EVENTRWFLAGS_FD_READWRITE_HANGUP = 1 << 0;
  var SUBCLOCKFLAGS_SUBSCRIPTION_CLOCK_ABSTIME = 1 << 0;
  var SIGNAL_NONE = 0;
  var SIGNAL_HUP = 1;
  var SIGNAL_INT = 2;
  var SIGNAL_QUIT = 3;
  var SIGNAL_ILL = 4;
  var SIGNAL_TRAP = 5;
  var SIGNAL_ABRT = 6;
  var SIGNAL_BUS = 7;
  var SIGNAL_FPE = 8;
  var SIGNAL_KILL = 9;
  var SIGNAL_USR1 = 10;
  var SIGNAL_SEGV = 11;
  var SIGNAL_USR2 = 12;
  var SIGNAL_PIPE = 13;
  var SIGNAL_ALRM = 14;
  var SIGNAL_TERM = 15;
  var SIGNAL_CHLD = 16;
  var SIGNAL_CONT = 17;
  var SIGNAL_STOP = 18;
  var SIGNAL_TSTP = 19;
  var SIGNAL_TTIN = 20;
  var SIGNAL_TTOU = 21;
  var SIGNAL_URG = 22;
  var SIGNAL_XCPU = 23;
  var SIGNAL_XFSZ = 24;
  var SIGNAL_VTALRM = 25;
  var SIGNAL_PROF = 26;
  var SIGNAL_WINCH = 27;
  var SIGNAL_POLL = 28;
  var SIGNAL_PWR = 29;
  var SIGNAL_SYS = 30;
  var RIFLAGS_RECV_PEEK = 1 << 0;
  var RIFLAGS_RECV_WAITALL = 1 << 1;
  var ROFLAGS_RECV_DATA_TRUNCATED = 1 << 0;
  var SDFLAGS_RD = 1 << 0;
  var SDFLAGS_WR = 1 << 1;
  var PREOPENTYPE_DIR = 0;
  var PrestatDir = class {
    write_bytes(view, ptr) {
      view.setUint32(ptr, this.pr_name_len, true);
    }
    constructor(name_len) {
      this.pr_name_len = name_len;
    }
  };
  var Prestat = class _Prestat {
    static dir(name_len) {
      const prestat = new _Prestat();
      prestat.tag = PREOPENTYPE_DIR;
      prestat.inner = new PrestatDir(name_len);
      return prestat;
    }
    write_bytes(view, ptr) {
      view.setUint32(ptr, this.tag, true);
      this.inner.write_bytes(view, ptr + 4);
    }
  };

  // node_modules/.pnpm/@bjorn3+browser_wasi_shim@0.2.21/node_modules/@bjorn3/browser_wasi_shim/dist/debug.js
  var Debug = class Debug2 {
    enable(enabled) {
      this.log = createLogger(enabled === void 0 ? true : enabled, this.prefix);
    }
    get enabled() {
      return this.isEnabled;
    }
    constructor(isEnabled) {
      this.isEnabled = isEnabled;
      this.prefix = "wasi:";
      this.enable(isEnabled);
    }
  };
  function createLogger(enabled, prefix) {
    if (enabled) {
      const a = console.log.bind(console, "%c%s", "color: #265BA0", prefix);
      return a;
    } else {
      return () => {
      };
    }
  }
  var debug = new Debug(false);

  // node_modules/.pnpm/@bjorn3+browser_wasi_shim@0.2.21/node_modules/@bjorn3/browser_wasi_shim/dist/wasi.js
  var WASIProcExit = class extends Error {
    constructor(code) {
      super("exit with exit code " + code);
      this.code = code;
    }
  };
  var WASI = class WASI2 {
    start(instance) {
      this.inst = instance;
      try {
        instance.exports._start();
        return 0;
      } catch (e) {
        if (e instanceof WASIProcExit) {
          return e.code;
        } else {
          throw e;
        }
      }
    }
    initialize(instance) {
      this.inst = instance;
      if (instance.exports._initialize) {
        instance.exports._initialize();
      }
    }
    constructor(args, env, fds, options = {}) {
      this.args = [];
      this.env = [];
      this.fds = [];
      debug.enable(options.debug);
      this.args = args;
      this.env = env;
      this.fds = fds;
      const self = this;
      this.wasiImport = { args_sizes_get(argc, argv_buf_size) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        buffer.setUint32(argc, self.args.length, true);
        let buf_size = 0;
        for (const arg of self.args) {
          buf_size += arg.length + 1;
        }
        buffer.setUint32(argv_buf_size, buf_size, true);
        debug.log(buffer.getUint32(argc, true), buffer.getUint32(argv_buf_size, true));
        return 0;
      }, args_get(argv, argv_buf) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        const orig_argv_buf = argv_buf;
        for (let i = 0; i < self.args.length; i++) {
          buffer.setUint32(argv, argv_buf, true);
          argv += 4;
          const arg = new TextEncoder().encode(self.args[i]);
          buffer8.set(arg, argv_buf);
          buffer.setUint8(argv_buf + arg.length, 0);
          argv_buf += arg.length + 1;
        }
        if (debug.enabled) {
          debug.log(new TextDecoder("utf-8").decode(buffer8.slice(orig_argv_buf, argv_buf)));
        }
        return 0;
      }, environ_sizes_get(environ_count, environ_size) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        buffer.setUint32(environ_count, self.env.length, true);
        let buf_size = 0;
        for (const environ of self.env) {
          buf_size += environ.length + 1;
        }
        buffer.setUint32(environ_size, buf_size, true);
        debug.log(buffer.getUint32(environ_count, true), buffer.getUint32(environ_size, true));
        return 0;
      }, environ_get(environ, environ_buf) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        const orig_environ_buf = environ_buf;
        for (let i = 0; i < self.env.length; i++) {
          buffer.setUint32(environ, environ_buf, true);
          environ += 4;
          const e = new TextEncoder().encode(self.env[i]);
          buffer8.set(e, environ_buf);
          buffer.setUint8(environ_buf + e.length, 0);
          environ_buf += e.length + 1;
        }
        if (debug.enabled) {
          debug.log(new TextDecoder("utf-8").decode(buffer8.slice(orig_environ_buf, environ_buf)));
        }
        return 0;
      }, clock_res_get(id, res_ptr) {
        let resolutionValue;
        switch (id) {
          case CLOCKID_MONOTONIC: {
            resolutionValue = 5000n;
            break;
          }
          case CLOCKID_REALTIME: {
            resolutionValue = 1000000n;
            break;
          }
          default:
            return ERRNO_NOSYS;
        }
        const view = new DataView(self.inst.exports.memory.buffer);
        view.setBigUint64(res_ptr, resolutionValue, true);
        return ERRNO_SUCCESS;
      }, clock_time_get(id, precision, time) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        if (id === CLOCKID_REALTIME) {
          buffer.setBigUint64(time, BigInt((/* @__PURE__ */ new Date()).getTime()) * 1000000n, true);
        } else if (id == CLOCKID_MONOTONIC) {
          let monotonic_time;
          try {
            monotonic_time = BigInt(Math.round(performance.now() * 1e6));
          } catch (e) {
            monotonic_time = 0n;
          }
          buffer.setBigUint64(time, monotonic_time, true);
        } else {
          buffer.setBigUint64(time, 0n, true);
        }
        return 0;
      }, fd_advise(fd, offset, len, advice) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_advise(offset, len, advice);
        } else {
          return ERRNO_BADF;
        }
      }, fd_allocate(fd, offset, len) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_allocate(offset, len);
        } else {
          return ERRNO_BADF;
        }
      }, fd_close(fd) {
        if (self.fds[fd] != void 0) {
          const ret = self.fds[fd].fd_close();
          self.fds[fd] = void 0;
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_datasync(fd) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_datasync();
        } else {
          return ERRNO_BADF;
        }
      }, fd_fdstat_get(fd, fdstat_ptr) {
        if (self.fds[fd] != void 0) {
          const { ret, fdstat } = self.fds[fd].fd_fdstat_get();
          if (fdstat != null) {
            fdstat.write_bytes(new DataView(self.inst.exports.memory.buffer), fdstat_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_fdstat_set_flags(fd, flags) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_fdstat_set_flags(flags);
        } else {
          return ERRNO_BADF;
        }
      }, fd_fdstat_set_rights(fd, fs_rights_base, fs_rights_inheriting) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_fdstat_set_rights(fs_rights_base, fs_rights_inheriting);
        } else {
          return ERRNO_BADF;
        }
      }, fd_filestat_get(fd, filestat_ptr) {
        if (self.fds[fd] != void 0) {
          const { ret, filestat } = self.fds[fd].fd_filestat_get();
          if (filestat != null) {
            filestat.write_bytes(new DataView(self.inst.exports.memory.buffer), filestat_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_filestat_set_size(fd, size) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_filestat_set_size(size);
        } else {
          return ERRNO_BADF;
        }
      }, fd_filestat_set_times(fd, atim, mtim, fst_flags) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_filestat_set_times(atim, mtim, fst_flags);
        } else {
          return ERRNO_BADF;
        }
      }, fd_pread(fd, iovs_ptr, iovs_len, offset, nread_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const iovecs = Iovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          const { ret, nread } = self.fds[fd].fd_pread(buffer8, iovecs, offset);
          buffer.setUint32(nread_ptr, nread, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_prestat_get(fd, buf_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const { ret, prestat } = self.fds[fd].fd_prestat_get();
          if (prestat != null) {
            prestat.write_bytes(buffer, buf_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_prestat_dir_name(fd, path_ptr, path_len) {
        if (self.fds[fd] != void 0) {
          const { ret, prestat_dir_name } = self.fds[fd].fd_prestat_dir_name();
          if (prestat_dir_name != null) {
            const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
            buffer8.set(prestat_dir_name, path_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_pwrite(fd, iovs_ptr, iovs_len, offset, nwritten_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const iovecs = Ciovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          const { ret, nwritten } = self.fds[fd].fd_pwrite(buffer8, iovecs, offset);
          buffer.setUint32(nwritten_ptr, nwritten, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_read(fd, iovs_ptr, iovs_len, nread_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const iovecs = Iovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          const { ret, nread } = self.fds[fd].fd_read(buffer8, iovecs);
          buffer.setUint32(nread_ptr, nread, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_readdir(fd, buf, buf_len, cookie, bufused_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          let bufused = 0;
          while (true) {
            const { ret, dirent } = self.fds[fd].fd_readdir_single(cookie);
            if (ret != 0) {
              buffer.setUint32(bufused_ptr, bufused, true);
              return ret;
            }
            if (dirent == null) {
              break;
            }
            if (buf_len - bufused < dirent.head_length()) {
              bufused = buf_len;
              break;
            }
            const head_bytes = new ArrayBuffer(dirent.head_length());
            dirent.write_head_bytes(new DataView(head_bytes), 0);
            buffer8.set(new Uint8Array(head_bytes).slice(0, Math.min(head_bytes.byteLength, buf_len - bufused)), buf);
            buf += dirent.head_length();
            bufused += dirent.head_length();
            if (buf_len - bufused < dirent.name_length()) {
              bufused = buf_len;
              break;
            }
            dirent.write_name_bytes(buffer8, buf, buf_len - bufused);
            buf += dirent.name_length();
            bufused += dirent.name_length();
            cookie = dirent.d_next;
          }
          buffer.setUint32(bufused_ptr, bufused, true);
          return 0;
        } else {
          return ERRNO_BADF;
        }
      }, fd_renumber(fd, to) {
        if (self.fds[fd] != void 0 && self.fds[to] != void 0) {
          const ret = self.fds[to].fd_close();
          if (ret != 0) {
            return ret;
          }
          self.fds[to] = self.fds[fd];
          self.fds[fd] = void 0;
          return 0;
        } else {
          return ERRNO_BADF;
        }
      }, fd_seek(fd, offset, whence, offset_out_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const { ret, offset: offset_out } = self.fds[fd].fd_seek(offset, whence);
          buffer.setBigInt64(offset_out_ptr, offset_out, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_sync(fd) {
        if (self.fds[fd] != void 0) {
          return self.fds[fd].fd_sync();
        } else {
          return ERRNO_BADF;
        }
      }, fd_tell(fd, offset_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const { ret, offset } = self.fds[fd].fd_tell();
          buffer.setBigUint64(offset_ptr, offset, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_write(fd, iovs_ptr, iovs_len, nwritten_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const iovecs = Ciovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          const { ret, nwritten } = self.fds[fd].fd_write(buffer8, iovecs);
          buffer.setUint32(nwritten_ptr, nwritten, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, path_create_directory(fd, path_ptr, path_len) {
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self.fds[fd].path_create_directory(path);
        }
      }, path_filestat_get(fd, flags, path_ptr, path_len, filestat_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          const { ret, filestat } = self.fds[fd].path_filestat_get(flags, path);
          if (filestat != null) {
            filestat.write_bytes(buffer, filestat_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, path_filestat_set_times(fd, flags, path_ptr, path_len, atim, mtim, fst_flags) {
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self.fds[fd].path_filestat_set_times(flags, path, atim, mtim, fst_flags);
        } else {
          return ERRNO_BADF;
        }
      }, path_link(old_fd, old_flags, old_path_ptr, old_path_len, new_fd, new_path_ptr, new_path_len) {
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[old_fd] != void 0 && self.fds[new_fd] != void 0) {
          const old_path = new TextDecoder("utf-8").decode(buffer8.slice(old_path_ptr, old_path_ptr + old_path_len));
          const new_path = new TextDecoder("utf-8").decode(buffer8.slice(new_path_ptr, new_path_ptr + new_path_len));
          return self.fds[new_fd].path_link(old_fd, old_flags, old_path, new_path);
        } else {
          return ERRNO_BADF;
        }
      }, path_open(fd, dirflags, path_ptr, path_len, oflags, fs_rights_base, fs_rights_inheriting, fd_flags, opened_fd_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          debug.log(path);
          const { ret, fd_obj } = self.fds[fd].path_open(dirflags, path, oflags, fs_rights_base, fs_rights_inheriting, fd_flags);
          if (ret != 0) {
            return ret;
          }
          self.fds.push(fd_obj);
          const opened_fd = self.fds.length - 1;
          buffer.setUint32(opened_fd_ptr, opened_fd, true);
          return 0;
        } else {
          return ERRNO_BADF;
        }
      }, path_readlink(fd, path_ptr, path_len, buf_ptr, buf_len, nread_ptr) {
        const buffer = new DataView(self.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          debug.log(path);
          const { ret, data } = self.fds[fd].path_readlink(path);
          if (data != null) {
            const data_buf = new TextEncoder().encode(data);
            if (data_buf.length > buf_len) {
              buffer.setUint32(nread_ptr, 0, true);
              return ERRNO_BADF;
            }
            buffer8.set(data_buf, buf_ptr);
            buffer.setUint32(nread_ptr, data_buf.length, true);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, path_remove_directory(fd, path_ptr, path_len) {
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self.fds[fd].path_remove_directory(path);
        } else {
          return ERRNO_BADF;
        }
      }, path_rename(fd, old_path_ptr, old_path_len, new_fd, new_path_ptr, new_path_len) {
        throw "FIXME what is the best abstraction for this?";
      }, path_symlink(old_path_ptr, old_path_len, fd, new_path_ptr, new_path_len) {
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const old_path = new TextDecoder("utf-8").decode(buffer8.slice(old_path_ptr, old_path_ptr + old_path_len));
          const new_path = new TextDecoder("utf-8").decode(buffer8.slice(new_path_ptr, new_path_ptr + new_path_len));
          return self.fds[fd].path_symlink(old_path, new_path);
        } else {
          return ERRNO_BADF;
        }
      }, path_unlink_file(fd, path_ptr, path_len) {
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        if (self.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self.fds[fd].path_unlink_file(path);
        } else {
          return ERRNO_BADF;
        }
      }, poll_oneoff(in_, out, nsubscriptions) {
        throw "async io not supported";
      }, proc_exit(exit_code) {
        throw new WASIProcExit(exit_code);
      }, proc_raise(sig) {
        throw "raised signal " + sig;
      }, sched_yield() {
      }, random_get(buf, buf_len) {
        const buffer8 = new Uint8Array(self.inst.exports.memory.buffer);
        for (let i = 0; i < buf_len; i++) {
          buffer8[buf + i] = Math.random() * 256 | 0;
        }
      }, sock_recv(fd, ri_data, ri_flags) {
        throw "sockets not supported";
      }, sock_send(fd, si_data, si_flags) {
        throw "sockets not supported";
      }, sock_shutdown(fd, how) {
        throw "sockets not supported";
      }, sock_accept(fd, flags) {
        throw "sockets not supported";
      } };
    }
  };

  // apps/web/public/preview-runtime/source/wasi-util.js
  var EventType = class _EventType {
    /*:: variant: "clock" | "fd_read" | "fd_write"*/
    constructor(variant) {
      this.variant = variant;
    }
    static from_u8(data) {
      switch (data) {
        case wasi_defs_exports.EVENTTYPE_CLOCK:
          return new _EventType("clock");
        case wasi_defs_exports.EVENTTYPE_FD_READ:
          return new _EventType("fd_read");
        case wasi_defs_exports.EVENTTYPE_FD_WRITE:
          return new _EventType("fd_write");
        default:
          throw "Invalid event type " + String(data);
      }
    }
    to_u8() {
      switch (this.variant) {
        case "clock":
          return wasi_defs_exports.EVENTTYPE_CLOCK;
        case "fd_read":
          return wasi_defs_exports.EVENTTYPE_FD_READ;
        case "fd_write":
          return wasi_defs_exports.EVENTTYPE_FD_WRITE;
        default:
          throw "unreachable";
      }
    }
  };
  var Event = class {
    /*:: userdata: UserData*/
    /*:: error: number*/
    /*:: type: EventType*/
    /*:: fd_readwrite: EventFdReadWrite | null*/
    write_bytes(view, ptr) {
      view.setBigUint64(ptr, this.userdata, true);
      view.setUint8(ptr + 8, this.error);
      view.setUint8(ptr + 9, 0);
      view.setUint8(ptr + 10, this.type.to_u8());
    }
    static write_bytes_array(view, ptr, events) {
      for (let i = 0; i < events.length; i++) {
        events[i].write_bytes(view, ptr + 32 * i);
      }
    }
  };
  var SubscriptionClock = class _SubscriptionClock {
    /*:: timeout: number*/
    static read_bytes(view, ptr) {
      let self = new _SubscriptionClock();
      self.timeout = Number(view.getBigUint64(ptr + 8, true));
      return self;
    }
  };
  var SubscriptionFdReadWrite = class _SubscriptionFdReadWrite {
    /*:: fd: number*/
    static read_bytes(view, ptr) {
      let self = new _SubscriptionFdReadWrite();
      self.fd = view.getUint32(ptr, true);
      return self;
    }
  };
  var SubscriptionU = class _SubscriptionU {
    /*:: tag: EventType */
    /*:: data: SubscriptionClock | SubscriptionFdReadWrite */
    static read_bytes(view, ptr) {
      let self = new _SubscriptionU();
      self.tag = EventType.from_u8(view.getUint8(ptr));
      switch (self.tag.variant) {
        case "clock":
          self.data = SubscriptionClock.read_bytes(view, ptr + 8);
          break;
        case "fd_read":
        case "fd_write":
          self.data = SubscriptionFdReadWrite.read_bytes(view, ptr + 8);
          break;
        default:
          throw "unreachable";
      }
      return self;
    }
  };
  var Subscription = class _Subscription {
    /*:: userdata: UserData */
    /*:: u: SubscriptionU */
    static read_bytes(view, ptr) {
      let subscription = new _Subscription();
      subscription.userdata = view.getBigUint64(ptr, true);
      subscription.u = SubscriptionU.read_bytes(view, ptr + 8);
      return subscription;
    }
    static read_bytes_array(view, ptr, len) {
      let subscriptions = [];
      for (let i = 0; i < len; i++) {
        subscriptions.push(_Subscription.read_bytes(view, ptr + 48 * i));
      }
      return subscriptions;
    }
  };
  function wasiHackSocket(wasi, listenfd, connfd, sockAccept2, sockSend2, sockRecv2) {
    const ERRNO_INVAL3 = 28;
    const ERRNO_AGAIN2 = 6;
    var connfdUsed = false;
    var connbuf = new Uint8Array(0);
    var _fd_close = wasi.wasiImport.fd_close;
    wasi.wasiImport.fd_close = (fd) => {
      if (fd == connfd) {
        connfdUsed = false;
        return 0;
      }
      return _fd_close.apply(wasi.wasiImport, [fd]);
    };
    var _fd_read = wasi.wasiImport.fd_read;
    wasi.wasiImport.fd_read = (fd, iovs_ptr, iovs_len, nread_ptr) => {
      if (fd == connfd) {
        return wasi.wasiImport.sock_recv(fd, iovs_ptr, iovs_len, 0, nread_ptr, 0);
      }
      return _fd_read.apply(wasi.wasiImport, [fd, iovs_ptr, iovs_len, nread_ptr]);
    };
    var _fd_write = wasi.wasiImport.fd_write;
    wasi.wasiImport.fd_write = (fd, iovs_ptr, iovs_len, nwritten_ptr) => {
      if (fd == connfd) {
        return wasi.wasiImport.sock_send(fd, iovs_ptr, iovs_len, 0, nwritten_ptr);
      }
      return _fd_write.apply(wasi.wasiImport, [fd, iovs_ptr, iovs_len, nwritten_ptr]);
    };
    var _fd_fdstat_get = wasi.wasiImport.fd_fdstat_get;
    wasi.wasiImport.fd_fdstat_get = (fd, fdstat_ptr) => {
      if (fd == listenfd || fd == connfd && connfdUsed) {
        let buffer = new DataView(wasi.inst.exports.memory.buffer);
        buffer.setUint8(fdstat_ptr, 6);
        buffer.setUint8(fdstat_ptr + 1, 2);
        return 0;
      }
      return _fd_fdstat_get.apply(wasi.wasiImport, [fd, fdstat_ptr]);
    };
    var _fd_prestat_get = wasi.wasiImport.fd_prestat_get;
    wasi.wasiImport.fd_prestat_get = (fd, prestat_ptr) => {
      if (fd == listenfd || fd == connfd) {
        let buffer = new DataView(wasi.inst.exports.memory.buffer);
        buffer.setUint8(prestat_ptr, 1);
        return 0;
      }
      return _fd_prestat_get.apply(wasi.wasiImport, [fd, prestat_ptr]);
    };
    wasi.wasiImport.sock_accept = (fd, flags, fd_ptr) => {
      if (fd != listenfd) {
        console.log("sock_accept: unknown fd " + fd);
        return ERRNO_INVAL3;
      }
      if (connfdUsed) {
        console.log("sock_accept: multi-connection is unsupported");
        return ERRNO_INVAL3;
      }
      if (!sockAccept2()) {
        return ERRNO_AGAIN2;
      }
      connfdUsed = true;
      var buffer = new DataView(wasi.inst.exports.memory.buffer);
      buffer.setUint32(fd_ptr, connfd, true);
      return 0;
    };
    wasi.wasiImport.sock_send = (fd, iovs_ptr, iovs_len, si_flags, nwritten_ptr) => {
      if (fd != connfd) {
        console.log("sock_send: unknown fd " + fd);
        return ERRNO_INVAL3;
      }
      var buffer = new DataView(wasi.inst.exports.memory.buffer);
      var buffer8 = new Uint8Array(wasi.inst.exports.memory.buffer);
      var iovecs = wasi_defs_exports.Ciovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
      var wtotal = 0;
      for (var i = 0; i < iovecs.length; i++) {
        var iovec = iovecs[i];
        if (iovec.buf_len == 0) {
          continue;
        }
        var ret = sockSend2(buffer8.subarray(iovec.buf, iovec.buf + iovec.buf_len));
        if (ret < 0) {
          return ERRNO_INVAL3;
        }
        wtotal += iovec.buf_len;
      }
      buffer.setUint32(nwritten_ptr, wtotal, true);
      return 0;
    };
    wasi.wasiImport.sock_recv = (fd, iovs_ptr, iovs_len, ri_flags, nread_ptr, ro_flags_ptr) => {
      if (ri_flags != 0) {
        console.log("ri_flags are unsupported");
      }
      if (fd != connfd) {
        console.log("sock_recv: unknown fd " + fd);
        return ERRNO_INVAL3;
      }
      var buffer = new DataView(wasi.inst.exports.memory.buffer);
      var buffer8 = new Uint8Array(wasi.inst.exports.memory.buffer);
      var iovecs = wasi_defs_exports.Iovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
      var nread = 0;
      for (var i = 0; i < iovecs.length; i++) {
        var iovec = iovecs[i];
        if (iovec.buf_len == 0) {
          continue;
        }
        var retlen = sockRecv2(buffer8, iovec.buf, iovec.buf_len);
        if (retlen <= 0 && i == 0) {
          return ERRNO_AGAIN2;
        }
        nread += retlen;
      }
      buffer.setUint32(nread_ptr, nread, true);
      return 0;
    };
    wasi.wasiImport.sock_shutdown = (fd, sdflags) => {
      if (fd == connfd) {
        connfdUsed = false;
      }
      return 0;
    };
  }

  // apps/web/public/preview-runtime/source/stack-worker.js
  onmessage = (msg) => {
    var info = serveIfInitMsg(msg);
    if (info == null) {
      return;
    }
    var fds = [
      void 0,
      // 0: stdin
      void 0,
      // 1: stdout
      void 0,
      // 2: stderr
      void 0,
      // 3: receive certificates
      void 0,
      // 4: socket listenfd
      void 0
      // 5: accepted socket fd (multi-connection is unsupported)
      // 6...: used by wasi shim
    ];
    var certfd = 3;
    var listenfd = 4;
    var args = ["arg0", "--certfd=" + certfd, "--net-listenfd=" + listenfd, "--debug"];
    var env = [];
    var wasi = new WASI(args, env, fds);
    wasiHack(wasi, certfd, 5);
    wasiHackSocket(wasi, listenfd, 5, sockAccept, sockSend, sockRecv);
    fetch(info.stackWasmURL).then((resp) => {
      resp["blob"]().then((blob) => {
        const ds = new DecompressionStream("gzip");
        new Response(blob.stream().pipeThrough(ds))["arrayBuffer"]().then((wasm) => {
          WebAssembly.instantiate(wasm, {
            "wasi_snapshot_preview1": wasi.wasiImport,
            "env": envHack(wasi)
          }).then((inst) => {
            wasi.start(inst.instance);
          });
        });
      });
    });
  };
  var ERRNO_INVAL2 = 28;
  function wasiHack(wasi, certfd, connfd) {
    var certbuf = new Uint8Array(0);
    var _fd_close = wasi.wasiImport.fd_close;
    wasi.wasiImport.fd_close = (fd) => {
      if (fd == certfd) {
        sendCert(certbuf);
        return 0;
      }
      return _fd_close.apply(wasi.wasiImport, [fd]);
    };
    var _fd_fdstat_get = wasi.wasiImport.fd_fdstat_get;
    wasi.wasiImport.fd_fdstat_get = (fd, fdstat_ptr) => {
      if (fd == certfd) {
        return 0;
      }
      return _fd_fdstat_get.apply(wasi.wasiImport, [fd, fdstat_ptr]);
    };
    wasi.wasiImport.fd_fdstat_set_flags = (fd, fdflags) => {
      return 0;
    };
    var _fd_write = wasi.wasiImport.fd_write;
    wasi.wasiImport.fd_write = (fd, iovs_ptr, iovs_len, nwritten_ptr) => {
      if (fd == 1 || fd == 2 || fd == certfd) {
        var buffer = new DataView(wasi.inst.exports.memory.buffer);
        var buffer8 = new Uint8Array(wasi.inst.exports.memory.buffer);
        var iovecs = wasi_defs_exports.Ciovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
        var wtotal = 0;
        for (var i = 0; i < iovecs.length; i++) {
          var iovec = iovecs[i];
          var buf = buffer8.slice(iovec.buf, iovec.buf + iovec.buf_len);
          if (buf.length == 0) {
            continue;
          }
          console.log(new TextDecoder().decode(buf));
          if (fd == certfd) {
            certbuf = appendData(certbuf, buf);
          }
          wtotal += buf.length;
        }
        buffer.setUint32(nwritten_ptr, wtotal, true);
        return 0;
      }
      console.log("fd_write: unknown fd " + fd);
      return _fd_write.apply(wasi.wasiImport, [fd, iovs_ptr, iovs_len, nwritten_ptr]);
    };
    wasi.wasiImport.poll_oneoff = (in_ptr, out_ptr, nsubscriptions, nevents_ptr) => {
      if (nsubscriptions == 0) {
        return ERRNO_INVAL2;
      }
      let buffer = new DataView(wasi.inst.exports.memory.buffer);
      let in_ = Subscription.read_bytes_array(buffer, in_ptr, nsubscriptions);
      let isReadPollStdin = false;
      let isReadPollConn = false;
      let isClockPoll = false;
      let pollSubStdin;
      let pollSubConn;
      let clockSub;
      let timeout = Number.MAX_VALUE;
      for (let sub of in_) {
        if (sub.u.tag.variant == "fd_read") {
          if (sub.u.data.fd != 0 && sub.u.data.fd != connfd) {
            return ERRNO_INVAL2;
          }
          if (sub.u.data.fd == 0) {
            isReadPollStdin = true;
            pollSubStdin = sub;
          } else {
            isReadPollConn = true;
            pollSubConn = sub;
          }
        } else if (sub.u.tag.variant == "clock") {
          if (sub.u.data.timeout < timeout) {
            timeout = sub.u.data.timeout;
            isClockPoll = true;
            clockSub = sub;
          }
        } else {
          return ERRNO_INVAL2;
        }
      }
      if (!isClockPoll) {
        timeout = 0;
      }
      let events = [];
      if (isReadPollStdin || isReadPollConn || isClockPoll) {
        var sockreadable = sockWaitForReadable(timeout / 1e9);
        if (isReadPollConn) {
          if (sockreadable == errStatus) {
            return ERRNO_INVAL2;
          } else if (sockreadable == true) {
            let event = new Event();
            event.userdata = pollSubConn.userdata;
            event.error = 0;
            event.type = new EventType("fd_read");
            events.push(event);
          }
        }
        if (isClockPoll) {
          let event = new Event();
          event.userdata = clockSub.userdata;
          event.error = 0;
          event.type = new EventType("clock");
          events.push(event);
        }
      }
      var len = events.length;
      Event.write_bytes_array(buffer, out_ptr, events);
      buffer.setUint32(nevents_ptr, len, true);
      return 0;
    };
  }
  function envHack(wasi) {
    return {
      http_send: function(addressP, addresslen, reqP, reqlen, idP) {
        var buffer = new DataView(wasi.inst.exports.memory.buffer);
        var address = new Uint8Array(wasi.inst.exports.memory.buffer, addressP, addresslen);
        var req = new Uint8Array(wasi.inst.exports.memory.buffer, reqP, reqlen);
        streamCtrl[0] = 0;
        postMessage({
          type: "http_send",
          address: address.slice(0, address.length),
          req: req.slice(0, req.length)
        });
        Atomics.wait(streamCtrl, 0, 0);
        if (streamStatus[0] < 0) {
          return ERRNO_INVAL2;
        }
        var id = streamStatus[0];
        buffer.setUint32(idP, id, true);
        return 0;
      },
      http_writebody: function(id, bodyP, bodylen, nwrittenP, isEOF) {
        var buffer = new DataView(wasi.inst.exports.memory.buffer);
        var body = new Uint8Array(wasi.inst.exports.memory.buffer, bodyP, bodylen);
        streamCtrl[0] = 0;
        postMessage({
          type: "http_writebody",
          id,
          body: body.slice(0, body.length),
          isEOF
        });
        Atomics.wait(streamCtrl, 0, 0);
        if (streamStatus[0] < 0) {
          return ERRNO_INVAL2;
        }
        buffer.setUint32(nwrittenP, bodylen, true);
        return 0;
      },
      http_isreadable: function(id, isOKP) {
        var buffer = new DataView(wasi.inst.exports.memory.buffer);
        streamCtrl[0] = 0;
        postMessage({ type: "http_isreadable", id });
        Atomics.wait(streamCtrl, 0, 0);
        if (streamStatus[0] < 0) {
          return ERRNO_INVAL2;
        }
        var readable = 0;
        if (streamData[0] == 1) {
          readable = 1;
        }
        buffer.setUint32(isOKP, readable, true);
        return 0;
      },
      http_recv: function(id, respP, bufsize, respsizeP, isEOFP) {
        var buffer = new DataView(wasi.inst.exports.memory.buffer);
        var buffer8 = new Uint8Array(wasi.inst.exports.memory.buffer);
        streamCtrl[0] = 0;
        postMessage({ type: "http_recv", id, len: bufsize });
        Atomics.wait(streamCtrl, 0, 0);
        if (streamStatus[0] < 0) {
          return ERRNO_INVAL2;
        }
        var ddlen = streamLen[0];
        var resp = streamData.subarray(0, ddlen);
        buffer8.set(resp, respP);
        buffer.setUint32(respsizeP, ddlen, true);
        if (streamStatus[0] == 1) {
          buffer.setUint32(isEOFP, 1, true);
        } else {
          buffer.setUint32(isEOFP, 0, true);
        }
        return 0;
      },
      http_readbody: function(id, bodyP, bufsize, bodysizeP, isEOFP) {
        var buffer = new DataView(wasi.inst.exports.memory.buffer);
        var buffer8 = new Uint8Array(wasi.inst.exports.memory.buffer);
        streamCtrl[0] = 0;
        postMessage({ type: "http_readbody", id, len: bufsize });
        Atomics.wait(streamCtrl, 0, 0);
        if (streamStatus[0] < 0) {
          return ERRNO_INVAL2;
        }
        var ddlen = streamLen[0];
        var body = streamData.subarray(0, ddlen);
        buffer8.set(body, bodyP);
        buffer.setUint32(bodysizeP, ddlen, true);
        if (streamStatus[0] == 1) {
          buffer.setUint32(isEOFP, 1, true);
        } else {
          buffer.setUint32(isEOFP, 0, true);
        }
        return 0;
      }
    };
  }
  var streamCtrl;
  var streamStatus;
  var streamLen;
  var streamData;
  function registerSocketBuffer(shared) {
    streamCtrl = new Int32Array(shared, 0, 1);
    streamStatus = new Int32Array(shared, 4, 1);
    streamLen = new Int32Array(shared, 8, 1);
    streamData = new Uint8Array(shared, 12);
  }
  var toNetCtrl;
  var toNetBegin;
  var toNetEnd;
  var toNetNotify;
  var toNetData;
  var fromNetCtrl;
  var fromNetBegin;
  var fromNetEnd;
  var fromNetData;
  function registerConnBuffer(to, from) {
    toNetCtrl = new Int32Array(to, 0, 1);
    toNetBegin = new Int32Array(to, 4, 1);
    toNetEnd = new Int32Array(to, 8, 1);
    toNetNotify = new Int32Array(to, 12, 1);
    toNetData = new Uint8Array(to, 16);
    fromNetCtrl = new Int32Array(from, 0, 1);
    fromNetBegin = new Int32Array(from, 4, 1);
    fromNetEnd = new Int32Array(from, 8, 1);
    fromNetData = new Uint8Array(from, 12);
  }
  var metaFromNetCtrl;
  var metaFromNetBegin;
  var metaFromNetEnd;
  var metaFromNetStatus;
  var metaFromNetData;
  function registerMetaBuffer(meta) {
    metaFromNetCtrl = new Int32Array(meta, 0, 1);
    metaFromNetBegin = new Int32Array(meta, 4, 1);
    metaFromNetEnd = new Int32Array(meta, 8, 1);
    metaFromNetStatus = new Int32Array(meta, 12, 1);
    metaFromNetData = new Uint8Array(meta, 16);
  }
  function serveIfInitMsg(msg) {
    const req_ = msg.data;
    if (typeof req_ == "object") {
      if (req_.type == "init") {
        if (req_.buf) {
          var shared = req_.buf;
          registerSocketBuffer(shared);
          registerConnBuffer(req_.toBuf, req_.fromBuf);
          registerMetaBuffer(req_.metaFromBuf);
        }
        return {
          stackWasmURL: req_.stackWasmURL
        };
      }
    }
    return null;
  }
  var errStatus = {
    val: 0
  };
  var accepted = false;
  function sockAccept() {
    accepted = true;
    return true;
  }
  function sockSend(data) {
    if (!accepted) {
      return -1;
    }
    for (; ; ) {
      if (Atomics.compareExchange(fromNetCtrl, 0, 0, 1) == 0) {
        break;
      }
      Atomics.wait(fromNetCtrl, 0, 1);
    }
    let begin = fromNetBegin[0];
    let end = fromNetEnd[0];
    var len;
    var round;
    if (end >= begin) {
      len = fromNetData.byteLength - end;
      round = begin;
    } else {
      len = begin - end;
      round = 0;
    }
    if (len + round < data.length) {
      console.log("FIXME: buffer full; dropping packets");
    } else {
      if (len > 0) {
        if (len > data.length) {
          len = data.length;
        }
        fromNetData.set(data.subarray(0, len), end);
        fromNetEnd[0] = end + len;
      }
      if (round > 0 && data.length > len) {
        if (round > data.length - len) {
          round = data.length - len;
        }
        fromNetData.set(data.subarray(len, len + round), 0);
        fromNetEnd[0] = round;
      }
    }
    if (Atomics.compareExchange(fromNetCtrl, 0, 1, 0) != 1) {
      console.log("UNEXPECTED STATUS");
    }
    Atomics.notify(fromNetCtrl, 0, 1);
    streamCtrl[0] = 0;
    postMessage({ type: "notify-send-from-net", len: data.length });
    Atomics.wait(streamCtrl, 0, 0);
    return 0;
  }
  function sockRecv(targetBuf, targetOffset, targetLen) {
    if (!accepted) {
      return -1;
    }
    for (; ; ) {
      if (Atomics.compareExchange(toNetCtrl, 0, 0, 1) == 0) {
        break;
      }
      Atomics.wait(toNetCtrl, 0, 1);
    }
    let begin = toNetBegin[0];
    let end = toNetEnd[0];
    var len;
    var round;
    if (end >= begin) {
      len = end - begin;
      round = 0;
    } else {
      len = toNetData.byteLength - begin;
      round = end;
    }
    if (targetLen < len) {
      len = targetLen;
      round = 0;
    } else if (targetLen < len + round) {
      round = targetLen - len;
    }
    if (len > 0) {
      targetBuf.set(toNetData.subarray(begin, begin + len), targetOffset);
      toNetBegin[0] = begin + len;
    }
    if (round > 0) {
      targetBuf.set(toNetData.subarray(0, round), targetOffset + len);
      toNetBegin[0] = round;
    }
    if (Atomics.compareExchange(toNetCtrl, 0, 1, 0) != 1) {
      console.log("UNEXPECTED STATUS");
    }
    Atomics.notify(toNetCtrl, 0, 1);
    return len + round;
  }
  function sockWaitForReadable(timeout) {
    if (!accepted) {
      errStatus.val = -1;
      return errStatus;
    }
    for (; ; ) {
      if (Atomics.compareExchange(toNetCtrl, 0, 0, 1) == 0) {
        break;
      }
      Atomics.wait(toNetCtrl, 0, 1);
    }
    let begin = toNetBegin[0];
    let end = toNetEnd[0];
    var len;
    var round;
    if (end >= begin) {
      len = end - begin;
      round = 0;
    } else {
      len = toNetData.byteLength - begin;
      round = end;
    }
    var ready;
    if (len + round > 0) {
      ready = true;
    } else {
      ready = false;
    }
    if (Atomics.compareExchange(toNetCtrl, 0, 1, 0) != 1) {
      console.log("UNEXPECTED STATUS");
    }
    Atomics.notify(toNetCtrl, 0, 1);
    if (ready) {
      return true;
    } else if (timeout == 0) {
      return false;
    }
    streamCtrl[0] = 0;
    Atomics.store(toNetNotify, 0, 0);
    postMessage({ type: "recv-is-readable", timeout });
    Atomics.wait(streamCtrl, 0, 0);
    Atomics.wait(toNetNotify, 0, 0);
    var res = Atomics.load(toNetNotify, 0);
    streamCtrl[0] = 0;
    postMessage({ type: "recv-is-readable-cancel" });
    Atomics.wait(streamCtrl, 0, 0);
    Atomics.store(toNetNotify, 0, 0);
    return res == 1;
  }
  function sendCert(data) {
    streamCtrl[0] = 0;
    postMessage({ type: "send_cert", buf: data });
    Atomics.wait(streamCtrl, 0, 0);
    if (streamStatus[0] < 0) {
      errStatus.val = streamStatus[0];
      return errStatus;
    }
  }
  function appendData(data1, data2) {
    let buf2 = new Uint8Array(data1.byteLength + data2.byteLength);
    buf2.set(new Uint8Array(data1), 0);
    buf2.set(new Uint8Array(data2), data1.byteLength);
    return buf2;
  }
})();
