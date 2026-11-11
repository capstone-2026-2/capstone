var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// <define:__PREVIEW_PARTS__>
var define_PREVIEW_PARTS_default;
var init_define_PREVIEW_PARTS = __esm({
  "<define:__PREVIEW_PARTS__>"() {
    define_PREVIEW_PARTS_default = { "qemu-system-x86_64.wasm": ["qemu-system-x86_64.wasm.000", "qemu-system-x86_64.wasm.001"], "qemu-system-x86_64.data": ["qemu-system-x86_64.data.000", "qemu-system-x86_64.data.001", "qemu-system-x86_64.data.002", "qemu-system-x86_64.data.003", "qemu-system-x86_64.data.004", "qemu-system-x86_64.data.005", "qemu-system-x86_64.data.006", "qemu-system-x86_64.data.007", "qemu-system-x86_64.data.008", "qemu-system-x86_64.data.009", "qemu-system-x86_64.data.010", "qemu-system-x86_64.data.011", "qemu-system-x86_64.data.012", "qemu-system-x86_64.data.013", "qemu-system-x86_64.data.014", "qemu-system-x86_64.data.015", "qemu-system-x86_64.data.016", "qemu-system-x86_64.data.017", "qemu-system-x86_64.data.018", "qemu-system-x86_64.data.019", "qemu-system-x86_64.data.020", "qemu-system-x86_64.data.021", "qemu-system-x86_64.data.022"] };
  }
});

// node_modules/.pnpm/xterm-pty@0.9.4/node_modules/xterm-pty/index.js
var require_xterm_pty = __commonJS({
  "node_modules/.pnpm/xterm-pty@0.9.4/node_modules/xterm-pty/index.js"(exports, module) {
    init_define_PREVIEW_PARTS();
    !(function(t, e) {
      if ("object" == typeof exports && "object" == typeof module) module.exports = e();
      else if ("function" == typeof define && define.amd) define([], e);
      else {
        var i = e();
        for (var o in i) ("object" == typeof exports ? exports : t)[o] = i[o];
      }
    })(self, (() => (() => {
      "use strict";
      var t = { 593: (t2, e2) => {
        Object.defineProperty(e2, "__esModule", { value: true }), e2.EventEmitter = void 0;
        var i = (function() {
          function t3() {
            this.listeners = [];
          }
          return Object.defineProperty(t3.prototype, "register", { get: function() {
            var t4 = this.listeners;
            return function(e3) {
              return t4.push(e3), { dispose: function() {
                for (var i2 = 0; i2 < t4.length; i2++) if (t4[i2] === e3) return void t4.splice(i2, 1);
              } };
            };
          }, enumerable: false, configurable: true }), t3.prototype.fire = function(t4) {
            for (var e3 = 0, i2 = this.listeners; e3 < i2.length; e3++) (0, i2[e3])(t4);
          }, t3;
        })();
        e2.EventEmitter = i;
      }, 164: function(t2, e2, i) {
        var o = this && this.__createBinding || (Object.create ? function(t3, e3, i2, o2) {
          void 0 === o2 && (o2 = i2);
          var r2 = Object.getOwnPropertyDescriptor(e3, i2);
          r2 && !("get" in r2 ? !e3.__esModule : r2.writable || r2.configurable) || (r2 = { enumerable: true, get: function() {
            return e3[i2];
          } }), Object.defineProperty(t3, o2, r2);
        } : function(t3, e3, i2, o2) {
          void 0 === o2 && (o2 = i2), t3[o2] = e3[i2];
        }), r = this && this.__exportStar || function(t3, e3) {
          for (var i2 in t3) "default" === i2 || Object.prototype.hasOwnProperty.call(e3, i2) || o(e3, t3, i2);
        };
        Object.defineProperty(e2, "__esModule", { value: true }), r(i(287), e2), r(i(925), e2), r(i(918), e2), r(i(836), e2), r(i(459), e2);
      }, 287: (t2, e2, i) => {
        Object.defineProperty(e2, "__esModule", { value: true }), e2.LineDiscipline = void 0;
        var o = i(918), r = i(925), s = i(593), n = (function() {
          function t3() {
            this._onWriteToLower = new s.EventEmitter(), this.onWriteToLower = this._onWriteToLower.register, this._onWriteToUpper = new s.EventEmitter(), this.onWriteToUpper = this._onWriteToUpper.register, this._onSignalToUpper = new s.EventEmitter(), this.onSignalToUpper = this._onSignalToUpper.register, this._onFlowActivated = new s.EventEmitter(), this.onFlowActivated = this._onFlowActivated.register, this._onFlowDeactivated = new s.EventEmitter(), this.onFlowDeactivated = this._onFlowDeactivated.register, this.T = r.defaultTermios, this.keyActions = new Array(256).fill("normal"), this.flowActivated = true, this.column = 0, this.baseColumn = 0, this.vlnext = false, this.echoprt = false, this.toLowerBuf = [], this.toUpperBuf = [], this.termios = r.defaultTermios;
          }
          return t3.prototype.activateFlow = function() {
            this.flowActivated = true, this._onFlowActivated.fire();
          }, t3.prototype.deactivateFlow = function() {
            this.flowActivated = false, this._onFlowDeactivated.fire();
          }, Object.defineProperty(t3.prototype, "flow", { get: function() {
            return this.flowActivated;
          }, enumerable: false, configurable: true }), Object.defineProperty(t3.prototype, "termios", { get: function() {
            return this.T;
          }, set: function(t4) {
            this.T = t4;
            var e3 = new Array(256).fill("normal");
            t4.ICANON_P && (e3[t4.EOF_V] = "VEOF", e3[t4.EOL_V] = "VEOL", e3[t4.EOL2_V] = "VEOL", e3[t4.ERASE_V] = "VERASE", e3[t4.KILL_V] = "VKILL", t4.IEXTEN_P && (e3[t4.REPRINT_V] = "VREPRINT", e3[t4.WERASE_V] = "VWERASE")), t4.IEXTEN_P && (e3[t4.LNEXT_V] = "VLNEXT"), t4.IXON_P && (e3[t4.START_V] = "VSTART", e3[t4.STOP_V] = "VSTOP"), t4.ISIG_P && (e3[t4.INTR_V] = "VINTR", e3[t4.QUIT_V] = "VQUIT", e3[t4.SUSP_V] = "VSUSP"), e3[0] = "normal", this.keyActions = e3, this.T.IXON_P || (this.activateFlow(), this.flushToLower());
          }, enumerable: false, configurable: true }), t3.prototype.clearToLower = function() {
            this.toLowerBuf.length = 0;
          }, t3.prototype.flushToLower = function() {
            0 != this.flowActivated && (this._onWriteToLower.fire(this.toLowerBuf), this.clearToLower());
          }, t3.prototype.outputToLower = function(t4) {
            var e3;
            (e3 = this.toLowerBuf).push.apply(e3, t4);
          }, t3.prototype.clearToUpper = function() {
            this.toUpperBuf.length = 0, this.baseColumn = this.column;
          }, t3.prototype.flushToUpper = function() {
            this._onWriteToUpper.fire(this.toUpperBuf), this.clearToUpper();
          }, t3.prototype.outputToUpper = function(t4) {
            this.toUpperBuf.push(t4);
          }, t3.prototype.outputToLowerWithPostprocess = function(t4) {
            if (this.T.OPOST_P) switch (t4) {
              case o.BS:
                this.column > 0 && this.column--, this.outputToLower([o.BS]);
                break;
              case o.TAB:
                var e3 = 8 - this.column % 8;
                this.column += e3, this.outputToLower(this.T.TABDLY_XTABS_P ? new Array(e3).fill(o.SP) : [o.TAB]);
                break;
              case o.NL:
                this.T.ONLCR_P ? (this.baseColumn = this.column = 0, this.outputToLower([o.CR, o.NL])) : this.T.ONLRET_P ? (this.column = 0, this.outputToLower([o.NL])) : (this.baseColumn = this.column, this.outputToLower([o.NL]));
                break;
              case o.CR:
                this.T.ONOCR_P && 0 == this.column || (this.T.OCRNL_P ? (this.T.ONLRET_P && (this.baseColumn = this.column = 0), this.outputToLower([o.NL])) : (this.baseColumn = this.column = 0, this.outputToLower([o.CR])));
                break;
              default:
                this.T.IUTF8_P && (0, o.isUtf8ContinuationByte)(t4) || this.column++, this.outputToLower(this.T.OLCUC_P ? [(0, o.toupper)(t4)] : [t4]);
            }
            else this.outputToLower([t4]);
          }, t3.prototype.echoToLower = function(t4, e3) {
            "number" == typeof t4 && (t4 = [t4]);
            for (var i2 = 0, r2 = t4; i2 < r2.length; i2++) {
              var s2 = r2[i2];
              this.T.ECHOCTL_P && (0, o.iscntrl)(s2) && s2 != o.TAB && !e3 ? (this.outputToLower([94, 64 ^ s2]), this.column += 2) : this.outputToLowerWithPostprocess(s2);
            }
          }, t3.prototype.inputFromLowerWithPreprocess = function(t4) {
            if (t4 == o.CR) {
              if (this.T.IGNCR_P) return;
              this.T.ICRNL_P && (t4 = o.NL);
            } else t4 == o.NL && this.T.INLCR_P && (t4 = o.CR);
            this.T.ICANON_P && t4 == o.NL ? ((this.T.ECHO_P || this.T.ECHONL_P) && (this.echoToLower(o.NL, true), this.flushToLower()), this.outputToUpper(o.NL), this.flushToUpper()) : this.T.ECHO_P ? (this.finishECHOPRT(), t4 == o.NL ? this.echoToLower(o.NL, true) : this.echoToLower(t4), this.flushToLower(), this.outputToUpper(t4)) : this.outputToUpper(t4);
          }, t3.prototype.erase = function(t4) {
            if (0 != this.toUpperBuf.length) {
              if ("VKILL" == t4) {
                if (!this.T.ECHO_P) return void this.clearToUpper();
                if (!this.T.ECHOK_P || !this.T.ECHOKE_P || !this.T.ECHOE_P) return this.clearToUpper(), this.finishECHOPRT(), this.echoToLower(this.T.KILL_V), void (this.T.ECHOK_P && this.echoToLower(o.NL, true));
              }
              for (var e3 = false, i2 = this.toUpperBuf.length - 1; i2 >= 0; i2--) {
                var r2 = this.toUpperBuf[i2];
                if (!this.T.IUTF8_P || !(0, o.isUtf8ContinuationByte)(r2)) {
                  if ("VWERASE" == t4) {
                    if ((0, o.isalnum)(r2) || 95 == r2) e3 = true;
                    else if (e3) break;
                  }
                  var s2 = this.toUpperBuf.splice(i2);
                  if (this.T.ECHO_P) if (this.T.ECHOPRT_P) this.startECHOPRT(), this.echoToLower(s2);
                  else if ("VERASE" != t4 || this.T.ECHOE_P) if (r2 == o.TAB) {
                    for (var n2 = 0, h = false, a = this.toUpperBuf.length - 1; a >= 0; a--) {
                      var f = this.toUpperBuf[a];
                      if (f == o.TAB) {
                        h = true;
                        break;
                      }
                      (0, o.iscntrl)(f) ? this.T.ECHOCTL_P && (n2 += 2) : this.T.IUTF8_P && (0, o.isUtf8ContinuationByte)(f) || n2++;
                    }
                    h || (n2 += this.baseColumn), n2 = 8 - n2 % 8, this.outputToLower(new Array(n2).fill(o.BS)), this.column = Math.max(0, this.column - n2);
                  } else (0, o.iscntrl)(r2) && this.T.ECHOCTL_P && this.echoToLower([o.BS, o.SP, o.BS], true), (0, o.iscntrl)(r2) && !this.T.ECHOCTL_P || this.echoToLower([o.BS, o.SP, o.BS], true);
                  else this.echoToLower(this.T.ERASE_V);
                  if ("VERASE" == t4) break;
                }
              }
              0 == this.toUpperBuf.length && (this.clearToUpper(), this.T.ECHO_P && this.finishECHOPRT());
            }
          }, t3.prototype.startECHOPRT = function() {
            this.echoprt || (this.echoToLower(92, true), this.echoprt = true);
          }, t3.prototype.finishECHOPRT = function() {
            this.echoprt && (this.echoToLower(47, true), this.echoprt = false);
          }, t3.prototype.signal = function(t4, e3) {
            this._onSignalToUpper.fire(t4), this.T.NOFLSH_P || (this.clearToLower(), this.clearToUpper()), this.T.IXON_P && this.activateFlow(), this.T.ECHO_P && this.echoToLower(e3), this.flushToLower();
          }, t3.prototype.checkStartFlow = function() {
            0 == this.flowActivated && this.T.IXON_P && this.T.IXANY_P && (this.activateFlow(), this.flushToLower());
          }, t3.prototype.nextLiteral = function() {
            this.vlnext = true, this.T.ECHO_P && (this.finishECHOPRT(), this.T.ECHOCTL_P && (this.echoToLower([94, o.BS], true), this.flushToLower()));
          }, t3.prototype.reprint = function() {
            this.finishECHOPRT(), this.echoToLower(this.T.REPRINT_V), this.echoToLower(o.NL, true), this.echoToLower(this.toUpperBuf);
          }, t3.prototype.writeFromLower = function(t4) {
            for (var e3 = 0, i2 = "string" == typeof t4 ? (0, o.stringToUtf8Bytes)(t4) : t4; e3 < i2.length; e3++) {
              var r2 = i2[e3];
              this.T.ISTRIP_P && (r2 &= 127), this.T.IUCLC_P && this.T.IEXTEN_P && (r2 = (0, o.tolower)(r2));
              var s2 = this.vlnext ? "normal" : this.keyActions[r2];
              switch (this.vlnext = false, s2) {
                case "normal":
                  this.checkStartFlow(), this.inputFromLowerWithPreprocess(r2);
                  break;
                case "VERASE":
                case "VWERASE":
                case "VKILL":
                  this.checkStartFlow(), this.erase(s2), this.flushToLower();
                  break;
                case "VEOF":
                  this.checkStartFlow(), this.flushToUpper();
                  break;
                case "VEOL":
                  this.checkStartFlow(), this.T.ECHO_P && (this.echoToLower(r2), this.flushToLower()), this.outputToUpper(r2), this.flushToUpper();
                  break;
                case "VLNEXT":
                  this.checkStartFlow(), this.nextLiteral();
                  break;
                case "VREPRINT":
                  this.checkStartFlow(), this.reprint(), this.flushToLower();
                  break;
                case "VSTART":
                  this.activateFlow(), this.flushToLower();
                  break;
                case "VSTOP":
                  this.deactivateFlow();
                  break;
                case "VINTR":
                  this.signal("SIGINT", r2);
                  break;
                case "VQUIT":
                  this.signal("SIGQUIT", r2);
                  break;
                case "VSUSP":
                  this.signal("SIGTSTP", r2);
              }
            }
            this.T.ICANON_P || this.flushToUpper();
          }, t3.prototype.writeFromUpper = function(t4) {
            if (0 == this.flowActivated) throw "Do not write anything during flowStatus is stopped";
            for (var e3 = 0, i2 = "string" == typeof t4 ? (0, o.stringToUtf8Bytes)(t4) : t4; e3 < i2.length; e3++) {
              var r2 = i2[e3];
              this.outputToLowerWithPostprocess(r2);
            }
            this.flushToLower();
          }, t3;
        })();
        e2.LineDiscipline = n;
      }, 836: (t2, e2, i) => {
        Object.defineProperty(e2, "__esModule", { value: true }), e2.openpty = e2.Slave = void 0;
        var o = i(593), r = i(287), s = i(918), n = (function() {
          function t3(t4, e3) {
            var i2 = this;
            this.ldisc = t4, this.slave = e3, this.disposables = [], this._onWrite = new o.EventEmitter(), this.onWrite = this._onWrite.register, this.fromLdiscToLowerBuffer = [], this.waitingForLower = false;
            var r2 = function() {
              if (i2.fromLdiscToLowerBuffer.length >= 1) {
                i2.waitingForLower = true;
                var t5 = new Uint8Array(i2.fromLdiscToLowerBuffer.splice(0, 4096));
                i2.fromLdiscToLowerBuffer.length <= 4096 && i2.notifyWritable(), i2._onWrite.fire([t5, r2]);
              } else i2.waitingForLower = false;
            };
            this.ldisc.onWriteToLower((function(t5) {
              var e4;
              (e4 = i2.fromLdiscToLowerBuffer).push.apply(e4, t5), i2.waitingForLower || r2();
            }));
            var s2 = e3.initFromMaster(), n2 = s2.notifyWritable, h2 = s2.notifyResize;
            this.notifyWritable = n2, this.notifyResize = h2;
          }
          return t3.prototype.activate = function(t4) {
            var e3 = this;
            this.onWrite((function(e4) {
              var i3 = e4[0], o2 = e4[1];
              return t4.write(i3, o2);
            }));
            var i2 = function(t5) {
              return e3.ldisc.writeFromLower((0, s.stringToUtf8Bytes)(t5));
            };
            this.disposables.push(t4.onData(i2), t4.onBinary(i2), t4.onResize((function(t5) {
              var i3 = t5.cols, o2 = t5.rows;
              return e3.notifyResize(o2, i3);
            })));
          }, t3.prototype.dispose = function() {
            this.disposables.forEach((function(t4) {
              return t4.dispose();
            })), this.disposables.length = 0;
          }, t3;
        })(), h = (function() {
          function t3(t4) {
            var e3 = this;
            this.ldisc = t4, this._onReadable = new o.EventEmitter(), this.onReadable = this._onReadable.register, this._onWritable = new o.EventEmitter(), this.onWritable = this._onWritable.register, this._onSignal = new o.EventEmitter(), this.onSignal = this._onSignal.register, this.fromLdiscToUpperBuffer = [], this.fromUpperToLdiscBuffer = [], this.winsize = [80, 24], this.ldisc.onWriteToUpper((function(t5) {
              var i2;
              (i2 = e3.fromLdiscToUpperBuffer).push.apply(i2, t5), e3._onReadable.fire();
            })), this.ldisc.onFlowActivated((function() {
              e3.fromUpperToLdiscBuffer.length >= 1 && (e3.ldisc.writeFromUpper(e3.fromUpperToLdiscBuffer), e3.fromUpperToLdiscBuffer.length = 0);
            })), this.ldisc.onSignalToUpper((function(t5) {
              e3._onSignal.fire(t5);
            }));
          }
          return t3.prototype.initFromMaster = function() {
            var t4 = this;
            return { notifyWritable: function() {
              return t4._onWritable.fire();
            }, notifyResize: function(e3, i2) {
              t4.winsize = [i2, e3], t4._onSignal.fire("SIGWINCH");
            } };
          }, Object.defineProperty(t3.prototype, "readable", { get: function() {
            return this.fromLdiscToUpperBuffer.length >= 1;
          }, enumerable: false, configurable: true }), t3.prototype.read = function(t4) {
            var e3 = void 0 !== t4 ? Math.min(this.fromLdiscToUpperBuffer.length, t4) : this.fromLdiscToUpperBuffer.length;
            return this.fromLdiscToUpperBuffer.splice(0, e3);
          }, Object.defineProperty(t3.prototype, "writable", { get: function() {
            return this.fromUpperToLdiscBuffer.length <= 4096;
          }, enumerable: false, configurable: true }), t3.prototype.write = function(t4) {
            var e3, i2 = "string" == typeof t4 ? (0, s.stringToUtf8Bytes)(t4) : t4;
            (e3 = this.fromUpperToLdiscBuffer).push.apply(e3, i2), this.ldisc.flow && (this.ldisc.writeFromUpper(this.fromUpperToLdiscBuffer), this.fromUpperToLdiscBuffer.length = 0);
          }, t3.prototype.ioctl = function(t4, e3) {
            switch (t4) {
              case "TCGETS":
                return this.ldisc.termios.clone();
              case "TCSETS":
                return void (this.ldisc.termios = e3);
              case "TIOCGWINSZ":
                return this.winsize;
            }
          }, t3;
        })();
        e2.Slave = h, e2.openpty = function() {
          var t3 = new r.LineDiscipline(), e3 = new h(t3);
          return { master: new n(t3, e3), slave: e3 };
        };
      }, 925: (t2, e2) => {
        Object.defineProperty(e2, "__esModule", { value: true }), e2.dataToTermios = e2.termiosToData = e2.defaultTermios = e2.Termios = e2.VEOL2 = e2.VLNEXT = e2.VWERASE = e2.VDISCARD = e2.VREPRINT = e2.VEOL = e2.VSUSP = e2.VSTOP = e2.VSTART = e2.VSWTCH = e2.VMIN = e2.VTIME = e2.VEOF = e2.VKILL = e2.VERASE = e2.VQUIT = e2.VINTR = e2.IEXTEN = e2.ECHOKE = e2.ECHOPRT = e2.ECHOCTL = e2.NOFLSH = e2.ECHONL = e2.ECHOK = e2.ECHOE = e2.ECHO = e2.ICANON = e2.ISIG = e2.XTABS = e2.TABDLY = e2.ONLRET = e2.ONOCR = e2.OCRNL = e2.ONLCR = e2.OLCUC = e2.OPOST = e2.IUTF8 = e2.IMAXBEL = e2.IXANY = e2.IXON = e2.IUCLC = e2.ICRNL = e2.IGNCR = e2.INLCR = e2.ISTRIP = void 0, e2.ISTRIP = 32, e2.INLCR = 64, e2.IGNCR = 128, e2.ICRNL = 256, e2.IUCLC = 512, e2.IXON = 1024, e2.IXANY = 2048, e2.IMAXBEL = 8192, e2.IUTF8 = 16384, e2.OPOST = 1, e2.OLCUC = 2, e2.ONLCR = 4, e2.OCRNL = 8, e2.ONOCR = 16, e2.ONLRET = 32, e2.TABDLY = 6144, e2.XTABS = 6144, e2.ISIG = 1, e2.ICANON = 2, e2.ECHO = 8, e2.ECHOE = 16, e2.ECHOK = 32, e2.ECHONL = 64, e2.NOFLSH = 128, e2.ECHOCTL = 512, e2.ECHOPRT = 1024, e2.ECHOKE = 2048, e2.IEXTEN = 32768, e2.VINTR = 0, e2.VQUIT = 1, e2.VERASE = 2, e2.VKILL = 3, e2.VEOF = 4, e2.VTIME = 5, e2.VMIN = 6, e2.VSWTCH = 7, e2.VSTART = 8, e2.VSTOP = 9, e2.VSUSP = 10, e2.VEOL = 11, e2.VREPRINT = 12, e2.VDISCARD = 13, e2.VWERASE = 14, e2.VLNEXT = 15, e2.VEOL2 = 16;
        var i = (function() {
          function t3(t4, i2, o, r, s) {
            this.iflag = t4, this.oflag = i2, this.cflag = o, this.lflag = r, this.cc = s, this.ISTRIP_P = 0 != (this.iflag & e2.ISTRIP), this.INLCR_P = 0 != (this.iflag & e2.INLCR), this.IGNCR_P = 0 != (this.iflag & e2.IGNCR), this.ICRNL_P = 0 != (this.iflag & e2.ICRNL), this.IUCLC_P = 0 != (this.iflag & e2.IUCLC), this.IXON_P = 0 != (this.iflag & e2.IXON), this.IXANY_P = 0 != (this.iflag & e2.IXANY), this.IUTF8_P = 0 != (this.iflag & e2.IUTF8), this.OPOST_P = 0 != (this.oflag & e2.OPOST), this.OLCUC_P = 0 != (this.oflag & e2.OLCUC), this.ONLCR_P = 0 != (this.oflag & e2.ONLCR), this.OCRNL_P = 0 != (this.oflag & e2.OCRNL), this.ONOCR_P = 0 != (this.oflag & e2.ONOCR), this.ONLRET_P = 0 != (this.oflag & e2.ONLRET), this.TABDLY_XTABS_P = (this.oflag & e2.TABDLY) == e2.XTABS, this.ISIG_P = 0 != (this.lflag & e2.ISIG), this.ICANON_P = 0 != (this.lflag & e2.ICANON), this.ECHO_P = 0 != (this.lflag & e2.ECHO), this.ECHOE_P = 0 != (this.lflag & e2.ECHOE), this.ECHOK_P = 0 != (this.lflag & e2.ECHOK), this.ECHONL_P = 0 != (this.lflag & e2.ECHONL), this.NOFLSH_P = 0 != (this.lflag & e2.NOFLSH), this.ECHOCTL_P = 0 != (this.lflag & e2.ECHOCTL), this.ECHOPRT_P = 0 != (this.lflag & e2.ECHOPRT), this.ECHOKE_P = 0 != (this.lflag & e2.ECHOKE), this.IEXTEN_P = 0 != (this.lflag & e2.IEXTEN), this.INTR_V = this.cc[e2.VINTR], this.QUIT_V = this.cc[e2.VQUIT], this.ERASE_V = this.cc[e2.VERASE], this.KILL_V = this.cc[e2.VKILL], this.EOF_V = this.cc[e2.VEOF], this.TIME_V = this.cc[e2.VTIME], this.MIN_V = this.cc[e2.VMIN], this.SWTCH_V = this.cc[e2.VSWTCH], this.START_V = this.cc[e2.VSTART], this.STOP_V = this.cc[e2.VSTOP], this.SUSP_V = this.cc[e2.VSUSP], this.EOL_V = this.cc[e2.VEOL], this.REPRINT_V = this.cc[e2.VREPRINT], this.DISCARD_V = this.cc[e2.VDISCARD], this.WERASE_V = this.cc[e2.VWERASE], this.LNEXT_V = this.cc[e2.VLNEXT], this.EOL2_V = this.cc[e2.VEOL2];
          }
          return t3.prototype.clone = function() {
            return new t3(this.iflag, this.oflag, this.cflag, this.lflag, this.cc.concat());
          }, t3;
        })();
        e2.Termios = i, e2.defaultTermios = new i(e2.ICRNL | e2.IXON | e2.IMAXBEL | e2.IUTF8, e2.OPOST | e2.ONLCR, 191, e2.ISIG | e2.ICANON | e2.ECHO | e2.ECHOE | e2.ECHOK | e2.ECHOCTL | e2.ECHOKE | e2.IEXTEN, [3, 28, 127, 21, 4, 0, 1, 0, 17, 19, 26, 0, 18, 15, 23, 22, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), e2.termiosToData = function(t3) {
          for (var e3 = [t3.iflag, t3.oflag, t3.cflag, t3.lflag], i2 = 0, o = 8, r = 0; r < t3.cc.length; r++) i2 |= t3.cc[r] << o, 32 == (o += 8) && (e3.push(i2), i2 = 0, o = 0);
          return e3.push(i2), e3;
        }, e2.dataToTermios = function(t3) {
          for (var e3 = [], o = 4, r = t3[o++], s = 8, n = 0; n < 32; n++) e3.push(r >> s & 255), (s += 8) >= 32 && (r = t3[o++], s = 0);
          return new i(t3[0], t3[1], t3[2], t3[3], e3);
        };
      }, 459: (t2, e2, i) => {
        Object.defineProperty(e2, "__esModule", { value: true }), e2.TtyServer = void 0;
        var o = i(925), r = (function() {
          function t3(t4) {
            var e3 = this;
            this.slave = t4, this.shared = new SharedArrayBuffer(260), this.streamCtrl = new Int32Array(this.shared, 0, 1), this.streamData = new Int32Array(this.shared, 4), this.state = "idle", this.timeoutHandler = null, this.fromWorkerBuf = [], this.toWorkerBuf = [], this.stop_ = null, t4.onWritable((function() {
              e3.fromWorkerBuf.length >= 1 && e3.feedFromWorker();
            })), t4.onReadable((function() {
              var i2;
              switch ((i2 = e3.toWorkerBuf).push.apply(i2, t4.read()), e3.state) {
                case "poll":
                  e3.waitForReadable(0);
                  break;
                case "input":
                  e3.feedToWorker(e3.toWorkerBuf.length);
              }
            })), t4.onSignal((function(t5) {
              console.info("A signal ".concat(t5, " is currently ignored"));
            }));
          }
          return t3.prototype.ack = function() {
            Atomics.store(this.streamCtrl, 0, 1), Atomics.notify(this.streamCtrl, 0), this.state = "idle";
          }, t3.prototype.feedToWorker = function(t4) {
            if ("input" != this.state) throw "worker does not wait for input";
            t4 > this.streamData.length - 1 && (t4 = this.streamData.length - 1);
            var e3 = this.toWorkerBuf.splice(0, t4);
            this.streamData[0] = e3.length, this.streamData.set(e3, 1), this.ack();
          }, t3.prototype.feedFromWorker = function() {
            if (0 == this.fromWorkerBuf.length) throw "worker does not wait for output";
            this.slave.writable && (this.ack(), this.slave.write(this.fromWorkerBuf.splice(0)));
          }, t3.prototype.waitForReadable = function(t4) {
            var e3 = this;
            if ("poll" != this.state) throw "worker does not wait for poll";
            this.timeoutHandler && (clearTimeout(this.timeoutHandler), this.timeoutHandler = null), this.toWorkerBuf.length > 0 ? (this.streamData[0] = 1, this.ack()) : t4 < 0 || (t4 > 0 ? this.timeoutHandler = setTimeout((function() {
              return e3.waitForReadable(0);
            }), 1e3 * t4) : (this.streamData[0] = 2, this.ack()));
          }, t3.prototype.start = function(t4, e3) {
            var i2 = this;
            this.stop();
            var r2 = false;
            this.stop_ = function() {
              return r2 = true;
            }, t4.onmessage = function(t5) {
              var s, n = t5.data;
              if ("object" == typeof n && n.ttyRequestType) {
                if (r2) return;
                var h = n;
                switch (h.ttyRequestType) {
                  case "read":
                    i2.state = "input", i2.toWorkerBuf.length >= 1 && i2.feedToWorker(h.length);
                    break;
                  case "write":
                    (s = i2.fromWorkerBuf).push.apply(s, h.buf), i2.feedFromWorker();
                    break;
                  case "poll":
                    i2.state = "poll", i2.waitForReadable(h.timeout);
                    break;
                  case "tcgets":
                    i2.streamData.set((0, o.termiosToData)(i2.slave.ioctl("TCGETS"))), i2.ack();
                    break;
                  case "tcsets":
                    i2.slave.ioctl("TCSETS", (0, o.dataToTermios)(h.data)), i2.ack();
                    break;
                  case "tiocgwinsz":
                    var a = i2.slave.ioctl("TIOCGWINSZ"), f = a[0], l = a[1];
                    i2.streamData[0] = f, i2.streamData[1] = l, i2.ack();
                }
              } else e3 && e3(t5);
            }, t4.postMessage(this.shared);
          }, t3.prototype.stop = function() {
            this.stop_ && this.stop_();
          }, t3;
        })();
        e2.TtyServer = r;
      }, 918: (t2, e2) => {
        Object.defineProperty(e2, "__esModule", { value: true }), e2.stringToUtf8Bytes = e2.utf8BytesToString = e2.toupper = e2.tolower = e2.isUtf8ContinuationByte = e2.iscntrl = e2.isalnum = e2.SP = e2.CR = e2.NL = e2.TAB = e2.BS = void 0, e2.BS = 8, e2.TAB = 9, e2.NL = 10, e2.CR = 13, e2.SP = 32, e2.isalnum = function(t3) {
          return 48 <= t3 && t3 <= 57 || 65 <= t3 && t3 <= 90 || 95 == t3 || 97 <= t3 && t3 <= 122;
        }, e2.iscntrl = function(t3) {
          return 0 <= t3 && t3 <= 31 && 9 != t3 || 127 == t3;
        }, e2.isUtf8ContinuationByte = function(t3) {
          return 128 == (192 & t3);
        }, e2.tolower = function(t3) {
          return 65 <= t3 && t3 <= 90 ? t3 + 32 : t3;
        }, e2.toupper = function(t3) {
          return 97 <= t3 && t3 <= 122 ? t3 - 32 : t3;
        }, e2.utf8BytesToString = function(t3) {
          for (var e3 = "", i = 0; i < t3.length; ) {
            var o = t3[i], r = void 0;
            if (o < 128) r = o;
            else if (192 == (224 & o)) {
              if (t3.length <= i + 1) break;
              r = (31 & o) << 6, r |= 63 & t3[++i];
            } else if (224 == (240 & o)) {
              if (t3.length <= i + 2) break;
              r = (15 & o) << 12, r |= (63 & t3[++i]) << 6, r |= 63 & t3[++i];
            } else if (240 == (248 & o)) {
              if (t3.length <= i + 3) break;
              r = (3 & o) << 18, r |= (63 & t3[++i]) << 12, r |= (63 & t3[++i]) << 6, r |= 63 & t3[++i];
            } else r = 65534;
            i++, e3 += String.fromCodePoint(r);
          }
          return [e3, t3.slice(i)];
        }, e2.stringToUtf8Bytes = function(t3) {
          for (var e3 = [], i = 0; i < t3.length; ) {
            var o = t3.codePointAt(i);
            o < 128 ? e3.push(o) : o < 2048 ? (e3.push(192 | o >> 6), e3.push(128 | 63 & o)) : o < 65536 ? (e3.push(224 | o >> 12), e3.push(128 | o >> 6 & 63), e3.push(128 | 63 & o)) : (e3.push(240 | o >> 18), e3.push(128 | o >> 12 & 63), e3.push(128 | o >> 6 & 63), e3.push(128 | 63 & o)), i += o >= 65536 ? 2 : 1;
          }
          return e3;
        };
      } }, e = {};
      return (function i(o) {
        var r = e[o];
        if (void 0 !== r) return r.exports;
        var s = e[o] = { exports: {} };
        return t[o].call(s.exports, s, s.exports, i), s.exports;
      })(164);
    })()));
  }
});

// packages/preview/runtime/runner.ts
init_define_PREVIEW_PARTS();
var import_xterm_pty = __toESM(require_xterm_pty(), 1);
import init from "./out.js";

// packages/preview/src/network.ts
init_define_PREVIEW_PARTS();
var simpleTypes = ["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"];
var unsafe = /[\u0000-\u0008\u000a-\u001f"():<>?@[\\\]{}\u007f]/;
function safelistedHeaders(init2) {
  const headers = new Headers();
  const entries = [];
  if (init2 instanceof Headers) init2.forEach((value, key) => entries.push([key, value]));
  else entries.push(...Array.isArray(init2) ? init2 : Object.entries(init2 ?? {}));
  for (const [key, raw] of entries) {
    const name = String(key).toLowerCase();
    const value = (Array.isArray(raw) ? raw.join(", ") : String(raw)).trim();
    if (name === "range") {
      if (/^bytes=\d+-\d*$/.test(value)) headers.set(name, value);
      continue;
    }
    if (!["accept", "accept-language", "content-language", "content-type"].includes(name)) continue;
    if (value.length > 128 || unsafe.test(value)) continue;
    if (name.endsWith("-language") && !/^[0-9A-Za-z *,\-.;=]*$/.test(value)) continue;
    if (name === "content-type" && !simpleTypes.includes(value.split(";")[0].trim().toLowerCase()))
      continue;
    headers.set(name, value);
  }
  return headers;
}
function networkFetch(allowedOrigins, fetcher) {
  const allowed2 = new Set(allowedOrigins);
  return async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (!["http:", "https:"].includes(url.protocol) || !allowed2.has(url.origin) || url.username || url.password)
      throw new Error("\uB124\uD2B8\uC6CC\uD06C \uC815\uCC45\uC774 \uCD9C\uCC98\uB97C \uCC28\uB2E8\uD588\uC2B5\uB2C8\uB2E4.");
    return fetcher(url, {
      ...options,
      headers: safelistedHeaders(options?.headers),
      credentials: "omit",
      redirect: "error",
      mode: "cors",
      signal: AbortSignal.timeout(3e4)
    });
  };
}

// packages/preview/runtime/runner.ts
var nativeFetch = globalThis.fetch.bind(globalThis);
var allowed = /* @__PURE__ */ new Set();
var ready = false;
var active = false;
var channel = "";
var workers = /* @__PURE__ */ new Set();
var NativeWorker = globalThis.Worker;
globalThis.Worker = class extends NativeWorker {
  constructor(url, options) {
    super(url, options);
    workers.add(this);
  }
};
var scope = globalThis;
scope.previewNetworkFetch = networkFetch([], nativeFetch);
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith("/preview-runtime/"))
    throw new Error("\uC2E4\uD589 \uC790\uC0B0 \uACBD\uB85C\uB97C \uD655\uC778\uD558\uC2ED\uC2DC\uC624.");
  const parts = define_PREVIEW_PARTS_default[url.pathname.slice("/preview-runtime/".length)];
  if (!parts) return asset(url, options);
  const responses = await Promise.all(parts.map((part) => asset(new URL(part, url), options)));
  const type = url.pathname.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
  return new Response(new Blob(await Promise.all(responses.map((part) => part.blob())), { type }));
};
async function asset(url, options) {
  const cache = await caches.open(`workspace-preview-wasm:${"9971190e6d8b8c2d7266c3ede9fbec94"}`);
  const cached = await cache.match(url);
  if (cached) return cached;
  const response = await nativeFetch(url, { ...options, cache: "no-store" });
  if (!response.ok) throw new Error("WASM \uC2E4\uD589 \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uC774\uBBF8\uC9C0 \uBCC0\uD658 \uC808\uCC28\uB97C \uC644\uB8CC\uD558\uC2ED\uC2DC\uC624.");
  await cache.put(url, response.clone());
  return response;
}
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function exists(path) {
  try {
    return Module.FS.readFile(path, { encoding: "utf8" });
  } catch {
    return void 0;
  }
}
async function boot(value) {
  if (!crossOriginIsolated) throw new Error("COOP\xB7COEP \uC751\uB2F5 \uD5E4\uB354\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.");
  allowed = new Set(value.allowedOrigins);
  scope.previewNetworkFetch = networkFetch(value.allowedOrigins, nativeFetch);
  const { master, slave } = (0, import_xterm_pty.openpty)();
  let bootOutput = "";
  const report = (text) => {
    bootOutput = (bootOutput + text).slice(-4096);
    parent.postMessage({ channel, id: "boot-progress", output: bootOutput }, location.origin);
  };
  master.onWrite(([data, callback]) => {
    report(new TextDecoder().decode(data));
    callback();
  });
  Module.printErr = (text) => report(text + "\n");
  Module.pty = slave;
  Module.mainScriptUrlOrBlob = new URL("./out.js", location.href).href;
  Module.locateFile = (name) => new URL(name, location.href).href;
  const readable = /* @__PURE__ */ new Set();
  slave.onReadable(() => {
    for (const notify of readable) notify();
    readable.clear();
  });
  let info = `t:${Math.round(Date.now() / 1e3)}
m: exchange
`;
  if (allowed.size) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./stack.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("\uB124\uD2B8\uC6CC\uD06C \uC2E4\uD589 \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4."));
      document.head.append(script);
    });
    const address = "http://localhost:9999/";
    Module.websocket = { url: address };
    const cert = await new Promise(
      (resolve) => Stack.Start(
        address,
        new URL("./stack-worker.js", location.href).href,
        new URL("./c2w-net-proxy.wasm.gzip", location.href).href,
        resolve
      )
    );
    info += "n:02:00:00:00:00:01\nm: .wasmenv\nenv: SSL_CERT_FILE=/.wasmenv/proxy.crt\nenv: NODE_EXTRA_CA_CERTS=/.wasmenv/proxy.crt\nenv: NODE_USE_ENV_PROXY=1\nenv: https_proxy=http://192.168.127.253:80\nenv: http_proxy=http://192.168.127.253:80\nenv: HTTPS_PROXY=http://192.168.127.253:80\nenv: HTTP_PROXY=http://192.168.127.253:80\n";
    Module.preRun.push((module) => {
      module.FS.mkdir("/.wasmenv");
      module.FS.writeFile("/.wasmenv/proxy.crt", cert);
    });
  }
  Module.preRun.push((module) => {
    module.FS.mkdir("/exchange", 448);
    if (!module.FS.analyzePath("/pack").exists) module.FS.mkdir("/pack");
    module.FS.writeFile("/pack/info", info);
    module.FS.writeFile("/exchange/initial.json", JSON.stringify(value.files));
    module.FS.writeFile("/exchange/ready", "");
    module.FS.writeFile("/exchange/request.json", "");
    module.FS.writeFile("/exchange/response.json", "");
    module.TTY.stream_ops.poll = (_stream, _timeout, notify) => {
      if (slave.readable) return 1;
      if (notify) {
        const wake = () => void 0;
        readable.add(wake);
        notify.registerCleanupFunc(() => {
          readable.delete(wake);
        });
      }
      return 0;
    };
  });
  void init(Module).catch((error) => {
    parent.postMessage({ channel, id: "boot", error: String(error) }, location.origin);
  });
  const start = Date.now();
  while (!await exists("/exchange/ready")) {
    if (Date.now() - start > 17e4) throw new Error("\uCEE8\uD14C\uC774\uB108 \uC2DC\uC791 \uC2DC\uAC04\uC774 \uCD08\uACFC\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
    await sleep(100);
  }
  ready = true;
}
window.addEventListener("pagehide", () => {
  for (const worker of workers) worker.terminate();
});
window.addEventListener("message", (event) => {
  if (event.source !== parent || event.origin !== location.origin || !event.data || typeof event.data.channel !== "string")
    return;
  if (channel && event.data.channel !== channel) return;
  channel = event.data.channel;
  const { id, type, value } = event.data;
  if (active) {
    parent.postMessage(
      { channel, id, error: "\uCEE8\uD14C\uC774\uB108\uAC00 \uB2E4\uB978 \uBA85\uB839\uC744 \uC2E4\uD589 \uC911\uC785\uB2C8\uB2E4." },
      location.origin
    );
    return;
  }
  active = true;
  void (async () => {
    if (type === "init") {
      if (ready) throw new Error("\uC774\uBBF8 \uC2DC\uC791\uD55C \uCEE8\uD14C\uC774\uB108\uC785\uB2C8\uB2E4.");
      await boot(value);
      return {};
    }
    if (!ready || type !== "execute") throw new Error("\uCEE8\uD14C\uC774\uB108\uB97C \uBA3C\uC800 \uC2DC\uC791\uD558\uC2ED\uC2DC\uC624.");
    Module.FS.writeFile("/exchange/request.tmp", JSON.stringify({ id, ...value }));
    Module.FS.rename("/exchange/request.tmp", "/exchange/request.json");
    const start = Date.now();
    while (Date.now() - start < 31e4) {
      const response = await exists("/exchange/response.json");
      let parsed;
      try {
        parsed = response ? JSON.parse(response) : void 0;
      } catch {
        parsed = void 0;
      }
      if (parsed) {
        Module.FS.writeFile("/exchange/response.json", "");
        if (parsed.error) throw new Error(String(parsed.error));
        if (parsed.id !== id) throw new Error("\uCEE8\uD14C\uC774\uB108 \uC751\uB2F5 ID\uAC00 \uB2E4\uB985\uB2C8\uB2E4.");
        return parsed;
      }
      await sleep(100);
    }
    throw new Error("\uBA85\uB839 \uC2DC\uAC04\uC774 \uCD08\uACFC\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC2E4\uD589 \uACB0\uACFC\uB97C \uD655\uC778\uD558\uC2ED\uC2DC\uC624.");
  })().then(
    (result) => parent.postMessage({ channel, id, result }, location.origin),
    (error) => parent.postMessage(
      {
        channel,
        id,
        error: error instanceof Error ? error.message : "\uCEE8\uD14C\uC774\uB108 \uC2E4\uD589\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4."
      },
      location.origin
    )
  ).finally(() => {
    active = false;
  });
});
