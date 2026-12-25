// demos/practice-packages.js — chapter 08 for practice-shell.js: packages, and the programs that look after them.
//
// There is one list of packages with two families of commands in front of it: apt and dpkg, as Debian and
// Ubuntu have them, and pacman, as Arch has it. A real computer has one of the two. A package that is installed
// is files on the made-up disk, so its program is there from that moment and gone with it. htop, fastfetch,
// neofetch and cowsay really run; of the others there is only the name.
//
// The names, versions, sizes and descriptions are the ones Arch had in December 2026.
//
// practiceShell.parts: every part gets what is inside of a new shell, and gives back what the page may ask it

(window.practiceShell.parts ||= []).push((inside) => {
  const { clock, born, DAY, HOST, KERNEL, RAM, SWAP, node, file, link, root, ELF, disk, seen, PROGRAMS, HINTS, program, versions, manual, owner, idOf, procs, comm, doing, weigh, spent, ram, memory, loads, since1, ours, send, signal, SIGNALS, kin, tick, away, nap, typed, isFront, stopJob, lookUp, logged, Usage, Fail, Killed, p2, MONTHS, WEEK } = inside;

  /* ------------------------------------------------------------------
     The list
     ------------------------------------------------------------------ */
  // name, version, size in K when it's installed and to download, core or extra, what it is, what it needs, its site,
  // its licence, and its files: a name alone is a program. The first part is installed, and + is what was asked for by name
  const ROWS = `+base|3-4|0|2|c|The packages every Practice Linux has|filesystem libgcc glibc bash coreutils diffutils file findutils gawk grep procps-ng sed shadow tar psmisc util-linux bzip2 gzip xz pacman systemd iproute2 iputils|practice.example|GPL|
bash|5.3.20-1|9820|1955|c|The GNU Bourne Again shell|readline glibc ncurses|www.gnu.org/software/bash/bash.html|GPL-3.0-or-later|bash sh /etc/skel/.bash_logout /etc/skel/.bash_profile /etc/skel/.bashrc
coreutils|9.12-3|18084|3000|c|The basic file, shell and text manipulation utilities of the GNU operating system|acl glibc gmp libcap openssl|www.gnu.org/software/coreutils|GPL-3.0-or-later|[ base32 base64 basename cat chgrp chmod chown comm cp cut date df dirname du echo env expand expr factor false fold groups head id join ln logname ls md5sum mkdir mktemp mv nice nl nohup nproc od paste printenv printf pwd readlink realpath rm rmdir seq sha1sum sha256sum sha512sum shuf sleep sort split stat sync tac tail tee test timeout touch tr true truncate tty uname unexpand uniq users wc who whoami yes
findutils|4.11.0-1|1919|526|c|GNU utilities to locate files|glibc|www.gnu.org/software/findutils|GPL-3.0-or-later|find xargs
grep|3.12-2|899|236|c|A string search utility|glibc pcre2|www.gnu.org/software/grep|GPL3|grep egrep fgrep
gawk|5.4.2-1|4364|1543|c|GNU version of awk|glibc mpfr|www.gnu.org/software/gawk|GPL-3.0-or-later|awk
sed|4.10-2|728|216|c|GNU stream editor|glibc acl|www.gnu.org/software/sed|GPL-3.0-or-later|sed
tar|1.35-5|2868|765|c|Utility used to store, backup, and transport files|glibc acl|www.gnu.org/software/tar|GPL-3.0-or-later|tar
gzip|1.15-1|171|94|c|GNU compression utility|glibc coreutils sed|www.gnu.org/software/gzip|GPL-3.0-or-later|gzip gunzip zcat
diffutils|3.12-2|1539|342|c|Utility programs used for creating patch files|glibc bash|www.gnu.org/software/diffutils|GPL-3.0-or-later|cmp diff
file|5.48-1|10783|453|c|File type identification utility|glibc bzip2 libseccomp xz zlib zstd|www.darwinsys.com/file|BSD-2-Clause-Darwin|file share/misc/magic.mgc
util-linux|2.42.4-1|20439|6523|c|Miscellaneous system utilities for Linux|coreutils file glibc libgcc ncurses pam readline zlib|github.com/util-linux/util-linux|BSD-2-Clause|cal chfn chsh column hexdump kill more newgrp nologin renice rev setsid su whereis
procps-ng|4.0.8-1|2808|1022|c|Utilities for monitoring your system and its processes|glibc ncurses|gitlab.com/procps-ng/procps|GPL|free pgrep pidof pkill ps top uptime vmstat w watch
psmisc|23.7-2|781|258|c|Miscellaneous procfs tools|ncurses|gitlab.com/psmisc/psmisc|GPL|killall pstree
systemd|262.3-1|41974|11039|c|system and service manager|acl bash dbus glibc pam libgcc libseccomp util-linux xz pcre2 openssl|www.github.com/systemd/systemd|LGPL-2.1-or-later|journalctl systemctl hostnamectl lib/systemd/systemd lib/systemd/systemd-journald lib/systemd/systemd-networkd lib/systemd/systemd-udevd lib/systemd/system/systemd-journald.service lib/systemd/system/systemd-networkd.service lib/systemd/system/systemd-udevd.service /etc/systemd/journald.conf /etc/systemd/logind.conf /etc/systemd/system.conf
filesystem|2025.10.12-1|24|15|c|Base Practice Linux files||practice.example|0BSD|/etc/group /etc/gshadow /etc/host.conf /etc/hosts /etc/ld.so.conf /etc/nsswitch.conf /etc/os-release /etc/passwd /etc/resolv.conf /etc/shadow /etc/shells /usr/share/man/man5/passwd.5.gz
glibc|2.44+r95+ga19add984c22-1|51886|10629|c|GNU C Library|filesystem|www.gnu.org/software/libc|GPL-2.0-or-later|libc.so.6 libm.so.6 getent
ncurses|6.6-2|4189|1198|c|System V Release 4.0 curses emulation library|glibc libgcc libstdc++|invisible-island.net/ncurses/ncurses.html|MIT-open-group|clear libncursesw.so.6.6
readline|8.3.6-1|1537|415|c|GNU readline library|glibc ncurses|tiswww.case.edu/php/chet/readline/rltop.html|GPL-3.0-or-later|libreadline.so.8.3 libhistory.so.8.3
zlib|1:1.4-1|229|85|c|Compression library implementing the deflate compression method found in gzip and PKZIP|glibc|www.zlib.net|Zlib|libz.so.1.4
openssl|4.1.1-1|12923|5786|c|The Open Source toolkit for cryptography and Transport Layer Security|glibc zlib zstd|www.openssl.org|Apache-2.0|openssl libcrypto.so.4 libssl.so.4
pcre2|10.50-1|8542|1837|c|A library that implements Perl 5-style regular expressions. 2nd version|bzip2 glibc readline zlib|github.com/PCRE2Project/pcre2|BSD-2-Clause|libpcre2-8.so.0.16.1
acl|2.4.0-1|345|147|c|Access control list utilities, libraries and headers|glibc|savannah.nongnu.org/projects/acl|LGPL-2.1-or-later|libacl.so.1.2.2400
xz|5.8.5-1|3079|943|c|Library and command line tools for XZ and LZMA compressed files|glibc|tukaani.org/xz|GPL-2.0-or-later|liblzma.so.5.8.5
zstd|1.6.0-1|1426|459|c|Zstandard - Fast real-time compression algorithm|glibc libgcc libstdc++ zlib xz|facebook.github.io/zstd|BSD-3-Clause|libzstd.so.1.6.0
bzip2|1.0.8-6|145|58|c|A high-quality data compression program|glibc|sourceware.org/bzip2|BSD|libbz2.so.1.0.8
shadow|4.20.5.arch1-1|3680|1202|c|Password and account management tool suite with support for shadow files and PAM|acl glibc pam|github.com/shadow-maint/shadow|0BSD|chage chpasswd gpasswd groupadd groupdel groupmod passwd useradd userdel usermod /etc/default/useradd /etc/login.defs
pam|1.7.4-1|3044|615|c|PAM (Pluggable Authentication Modules) library|glibc|http://linux-pam.org|GPL-2.0-only|libpam.so.0.85.1
libcap|2.78-1|2127|834|c|POSIX 1003.1e capabilities|glibc pam|sites.google.com/site/fullycapable|BSD-3-Clause|libcap.so.2.78
libgcc|16.2.1+r23+gd564253eb6c8-1|181|80|c|Low-level runtime library shipped by GCC|glibc|gcc.gnu.org|GPL-3.0-or-later|libgcc_s.so.1
libstdc++|16.2.1+r23+gd564253eb6c8-1|2875|862|c|C++ runtime libraries shipped by GCC|glibc libgcc|gcc.gnu.org|GPL-3.0-or-later|libstdc++.so.6.0.36
gmp|6.3.0-3|1037|443|c|A free library for arbitrary precision arithmetic|libgcc libstdc++ glibc|gmplib.org|GPL-2.0-or-later|libgmp.so.10.5.0
mpfr|4.2.2-1|1035|437|c|Multiple-precision floating-point library|glibc gmp|www.mpfr.org|GPL-3.0-or-later|libmpfr.so.6.2.2
libseccomp|2.6.2-1|313|98|c|Enhanced seccomp library|glibc|github.com/seccomp/libseccomp|LGPL-2.1-only|libseccomp.so.2.6.2
expat|2.11.0-1|568|143|c|An XML parser library|glibc|libexpat.github.io|MIT|libexpat.so.1.14.0
libffi|3.8.3-1|128|62|c|Portable foreign function interface library|glibc|sourceware.org/libffi|MIT|libffi.so.8.5.3
dbus|1.16.6-1|1035|361|c|Freedesktop.org message bus system|expat glibc|www.freedesktop.org/wiki/Software/dbus|AFL-2.1|libdbus-1.so.3.38.5
+linux|6.12.0-1|155402|155013|c|The Linux kernel and modules|coreutils|github.com/archlinux/linux|GPL-2.0-only|/boot/vmlinuz-linux
+man-db|2.13.3-1|2584|1253|c|A utility for reading man pages|bash zlib groff less libseccomp glibc|gitlab.com/man-db/man-db|GPL-2.0-or-later|apropos man whatis
groff|1.24.2-1|9329|2488|c|GNU troff text-formatting system|glibc libgcc libstdc++ perl|www.gnu.org/software/groff/groff.html|GPL-3.0-or-later|groff
perl|5.44.0-1|74035|21484|c|A highly capable, feature-rich programming language|glibc|www.perl.org|Artistic-1.0-Perl|perl
less|1:710-1|338|169|c|A terminal based program for viewing text files|glibc ncurses pcre2|www.greenwoodsoftware.com/less|GPL-3.0-or-later|less
+plocate|1.1.25-1|516|150|e|Alternative to locate, faster and compatible with mlocate's database|zstd systemd|plocate.sesse.net|GPL-2.0-or-later|locate updatedb
+which|2.26-1|31|16|c|A utility to show the full path of commands|bash glibc|savannah.gnu.org/projects/which|GPL-3.0-or-later|which
+inetutils|2.8-1|1103|317|c|A collection of common network programs|glibc pam libcap readline ncurses|www.gnu.org/software/inetutils|GPL-3.0-or-later|hostname
+nano|9.4-1|2963|646|c|Pico editor clone with enhancements|ncurses file glibc|www.nano-editor.org|GPL-3.0-or-later|nano /etc/nanorc
+tree|2.3.2-1|94|44|e|A directory listing program displaying a depth indented list of files|glibc|gitlab.com/OldManProgrammer/unix-tree|GPL-2.0-or-later|tree
+zip|3.0-14|567|174|e|Compressor/archiver for creating and modifying zipfiles|bzip2|http://www.info-zip.org/Zip.html|Info-ZIP|zip
+unzip|6.0-23|308|141|e|For extracting and viewing files in .zip archives|bzip2 bash|http://infozip.sourceforge.net/UnZip.html|custom|unzip
+sudo|1.9.17.p2-7|8039|1900|c|Give certain users the ability to run some commands as root|glibc openssl pam zlib|www.sudo.ws/sudo|custom|sudo sudoedit visudo /etc/sudoers
+cronie|1.8.0-1|237|95|e|Daemon that runs specified programs at scheduled times and related tools|pam bash|github.com/cronie-crond/cronie|BSD|sbin/crond lib/systemd/system/crond.service
iproute2|7.3.0-1|3186|1218|c|IP Routing Utilities|glibc libcap|git.kernel.org/pub/scm/network/iproute2/iproute2.git|GPL-2.0-or-later|ip ss
iputils|20250605-1|665|140|c|Network monitoring tools, including ping|libcap|github.com/iputils/iputils|BSD-3-Clause AND GPL-2.0-or-later|ping
curl|8.24.0-1|2356|1361|c|command line tool and library for transferring data with URLs|openssl zlib zstd|curl.se|curl|curl
+openssh|10.6p2-1|6926|1468|c|SSH protocol implementation for remote login, command execution and file transfer|glibc openssl pam zlib|www.openssh.com/portable.html|0BSD|ssh ssh-keygen ssh-copy-id scp sbin/sshd lib/systemd/system/sshd.service /etc/ssh/ssh_config
+bind|9.20.32-1|7322|2202|e|A complete, highly portable implementation of the DNS protocol|bash glibc libcap openssl readline xz zlib|www.isc.org/software/bind|MPL2|dig host nslookup
+wget|1.25.0-6|5834|705|e|Network utility to retrieve files from the web|glibc zlib pcre2|www.gnu.org/software/wget/wget.html|GPL-3.0-or-later|wget
+rsync|3.5.2-3|879|433|e|A fast and versatile file copying tool for remote and local files|acl openssl zlib zstd|rsync.samba.org|GPL-3.0-or-later|rsync
+ufw|0.36.2-7|528|143|e|Uncomplicated and easy to use CLI tool for managing a netfilter firewall|python|launchpad.net/ufw|GPL3|ufw /etc/default/ufw
+cups|2:2.4.21-1|13158|5315|e|OpenPrinting CUPS - daemon package|acl pam dbus systemd glibc libstdc++ libgcc|openprinting.github.io/cups|Apache-2.0|sbin/cupsd lib/systemd/system/cups.service
+firefox|162.0.2-1|315535|90614|e|Fast, Private & Safe Web Browser|bash dbus glibc libgcc libstdc++|www.firefox.com|MPL-2.0|firefox lib/firefox/firefox share/applications/firefox.desktop share/icons/hicolor/128x128/apps/firefox.png
+gnome-shell|1:51.2-1|15761|2019|e|Next generation desktop shell|bash glibc libgcc unzip|gitlab.gnome.org/GNOME/gnome-shell|GPL-3.0-or-later|gnome-shell share/applications/org.gnome.Shell.desktop
+gnome-terminal|3.60.0-1|8649|1265|e|The GNOME Terminal Emulator|glibc libgcc libstdc++|wiki.gnome.org/Apps/Terminal|GPL-3.0-or-later|gnome-terminal lib/gnome-terminal-server share/applications/org.gnome.Terminal.desktop
python|3.14.10-1|75796|13926|c|The Python programming language|bzip2 expat libffi zlib zstd|www.python.org|PSF-2.0|python3 python
pacman|7.1.0.r9.g54d9411-4|5161|970|c|A library-based package manager with dependency support|bash coreutils curl gawk glibc grep openssl systemd|www.archlinux.org/pacman|GPL-2.0-or-later|pacman /etc/pacman.conf
+apt|3.0.3-1|4400|1400|c|Commandline package manager|bash openssl xz zstd|salsa.debian.org/apt-team/apt|GPL-2.0-or-later|apt apt-cache apt-get apt-mark dpkg /etc/apt/sources.list
+mste|0.4.0-1|110.54|38.72|l|a small nano-like terminal text editor in Python|python|github.com/markart25/mste|MIT|mste lib/python3.14/site-packages/mste.py share/doc/mste/README.md

htop|3.5.3-1|421|180|e|Interactive process viewer|libcap libnl ncurses|htop.dev|GPL|htop share/applications/htop.desktop share/icons/hicolor/scalable/apps/htop.svg share/pixmaps/htop.png
libnl|3.12.0-2|2186|437|c|Library for applications dealing with netlink sockets|glibc libgcc|github.com/thom311/libnl|LGPL-2.1-only|libnl-3.so.200.26.0 libnl-genl-3.so.200.26.0
lm_sensors|1:3.6.2-1|487|134|e|Collection of user space tools for general SMBus access and hardware monitoring|bash glibc|hwmon.wiki.kernel.org/lm_sensors|GPL-2.0-only|sensors
lsof|4.99.7-1|381|155|e|Lists open files for running Unix processes|glibc|github.com/lsof-org/lsof|custom|lsof
strace|7.3-1|1710|548|e|A diagnostic, debugging and instructional userspace tracer|glibc|strace.io|LGPL-2.1-or-later|strace
fastfetch|2.73.1-1|2135|696|e|A feature-rich and performance oriented neofetch like system information tool|glibc yyjson|github.com/fastfetch-cli/fastfetch|MIT|fastfetch
yyjson|0.13.0-1|695|165|e|A high performance JSON library written in ANSI C|glibc|ibireme.github.io/yyjson|MIT|libyyjson.so.0.13.0
neofetch|7.1.0-2|336|76|e|A CLI system information tool written in BASH that supports displaying images|bash|github.com/dylanaraps/neofetch|MIT|neofetch
cowsay|3.8.4-1|38|19|e|Configurable talking cow (and a bit more)|perl|cowsay.diamonds|GPL-3.0-only|cowsay cowthink
btop|1.4.8-1|1747|611|e|A monitor of system resources, bpytop ported to C++|glibc libgcc libstdc++|github.com/aristocratos/btop|Apache-2.0|btop share/applications/btop.desktop
vim|9.2.1571-1|5550|2611|e|Vi Improved, a highly configurable, improved version of the vi text editor|vim-runtime acl glibc zlib|www.vim.org|vim|vim vi xxd share/applications/vim.desktop
vim-runtime|9.2.1571-1|40079|7916|e|Vi Improved, a highly configurable, improved version of the vi text editor (shared runtime)||www.vim.org|vim|share/vim/vim92/defaults.vim /etc/vimrc
neovim|0.13.0-1|32799|7803|e|Fork of Vim aiming to improve user experience, plugins, and GUIs|glibc libgcc|neovim.io|Apache-2.0|nvim share/applications/nvim.desktop
emacs|31.1-2|268206|76155|e|The extensible, customizable, self-documenting real-time display editor|gmp zlib|www.gnu.org/software/emacs/emacs.html|GPL-3.0-or-later|emacs share/applications/emacs.desktop
micro|2.0.15-3|13414|4454|e|Modern and intuitive terminal-based text editor|glibc|micro-editor.github.io|MIT|micro share/applications/micro.desktop
helix|25.07.1-2|211569|18739|e|A post-modern modal text editor|glibc libgcc libstdc++|helix-editor.com|MPL-2.0|helix share/applications/Helix.desktop
ed|1.22.6-1|82|54|e|A POSIX-compliant line-oriented text editor|glibc|www.gnu.org/software/ed/ed.html|GPL-2.0-only|ed red
joe|4.8-1|2151|574|e|Classic text editor|glibc ncurses|joe-editor.sourceforge.io|GPL-2.0-or-later|joe /etc/joe/joerc
kate|26.12.0-1|39188|11325|e|Advanced text editor|glibc libstdc++|apps.kde.org/kate|GPL-2.0-or-later|kate share/applications/org.kde.kate.desktop
gedit|51.1-1|12348|1940|e|Easy-to-use general-purpose text editor|glibc libgcc|gedit-text-editor.org|GPL-2.0-or-later|gedit share/applications/org.gnome.gedit.desktop
mousepad|0.7.0-1|2233|450|e|Simple text editor for Xfce||docs.xfce.org/apps/mousepad/start|GPL-2.0-or-later|mousepad share/applications/org.xfce.mousepad.desktop
gimp|3.2.8-2|154972|24392|e|GNU Image Manipulation Program|glibc libgcc libstdc++ zlib bzip2 xz|www.gimp.org|GPL-3.0-or-later|gimp share/applications/gimp.desktop
krita|6.0.5-1|202670|72172|e|Edit and paint images|glibc libgcc libstdc++ zlib|krita.org|GPL3|krita share/applications/org.kde.krita.desktop
inkscape|1.4.4-9|194908|25180|e|Professional vector graphics editor|glibc libgcc libstdc++ python readline zlib|inkscape.org|GPL|inkscape share/applications/org.inkscape.Inkscape.desktop
drawing|1.0.2-4|8090|4925|e|Basic image editor for the GNOME desktop|python|maoschanz.github.io/drawing|GPL-3.0-or-later|drawing share/applications/com.github.maoschanz.drawing.desktop
photoflare|1.7.6-1|5437|1312|e|Quick, simple but powerful Qt-based image editor inspired by PhotoFiltre|glibc libgcc libstdc++|photoflare.io|GPL-3.0-or-later|photoflare share/applications/photoflare.desktop
git|2.98.0-1|35584|7823|e|the fast distributed version control system|expat perl openssl pcre2 grep|git-scm.com|GPL-2.0-only|git
jq|1.8.2-1|481|208|e|Command-line JSON processor|glibc oniguruma|jqlang.github.io/jq|MIT|jq
oniguruma|6.9.10-3|894|221|e|A regular expressions library||github.com/kkos/oniguruma|BSD-2-Clause|libonig.so.5.5.0
ripgrep|16.0.0-1|4285|1433|e|A search tool that combines the usability of ag with the raw speed of grep|glibc libgcc pcre2|github.com/BurntSushi/ripgrep|MIT|rg
fd|10.5.2-1|3564|1193|e|Simple, fast and user-friendly alternative to find|glibc libgcc|github.com/sharkdp/fd|MIT|fd
fzf|0.76.0-1|5786|2013|e|Command-line fuzzy finder|bash glibc|github.com/junegunn/fzf|MIT|fzf
bat|0.27.0-1|7076|3082|e|Cat clone with syntax highlighting and git integration|libgcc glibc oniguruma zlib|github.com/sharkdp/bat|Apache-2.0|bat
ncdu|2.9.2-1|529|225|e|Disk usage analyzer with an ncurses interface|ncurses glibc zstd|dev.yorhel.nl/ncdu|MIT|ncdu
tmux|3.8_a-1|1475|622|e|Terminal multiplexer|libevent ncurses|github.com/tmux/tmux/wiki|BSD|tmux
libevent|2.1.13-3|1243|291|c|Event notification library|glibc openssl|libevent.org|BSD-3-Clause-Modification|libevent-2.1.so.7.0.1
zsh|5.9.3-1|7168|2376|e|A very advanced and programmable command interpreter (shell) for UNIX|pcre2 libcap|www.zsh.org|custom|zsh
fish|4.10.0-1|18954|3738|e|Smart and user friendly shell intended mostly for interactive use|glibc libgcc pcre2|fishshell.com|GPL-2.0-only|fish
gcc|16.2.1+r23+gd564253eb6c8-1|226191|59320|c|The GNU Compiler Collection - C and C++ frontends|libgcc libstdc++ glibc gmp mpfr zlib zstd|gcc.gnu.org|GPL-3.0-or-later|gcc g++
make|4.4.1-3|1701|517|c|GNU make utility to maintain groups of programs|glibc|www.gnu.org/software/make|GPL3|make
traceroute|2.1.6-1|79|39|e|Tracks the route taken by packets over an IP network|glibc|http://traceroute.sourceforge.net|GPL-2.0-only|traceroute
mtr|0.96-1|135|54|e|Combines the functionality of traceroute and ping into one tool (CLI version)|glibc libcap ncurses|www.bitwizard.nl/mtr|GPL-2.0-only|mtr
nodejs|26.15.1-1|65741|17940|e|Evented I/O for V8 javascript ("Current" release)|libffi openssl zlib zstd|nodejs.org|MIT|node
rust|1:1.100.1-2|445901|99430|e|Systems programming language focused on safety, speed and concurrency|bash gcc glibc libgcc libstdc++ openssl zlib|www.rust-lang.org|Apache-2.0|rustc cargo
go|2:1.27.5-1|232520|43428|e|Core compiler tools for the Go programming language||go.dev|BSD-3-Clause|go gofmt
shellcheck|0.12.0-9|27228|3604|e|Shell script analysis tool||www.shellcheck.net|GPL|shellcheck`;
  const CPU = inside.MACHINE === 'aarch64' ? 'arm64' : 'amd64'; // as Debian calls it
  const words = (s) => (s || '').split(' ').filter(Boolean), base = (path) => path.replace(/^.*\//, ''), over = (path) => path.replace(/\/[^/]*$/, ''), alphabet = (a, b) => (a < b ? -1 : +(a > b));
  const LIST = new Map(), have = new Map(), left = new Map(); // all there are, what is installed: { version, auto, at }, and the settings that stayed behind
  // what came out since the machine last fetched the list. Until it does so again it only knows the old one, and that has gone from the server
  const WAS = { firefox: '162.0.1-1', nano: '9.3-1', openssl: '4.1.0-1', htop: '3.5.2-1', fastfetch: '2.72.0-1', neovim: '0.12.4-1', micro: '2.0.14-2', git: '2.97.1-1' };
  const ALSO = { dnsutils: 'bind', 'bind9-dnsutils': 'bind', procps: 'procps-ng', python3: 'python', node: 'nodejs', 'openssh-server': 'openssh', 'openssh-client': 'openssh', 'iputils-ping': 'iputils', 'g++': 'gcc', rg: 'ripgrep', nvim: 'neovim', dpkg: 'apt', 'lm-sensors': 'lm_sensors', hx: 'helix' }; // other names for them
  const MORE = { htop: { lm_sensors: 'show cpu temperatures', lsof: 'show files opened by a process', strace: 'attach to a running process' }, vim: { python: 'Python language support' }, micro: { xclip: 'for copying/pasting text using X', 'wl-clipboard': 'for copying/pasting text using Wayland' }, git: { less: 'the default pager for git', openssh: 'ssh transport and crypto' } }; // what goes well with one
  ROWS.split('\n\n').forEach((part, i) => part.trim().split('\n').forEach((row) => {
    const [title, version, size, get, repo, about, deps, site, licence, files] = row.split('|'), name = title.replace(/^\+/, '');
    LIST.set(name, { name, version, size: Math.round(size * 1024), get: Math.round(get * 1024), repo: { c: 'core', e: 'extra', l: 'local' }[repo], about, deps: words(deps), site: /^http/.test(site) ? site : `https://${site}`, licence, files: words(files) });
    if (!i) have.set(name, { version: WAS[name] || version, auto: title[0] !== '+', at: born - 40 * DAY });
  }));
  if (inside.host.net) { // the Raspberry Pi has no screen, so nothing for one
    ['firefox', 'gnome-shell', 'gnome-terminal', 'cups'].forEach((n) => have.delete(n));
    for (let more = true; more;) { more = false; for (const [n, h] of have) if (h.auto && ![...have.keys()].some((x) => LIST.get(x).deps.includes(n))) { have.delete(n); more = true; } }
  }
  let fetched = false; // whether the list is a new one
  const known = (name) => (fetched ? LIST.get(name).version : WAS[name] || LIST.get(name).version), offered = () => [...LIST.values()].filter((p) => p.repo !== 'local'), short = (v) => v.replace(/^\d+:/, '');
  const newer = () => [...have].filter(([n, h]) => LIST.get(n).repo !== 'local' && h.version !== known(n)).map(([n]) => n).sort(alphabet);
  const neededBy = (name) => [...have.keys()].filter((n) => LIST.get(n).deps.includes(name)).sort(alphabet);
  const missing = (names, out = []) => { for (const d of names.flatMap((n) => LIST.get(n).deps)) if (!have.has(d) && !names.includes(d) && !out.includes(d)) { missing([d], out); if (!out.includes(d)) out.push(d); } return out; }; // what these need besides, in the order it goes in
  function idle(gone = [], all) { // what came along with something, and nothing needs any more once these are gone. all: also what was asked for by name
    const out = [...gone];
    for (let more = true; more;) { more = false; for (const [n, h] of have) if (!out.includes(n) && (h.auto || all) && neededBy(n).every((x) => out.includes(x)) && (h.auto ? true : neededBy(n).length)) { out.push(n); more = true; } }
    return out.filter((n) => !gone.includes(n));
  }

  /* ------------------------------------------------------------------
     Their files
     ------------------------------------------------------------------ */
  const paths = new Map(); // of a package: { where it goes: how it is made }
  function filesOf(name) {
    if (paths.has(name)) return paths.get(name);
    const p = LIST.get(name), out = new Map();
    let rest = p.size;
    const add = (path, make, size) => { rest -= size || 0; out.set(path, make); };
    const gz = (text, was, size) => Object.defineProperty(node('-', { data: '\x1f\ufffd\b\0', size }, root), 'gz', { enumerable: true, configurable: true, writable: false, value: { ...file(text), was } });
    const page = (cmd, path = `/usr/share/man/man1/${cmd}.1.gz`) => add(path, () => gz(PAGES[path] || (PROGRAMS[cmd] ? manual(cmd, true) : `${cmd.toUpperCase()}(1)\n\nNAME\n       ${cmd} - ${p.about}\n`), `${cmd}.1`, 700 + cmd.length * 37), 700);
    for (const f of p.files) {
      const lib = /^[^/]*\.so\.[\d.]+$/.test(f), path = f[0] === '/' ? f : lib ? `/usr/lib/${f}` : f.includes('/') ? `/usr/${f}` : `/usr/bin/${f}`, cmd = base(f);
      if (lib) { const main = f.match(/^.*?\.so\.\d+/)[0]; add(path, () => node('-', { data: ELF, size: Math.max(14208, Math.round(rest * 0.7)) }, { ...root, mode: 0o755 })); if (main !== f) add(`/usr/lib/${main}`, () => link(f, root)); }
      else if (f === 'sudoedit') { add(path, () => link('sudo', root)); page(cmd); } // sudo -e by another name
      else if (/^\/usr\/s?bin\//.test(path)) { add(path, () => program(PROGRAMS[cmd] ? cmd : 'none', cmd === base(p.files[0]) ? Math.max(14336, rest) : 14336 + cmd.length * 811)); if (!f.includes('/')) page(cmd); }
      else if (PAGES[path]) add(path, () => gz(PAGES[path], base(path).slice(0, -3), Math.round(PAGES[path].length * 0.6)));
      else if (f.endsWith('.desktop')) add(path, () => file(`[Desktop Entry]\nType=Application\nName=${name}\nComment=${p.about}\nExec=${base(p.files[0])}\n`, root), 180);
      else if (/\.(png|svg|mgc)$|vmlinuz/.test(f)) add(path, () => node('-', { data: '\ufffd\0\x01', size: Math.max(2400, Math.round(rest * 0.2)) }, root));
      else add(path, () => file(f.startsWith('/etc/') ? CONF[path] || `# ${path}\n` : `# ${name} ${p.version}\n`, root), 100);
    }
    add(`/usr/share/licenses/${name}/LICENSE`, () => file(`${p.licence}\n`, root), 20);
    paths.set(name, out);
    return out;
  }
  const CONF = {
    '/etc/pacman.conf': '# /etc/pacman.conf\n[options]\nHoldPkg     = pacman glibc\nArchitecture = auto\nColor\nCheckSpace\nParallelDownloads = 5\n#ILoveCandy\n\n[core]\nServer = https://mirror.practice.example/$repo/os/$arch\n\n[extra]\nServer = https://mirror.practice.example/$repo/os/$arch\n',
    '/etc/apt/sources.list': 'deb http://deb.practice.example stable main\n', '/etc/nanorc': '# set linenumbers\n', '/etc/default/ufw': 'IPV6=yes\nDEFAULT_INPUT_POLICY="DROP"\nDEFAULT_OUTPUT_POLICY="ACCEPT"\nDEFAULT_FORWARD_POLICY="DROP"\n', '/etc/vimrc': '" All system-wide defaults are set in $VIMRUNTIME/defaults.vim\n',
  };
  const PAGES = { // the guide opens both, to show that a name can have more than one
    '/usr/share/man/man1/passwd.1.gz': 'PASSWD(1)           User Commands\n\nNAME\n       passwd - change user password\n\nSYNOPSIS\n       passwd [options] [USER]\n\nDESCRIPTION\n       Asks for your password, and then twice for the new one. Root can give\n       every user a new one, without the old one.\n\nOPTIONS (for root, but -S)\n       -S   report password status: L is locked, NP is none, P is a password\n       -l   lock the password. With -u it works again\n       -d   delete the password: nothing is asked any more\n       -e   have a new one chosen the next time they log in\n       -x   how many days a password lasts\n       passwd --help lists the others\n\nSEE ALSO\n       passwd(5), the file: man 5 passwd\n',
    '/usr/share/man/man5/passwd.5.gz': 'PASSWD(5)           File Formats\n\nNAME\n       passwd - the password file\n\nDESCRIPTION\n       /etc/passwd has a line for each user, with seven fields and a colon\n       between them:\n\n       mark:x:1000:1000:Mark:/home/mark:/bin/bash\n\n       mark         the name\n       x            the password is in /etc/shadow, which only root can read\n       1000         the number of the user, the UID. Root is 0\n       1000         the number of their group, the GID, as in /etc/group\n       Mark         the full name, or a comment\n       /home/mark   the home directory\n       /bin/bash    the shell that starts when they log in\n\nFILES\n       /etc/passwd, /etc/shadow, /etc/group\n\nSEE ALSO\n       passwd(1), the command: man 1 passwd\n',
  };
  const folders = (list) => [...new Set(list.flatMap((f) => { const out = []; for (let d = over(f); d; d = over(d)) out.push(d); return out; }))];
  const all = (name) => { const list = [...filesOf(name).keys()]; return [...folders(list), ...list].sort(alphabet); }; // with the directories they are in
  const kidsAt = (path, make) => { let d = disk; for (const p of path.split('/').filter(Boolean)) { if (!d.kids.has(p)) { if (!make) return null; d.kids.set(p, Object.assign(node('d', { kids: new Map() }, root), make === 'old' ? null : { at: clock() }, { packed: true })); } d = d.kids.get(p); if (d.type !== 'd') return null; } return d.kids; };
  function unpack(name, at = clock()) {
    for (const [path, make] of filesOf(name)) {
      const kids = kidsAt(over(path), at ? true : 'old');
      if (!kids || (kids.has(base(path)) && (path.startsWith('/etc/') || !at))) continue; // your settings stay as they are
      const n = make();
      if (at) n.at = at;
      kids.set(base(path), n);
    }
  }
  function clear(name, settings) { // its files, and the directories that are empty then
    for (const path of filesOf(name).keys()) {
      if (path.startsWith('/etc/') && !settings) continue;
      kidsAt(over(path))?.delete(base(path));
      for (let d = over(path); d; d = over(d)) { const n = seen(d, false); if (!n?.packed || n.kids?.size) break; kidsAt(over(d)).delete(base(d)); }
    }
  }
  // What a program says to --version, and many to -V as well: the number is the one of the package that's installed.
  // $ stands for the program and # for the number. A package that isn't here says both
  const GNU = (name, year) => `$ (GNU ${name}) #\nCopyright (C) ${year} Free Software Foundation, Inc.\nLicense GPLv3+: GNU GPL version 3 or later <https://gnu.org/licenses/gpl.html>.\nThis is free software: you are free to change and redistribute it.\nThere is NO WARRANTY, to the extent permitted by law.\n`;
  const SAYS = {
    bash: '', curl: '', openssh: '', bind: '', pacman: '', python: '', rsync: '', ufw: '', wget: '', firefox: '', ncurses: '', cronie: '', cowsay: '', traceroute: '', sudo: '', shadow: '', // they answer for themselves, or don't know it
    coreutils: GNU('coreutils', 2026), grep: GNU('grep', 2025), sed: GNU('sed', 2026), diffutils: GNU('diffutils', 2025), findutils: GNU('findutils', 2026), tar: GNU('tar', 2023), inetutils: GNU('inetutils', 2026),
    gawk: 'GNU Awk #, API 4.1, PMA Avon 8-g1, (GNU MPFR 4.2.2, GNU MP 6.3.0)\nCopyright (C) 1989, 1991-2026 Free Software Foundation.\n\nThis program is free software; you can redistribute it and/or modify\nit under the terms of the GNU General Public License as published by\nthe Free Software Foundation; either version 3 of the License, or\n(at your option) any later version.\n',
    gzip: '$ (gzip) #\nCopyright (C) 2026 Free Software Foundation, Inc.\nThis is free software.  You may redistribute copies of it under the terms of\nthe GNU General Public License <https://www.gnu.org/licenses/gpl.html>.\nThere is NO WARRANTY, to the extent permitted by law.\n',
    'util-linux': '$ from util-linux #\n', 'procps-ng': '$ from procps-ng #\n', psmisc: '$ (PSmisc) #\nCopyright (C) 1993-2024 Werner Almesberger and Craig Small\n\nPSmisc comes with ABSOLUTELY NO WARRANTY.\nThis is free software, and you are welcome to redistribute it under\nthe terms of the GNU General Public License.\n',
    less: 'less # (PCRE2 regular expressions)\nCopyright (C) 1984-2026  Mark Nudelman\n\nless comes with NO WARRANTY, to the extent permitted by law.\nHome page: https://greenwoodsoftware.com/less\n', which: 'GNU which v#, Copyright (C) 1999 - 2026 Carlo Wood.\nGNU which comes with ABSOLUTELY NO WARRANTY;\nThis program is free software; your freedom to use, change\nand distribute this program is protected by the GPL.\n',
    file: 'file-#\nmagic file from /usr/share/misc/magic\n', nano: ' GNU nano, version #\n (C) 2026 the Free Software Foundation and various contributors\n Compiled options: --enable-utf8\n', tree: 'tree v# © 1996 - 2026 by Steve Baker, Thomas Moore, Francesc Rocher, Florian Sesser, Kyosuke Tokoro\n',
    glibc: '$ (GNU libc) #\nCopyright (C) 2024 Free Software Foundation, Inc.\n', iproute2: '$ utility, iproute2-#\n', iputils: '$ from iputils #\n', systemd: 'systemd #\n', openssl: 'OpenSSL #\n', groff: 'GNU groff version #\n', perl: '\nThis is perl 5, version 44, subversion 0 (v#) built for x86_64-linux-thread-multi\n',
    vim: 'VIM - Vi IMproved #\n', neovim: 'NVIM v#\n', emacs: 'GNU Emacs #\n', micro: 'Version: #\n', ed: 'GNU ed #\n', gimp: 'GNU Image Manipulation Program version #\n', inkscape: 'Inkscape #\n', git: 'git version #\n', jq: 'jq-#\n', ripgrep: 'ripgrep #\n', fzf: '#\n', fish: 'fish, version #\n', zsh: 'zsh # (x86_64-pc-linux-gnu)\n', gcc: '$ (GCC) #\nCopyright (C) 2026 Free Software Foundation, Inc.\nThis is free software; see the source for copying conditions.  There is NO\nwarranty; not even for MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.\n',
    make: 'GNU Make #\nBuilt for x86_64-pc-linux-gnu\n', nodejs: 'v#\n', go: 'go version go# linux/amd64\n', shellcheck: 'ShellCheck - shell script analysis tool\nversion: #\nlicense: GNU General Public License, version 3\nwebsite: https://www.shellcheck.net\n', btop: 'btop version: #\n', strace: 'strace -- version #\n', fastfetch: 'fastfetch # (x86_64)\n', neofetch: 'Neofetch #\n',
  };
  const SHORT = /^(util-linux|procps-ng|psmisc|grep|gawk|gzip|man-db|sudo|nano|less|which|iputils|iproute2|htop|tmux|ripgrep|fd|bat|fzf|jq|strace|rust|git|gcc|make|zsh|fish|cronie|file)$/;
  versions.push((name, how, many) => {
    if (!/^(--version|-V|version)$/.test(how)) return null;
    const by = [...have.keys()].find((n) => filesOf(n).has(`/usr/bin/${name}`)), says = SAYS[by] ?? '$ #\n';
    if (!by || !says || (how !== '--version' && !(how === '-V' && SHORT.test(by)) && !(by === 'go' && how === 'version' && many < 2)) || (/^iputils$|^tmux$|^lsof$/.test(by) && how[1] === '-') || (by === 'go' && how !== 'version') || (name === 'ip' && how !== '-V')) return null;
    const v = have.get(by).version.replace(/^\d+:/, '').replace(/-[^-]*$/, '').replace(/\+.*/, '').replace(/^(1\.9\.\d+)\.p/, '$1p').replace('_', '').replace(/^(9\.2)\.(\d+)$/, '$1 (2026 Feb 14)\nIncluded patches: 1-$2').replace(/^(\d{3})(\.\d+)$/, `$1 (${have.get(by).version})`);
    return says.replace(/\$/g, () => name).replace(/#/g, () => v).replace('gzip (gzip)', 'gzip');
  });
  PROGRAMS.none = [(io) => { const by = [...have.keys()].find((n) => filesOf(n).has(`/usr/bin/${io.name}`)) || io.name; io.fds.err.write(`${io.name}: ${by} is installed, but this practice shell can’t run it${EDITORS.includes(by) ? `. mste opens a file here: mste ${fileOf(io.args)}` : ''}\n`); return 1; }, 'a program that is only here by name', '', '', true];
  const fileOf = (args) => args.find((a) => !/^[-+]/.test(a)) || 'notes.txt', EDITORS = ['vim', 'neovim', 'emacs', 'micro', 'helix', 'joe', 'kate', 'gedit', 'mousepad'];
  // a command that isn't there, but a package has it. Debian and Ubuntu say so in the same words
  HINTS.push((name, args = []) => { const p = offered().find((x) => !have.has(x.name) && x.files.includes(name)); return p && (EDITORS.includes(p.name) && name !== 'xxd' ? `${name}: not in this practice shell. mste opens a file here, and so does nano: mste ${fileOf(args)}\n` : `Command '${name}' not found, but can be installed with:\nsudo apt install ${p.name}\n`); });

  /* ------------------------------------------------------------------
     What apt and pacman have in common
     ------------------------------------------------------------------ */
  let holder = null; // who is changing something. Only one at a time can
  const did = (io, what) => { (io.did ||= []).push(what); io.fds.note?.({ did: io.did }); }; // for the exercises
  const isRoot = () => !inside.sh.uid, note = (path, text) => { const kids = kidsAt(over(path), true); if (!kids.has(base(path))) kids.set(base(path), Object.assign(file('', root), { at: clock() })); const n = kids.get(base(path)); n.data += text; n.at = clock(); };
  const when = (at = clock()) => { const d = new Date(at); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }, clockOf = (at = clock()) => { const d = new Date(at); return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };
  // each of the two writes down what it did, as the real ones do
  const zone = () => { const m = -new Date(clock()).getTimezoneOffset(); return `${m < 0 ? '-' : '+'}${p2(Math.floor(Math.abs(m) / 60))}${p2(Math.abs(m) % 60)}`; }, journal = (text, who = 'ALPM') => note('/var/log/pacman.log', `[${when()}T${clockOf()}${zone()}] [${who}] ${text}\n`);
  function put(io, name, auto) {
    const had = have.get(name), v = known(name);
    if (had) clear(name);
    unpack(name);
    left.delete(name);
    have.set(name, { version: v, auto: had ? had.auto : auto, at: clock() });
    did(io, `+${name}`);
    if (io.name === 'pacman') journal(!had ? `installed ${name} (${v})` : had.version === v ? `reinstalled ${name} (${v})` : `upgraded ${name} (${had.version} -> ${v})`); else note('/var/log/dpkg.log', `${when()} ${clockOf()} ${had ? `upgrade ${name}:${CPU} ${had.version} ${v}` : `install ${name}:${CPU} <none> ${v}`}\n`);
  }
  function take(io, name, settings) {
    const { version } = have.get(name);
    clear(name, settings);
    have.delete(name);
    if (!settings && [...filesOf(name).keys()].some((f) => f.startsWith('/etc/'))) left.set(name, version);
    did(io, `-${name}`);
    if (io.name === 'pacman') journal(`removed ${name} (${version})`); else note('/var/log/dpkg.log', `${when()} ${clockOf()} remove ${name}:${CPU} ${version} <none>\n`);
  }
  async function agreed(io, q) { // Enter alone is a yes
    io.out(`${q} [Y/n] `);
    let a;
    if (io.fds.in.tty) a = await typed(); else { [a, io.fds.in.text] = [io.fds.in.text.split('\n')[0], io.fds.in.text.replace(/^[^\n]*\n?/, '')]; io.line(); }
    return a != null && (io.fds.in.tty || a !== '') && /^\s*(y(es)?)?\s*$/i.test(a);
  }
  const sum = (names, key) => names.reduce((n, x) => n + LIST.get(x)[key], 0), grouped = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
  const matches = (io, patterns, p) => patterns.every((t) => { let r; try { r = new RegExp(t, 'i'); } catch { r = null; } return r ? r.test(p.name) || r.test(p.about) : `${p.name} ${p.about}`.includes(t); });

  /* ------------------------------------------------------------------
     apt, the way Debian 13 has it. apt-get still says it the older way
     ------------------------------------------------------------------ */
  const DEB = 'http://deb.practice.example', ESSENTIAL = new Set('base bash coreutils diffutils filesystem findutils glibc grep gzip ncurses perl sed systemd tar util-linux apt'.split(' ')), FREE = 169867264 * 1024;
  const kB = (n) => { for (let i = 0, v = Math.abs(n); ; i++, v /= 1000) if (v < 1e4) return `${v < 100 && i ? v.toFixed(1) : grouped(Math.round(v))} ${['', 'k', 'M', 'G'][i]}B`; }; // in thousands, where pacman counts by 1024
  const inRows = (io, names, code) => { const wide = Math.max(20, (io.tty ? inside.host.width?.() : 80) || 80); let row = '', out = ''; for (const n of names) { if (row && row.length + n.length + 2 > wide) { out += `${row}\n`; row = ''; } row += `  ${n}`; } return `${out}${row}`.replace(/\S+/g, (n) => (code && io.tty ? `\x1b[${code}m${n}\x1b[m` : n)); };
  const debOf = (name, v = known(name)) => `${name}_${short(v)}_${CPU}.deb`;

  async function holding(io, act) { // while someone else is at it this waits, and pacman gives up
    const me = { pid: inside.pid(), name: io.name };
    for (let i = 0; holder; i++) { io.out(`${i ? '\r' : ''}Waiting for cache lock: Could not get lock /var/lib/dpkg/lock-frontend. It is held by process ${holder.pid} (${holder.name})... ${i}s`); await nap(1000); if (!holder) io.line(); }
    holder = me;
    try { return await act(); } finally { if (holder === me) holder = null; }
  }

  async function apt(io) {
    const old = io.name !== 'apt', [o, [what, ...asked]] = io.opts('yqsfmVano:t:', { yes: 'y', 'assume-yes': 'y', quiet: 'q', simulate: 's', 'dry-run': 's', installed: 'I', upgradable: 'U', upgradeable: 'U', 'manual-installed': 'M', purge: 'P', reinstall: 'R', 'names-only': 'n', 'all-versions': 'a', 'fix-broken': 'f', 'no-install-recommends': '', 'no-install-suggests': '', 'only-upgrade': '', 'auto-remove': 'A', autoremove: 'A' });
    const oops = (...texts) => { texts.forEach((t) => io.fds.err.write(`${old ? 'E' : io.tty ? '\x1b[1;31mError:\x1b[m' : 'Error:'}${old ? ':' : ''} ${t}\n`)); return 100; }, locked = () => oops('Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)', 'Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?');
    if (!old && !io.tty && /^(list|search|show|update|install|remove|upgrade)$/.test(what)) io.fds.err.write('\nWARNING: apt does not have a stable CLI interface. Use with caution in scripts.\n\n');

    // what is going to happen, whether that's all right, and then it happens
    async function change({ install = [], extra = [], upgrade = [], remove = [], settings = false, all: every = false, from = new Map() }) {
      const into = [...extra, ...install], fetch = [...into, ...upgrade], out = [...remove].sort(alphabet), rest = newer().filter((n) => !upgrade.includes(n) && !remove.includes(n)).length, spare = idle(remove).sort(alphabet), get = sum(fetch.filter((n) => !from.has(n)), 'get'), more = sum(into, 'size') + Math.round(sum(upgrade, 'size') / 900) - sum(remove, 'size');
      const good = [...new Set(install.flatMap((n) => Object.keys(MORE[n] || {})))].filter((n) => !have.has(n) && !into.includes(n)).sort(alphabet), them = spare.length > 1 ? 'them' : 'it', s = (title, names, code) => { if (names.length) io.out(`${title}\n${inRows(io, names, code)}\n${old ? '' : '\n'}`); };
      if (spare.length && !/^auto/.test(what)) io.out(`The following package${spare.length > 1 ? 's were' : ' was'} automatically installed and ${spare.length > 1 ? 'are' : 'is'} no longer required:\n${inRows(io, spare)}\nUse 'sudo ${io.name} autoremove' to remove ${them}.\n${old ? '' : '\n'}`);
      if (old) {
        s('The following additional packages will be installed:', [...extra].sort(alphabet));
        s('Suggested packages:', good);
        s(`The following packages will be REMOVED:`, settings ? out.map((n) => `${n}*`) : out);
        s('The following NEW packages will be installed:', [...into].sort(alphabet));
        s('The following packages will be upgraded:', [...upgrade].sort(alphabet));
        io.line(`${upgrade.length} upgraded, ${into.length} newly installed, ${remove.length} to remove and ${rest} not upgraded.`);
      } else {
        s('Upgrading:', [...upgrade].sort(alphabet), 32);
        s('Installing:', [...install].sort(alphabet), 32);
        s('Installing dependencies:', [...extra].sort(alphabet), 32);
        s('Suggested packages:', good);
        s('REMOVING:', settings ? out.map((n) => `${n}*`) : out, 31);
        io.line(`Summary:\n  Upgrading: ${upgrade.length}, Installing: ${into.length}, Removing: ${remove.length}, Not Upgrading: ${rest}`);
      }
      if (!fetch.length && !remove.length) return 0;
      if (old && get) io.line(`Need to get ${kB(get)} of archives.`);
      if (old) io.line(more < 0 ? `After this operation, ${kB(more)} disk space will be freed.` : `After this operation, ${kB(more)} of additional disk space will be used.`); else io.out(`${get ? `  Download size: ${kB(get)}\n` : ''}  ${more < 0 ? `Freed space: ${kB(more)}` : `Space needed: ${kB(more)} / ${kB(FREE)} available`}\n\n`);
      if (o.s) { remove.forEach((n) => io.line(`Remv ${n} [${have.get(n).version}]`)); fetch.forEach((n) => io.line(`Inst ${n}${have.has(n) ? ` [${have.get(n).version}]` : ''} (${known(n)} stable [${CPU}])`)); fetch.forEach((n) => io.line(`Conf ${n} (${known(n)} stable [${CPU}])`)); return 0; }
      if (!o.y && (extra.length || remove.length || every) && !(await agreed(io, old ? 'Do you want to continue?' : 'Continue?'))) { io.line('Abort.'); return 1; }

      const began = clock(), lost = [];
      for (const [i, n] of fetch.entries()) {
        await nap(90 + Math.min(900, LIST.get(n).get / 7e4));
        if (from.has(n)) io.line(`Get:${i + 1} ${from.get(n)} ${n} ${CPU} ${known(n)} [${kB(LIST.get(n).get)}]`);
        else if (WAS[n] && !fetched) { io.line(`Err:${i + 1} ${DEB} stable/main ${CPU} ${n} ${CPU} ${known(n)}\n  404  Not Found [IP: 192.0.2.80 80]`); lost.push(n); } else io.line(`Get:${i + 1} ${DEB} stable/main ${CPU} ${n} ${CPU} ${known(n)} [${kB(LIST.get(n).get)}]`);
      }
      if (lost.length) return oops(...lost.map((n) => `Failed to fetch ${DEB}/pool/main/${n[0]}/${n}/${debOf(n)}  404  Not Found [IP: 192.0.2.80 80]`), `Unable to fetch some archives, maybe run ${io.name} update or try with --fix-missing?`);
      const took = Math.max(1, clock() - began);
      if (get) io.line(`Fetched ${kB(get)} in ${Math.round(took / 1000)}s (${kB((get / took) * 1000)}/s)`);
      await installed(io, { remove, settings, fetch, extra, bar: !old });
      return 0;
    }

    // the names that were given, as packages. null: one of them is unknown
    const from = new Map();
    const meant = () => {
      const out = [], no = [];
      for (const a of asked) {
        if (a.includes('/')) { const n = inside.at(a); if (!n?.pack || n.pack.kind !== 'deb') no.push(n ? `Unsupported file ${a} given on commandline` : `Unsupported file ${a} given on commandline`); else { out.push(n.pack.name); from.set(n.pack.name, inside.absolute(a)); io.line(`Note, selecting '${n.pack.name}' instead of '${a}'`); } }
        else if (ALSO[a]) { io.line(`Note, selecting '${ALSO[a]}' instead of '${a}'`); out.push(ALSO[a]); } else if (LIST.has(a) && (have.has(a) || left.has(a) || LIST.get(a).repo !== 'local')) out.push(a); else no.push(`Unable to locate package ${a}`);
      }
      if (no.length) { oops(...no); return null; }
      return [...new Set(out)];
    };
    const slow = async () => { if (old) { for (const t of ['Reading package lists', 'Building dependency tree', 'Reading state information']) { io.out(`${t}...`); await nap(40); io.line(' Done'); } } else await nap(120); };

    switch (what) {
      case 'update': {
        if (inside.sh.uid) return oops('Could not open lock file /var/lib/apt/lists/lock - open (13: Permission denied)', 'Unable to lock directory /var/lib/apt/lists/');
        return holding(io, async () => {
          const began = clock();
          await nap(300);
          if (fetched) io.line(`Hit:1 ${DEB} stable InRelease`); else {
            io.line(`Get:1 ${DEB} stable InRelease [142 kB]`);
            await nap(700);
            io.line(`Get:2 ${DEB} stable/main ${CPU} Packages [9,386 kB]`);
            await nap(500);
            const took = clock() - began;
            io.line(`Fetched 9,528 kB in ${Math.round(took / 1000)}s (${kB((9528e3 / took) * 1000)}/s)`);
          }
          fetched = true;
          await slow();
          const n = newer().length;
          if (!old) io.line(n ? `${n} package${n > 1 ? 's' : ''} can be upgraded. Run 'apt list --upgradable' to see ${n > 1 ? 'them' : 'it'}.` : 'All packages are up to date.');
          did(io, 'fetched');
          return 0;
        });
      }
      case 'install': case 'reinstall': {
        if (inside.sh.uid && !o.s) return locked();
        return holding(io, async () => {
          await slow();
          const want = meant();
          if (!want) return 100;
          const again = o.R || what === 'reinstall', ups = want.filter((n) => have.has(n) && (again || newer().includes(n))), install = want.filter((n) => !have.has(n));
          for (const n of want) if (have.has(n) && !ups.includes(n)) { const h = have.get(n); io.line(`${n} is already the newest version (${h.version}).`); if (h.auto) { h.auto = false; io.line(`${n} set to manually installed.`); } }
          return change({ install, extra: missing(install), upgrade: ups, from });
        });
      }
      case 'remove': case 'purge': case 'autoremove': case 'autopurge': {
        if (inside.sh.uid && !o.s) return locked();
        return holding(io, async () => {
          await slow();
          const want = meant(), settings = !!o.P || /purge/.test(what);
          if (!want) return 100;
          for (const n of want) if (!have.has(n) && !(settings && left.has(n))) io.line(`Package '${n}' is not installed, so not removed`);
          const gone = want.filter((n) => have.has(n));
          for (let i = 0; i < gone.length; i++) neededBy(gone[i]).forEach((n) => { if (!gone.includes(n)) gone.push(n); }); // and what can't do without them
          const vital = gone.filter((n) => ESSENTIAL.has(n)).sort(alphabet);
          if (vital.length) { io.out(`${old ? 'The following packages will be REMOVED:' : 'REMOVING:'}\n${inRows(io, [...gone].sort(alphabet), 31)}\n\n`); return oops('Removing essential system-critical packages is not permitted. This might break the system.'); }
          const only = want.filter((n) => settings && left.has(n));
          only.forEach((n) => { io.line(`Purging configuration files for ${n} (${left.get(n)}) ...`); clear(n, true); left.delete(n); });
          if (only.length && !gone.length) return 0;
          return change({ remove: [...gone, ...(/^auto/.test(what) || o.A ? idle(gone) : [])], settings });
        });
      }
      case 'upgrade': case 'full-upgrade': case 'dist-upgrade': {
        if (inside.sh.uid && !o.s) return locked();
        return holding(io, async () => { await slow(); return change({ upgrade: newer(), all: true }); });
      }
      case 'list': {
        const fits = asked.map((a) => new RegExp(`^${a.replace(/[.+]/g, '\\$&').replace(/\*/g, '.*')}$`)), ups = newer();
        if (!o.q) io.line(`Listing...${io.tty ? ' Done' : ''}`);
        for (const { name, repo } of [...LIST.values()].sort((a, b) => alphabet(a.name, b.name))) {
          const h = have.get(name);
          if ((repo === 'local' && !h) || ((o.I || o.M) && !h) || (o.M && h.auto) || (o.U && !ups.includes(name)) || (fits.length && !fits.some((f) => f.test(name)))) continue;
          io.line(`${titled(io, name, h, ups)}${tagged(name, h, ups)}`);
        }
        return 0;
      }
      case 'search': {
        if (!asked.length) return oops('You must give at least one search pattern');
        const ups = newer();
        await nap(150);
        for (const p of offered().sort((a, b) => alphabet(a.name, b.name))) if (o.n ? asked.every((t) => p.name.includes(t)) : matches(io, asked, p)) { const h = have.get(p.name); if (io.name === 'apt-cache') io.line(`${p.name} - ${p.about}`); else io.line(`${titled(io, p.name, h, ups)}${tagged(p.name, h, ups)}\n  ${p.about}\n`); }
        return 0;
      }
      case 'show': case 'info': {
        if (!asked.length) return oops('No packages found');
        for (const a of asked) {
          const p = LIST.get(ALSO[a] || a), h = p && have.get(p.name);
          if (!p || (p.repo === 'local' && !h)) { io.fds.err.write(`${old ? 'N' : 'Notice'}: Unable to locate package ${a}\n`); oops('No packages found'); io.code = 100; continue; }
          const good = Object.keys(MORE[p.name] || {});
          io.line(`Package: ${p.name}\nVersion: ${p.repo === 'local' ? h.version : known(p.name)}\nPriority: ${ESSENTIAL.has(p.name) ? 'required' : 'optional'}\n${ESSENTIAL.has(p.name) ? 'Essential: yes\n' : ''}Section: ${p.repo}\nMaintainer: ${p.name === 'mste' ? 'markart25' : 'Practice Linux <packages@practice.example>'}\nInstalled-Size: ${kB(p.size)}\n${p.deps.length ? `Depends: ${p.deps.join(', ')}\n` : ''}${good.length ? `Suggests: ${good.join(', ')}\n` : ''}Homepage: ${p.site}\nDownload-Size: ${kB(p.get)}\n${h ? `APT-Manual-Installed: ${h.auto ? 'no' : 'yes'}\n` : ''}APT-Sources: ${p.repo === 'local' || (h && h.version !== known(p.name)) ? '/var/lib/dpkg/status' : `${DEB} stable/main ${CPU} Packages`}\nDescription: ${p.about}\n`);
        }
        return io.code;
      }
      case 'depends': case 'rdepends': for (const a of asked) { const p = LIST.get(ALSO[a] || a); if (!p) return oops('No packages found'); io.line(p.name); if (what === 'depends') { p.deps.forEach((d) => io.line(`  Depends: ${d}`)); Object.keys(MORE[p.name] || {}).forEach((d) => io.line(`  Suggests: ${d}`)); } else { io.line('Reverse Depends:'); offered().filter((x) => x.deps.includes(p.name)).forEach((x) => io.line(`  Depends: ${x.name}`)); } } return 0;
      case 'policy': for (const a of asked) { const p = LIST.get(ALSO[a] || a); if (p) io.line(`${p.name}:\n  Installed: ${have.get(p.name)?.version || '(none)'}\n  Candidate: ${known(p.name)}\n  Version table:\n ${have.get(p.name)?.version === known(p.name) ? '***' : '   '} ${known(p.name)} 500\n        500 ${DEB} stable/main ${CPU} Packages`); } return 0;
      case 'download': {
        const want = meant();
        if (!want) return 100;
        for (const [i, n] of want.entries()) { if (WAS[n] && !fetched) return oops(`Failed to fetch ${DEB}/pool/main/${n[0]}/${n}/${debOf(n)}  404  Not Found [IP: 192.0.2.80 80]`); await nap(300); io.line(`Get:${i + 1} ${DEB} stable/main ${CPU} ${n} ${CPU} ${known(n)} [${kB(LIST.get(n).get)}]`); inside.save(debOf(n), { data: '!<arch>\ndebian-binary\0', size: LIST.get(n).get, pack: { name: n, kind: 'deb', version: known(n) } }); }
        return 0;
      }
      case 'clean': case 'autoclean': return inside.sh.uid ? locked() : 0;
      case 'moo': io.line('                 (__) \n                 (oo) \n           /------\\/ \n          / |    ||   \n         *  /\\---/\\ \n            ~~   ~~   \n..."Have you mooed today?"...'); return 0;
      case undefined: io.line(`apt ${short(LIST.get('apt').version).split('-')[0]} (${CPU})\nUsage: ${io.name} [options] command\n\n${manual('apt').split('\n\n').slice(1).join('\n\n').trimEnd()}\n${io.name === 'apt-cache' ? '' : `${' '.repeat(40)}This APT has Super Cow Powers.`}`); return 0;
      default: return oops(`Invalid operation ${what}`);
    }
  }
  const titled = (io, name, h, ups) => `${io.tty ? `\x1b[32m${name}\x1b[m` : name}/${LIST.get(name).repo === 'local' ? 'now' : `stable${h && !ups.includes(name) ? ',now' : ''}`} ${LIST.get(name).repo === 'local' ? h.version : known(name)} ${CPU}`;
  const tagged = (name, h, ups) => (!h ? '' : ups.includes(name) ? ` [upgradable from: ${h.version}]` : ` [installed${LIST.get(name).repo === 'local' ? ',local' : h.auto ? ',automatic' : ''}]`);

  // what dpkg says while it puts packages in and takes them out. bar: how far it is, on the last line
  async function installed(io, { remove = [], settings, fetch = [], extra = [], bar }) {
    const steps = remove.length + fetch.length * 2 + 1;
    let n = 0, counted = false;
    const line = async (text, step, ms = 70) => {
      if (!bar || !io.tty) { io.line(text); if (step) await nap(ms); return; }
      n += step;
      const part = n / (steps + 1), wide = Math.max(8, Math.min(100, inside.host.width?.() || 80) - 19), full = Math.floor(part * wide);
      io.out(`\r\x1b[K${text}\nProgress: [${String(Math.round(part * 100)).padStart(3)}%] [${'#'.repeat(full)}${'.'.repeat(wide - full)}]`);
      if (step) await nap(ms);
    };
    const count = () => { if (counted) return ''; counted = true; return `(Reading database ... ${[...have.keys()].reduce((k, x) => k + all(x).length, 0) + 24000} files and directories currently installed.)\n`; };
    for (const x of remove) { const { version } = have.get(x); await line(`${count()}Removing ${x} (${version}) ...`, 1, 130); take(io, x, settings); if (settings && [...filesOf(x).keys()].some((f) => f.startsWith('/etc/'))) await line(`Purging configuration files for ${x} (${version}) ...`, 0); }
    for (const [i, x] of fetch.entries()) {
      const had = have.get(x)?.version, v = known(x);
      if (!had) await line(`Selecting previously unselected package ${x}.`, 0);
      await line(`${count()}Preparing to unpack .../${fetch.length > 1 ? `${i}-` : ''}${debOf(x)} ...`, 0);
      await line(`Unpacking ${x} (${v}) ${had ? `over (${had}) ` : ''}...`, 1, 90 + Math.min(700, LIST.get(x).size / 3e5));
      put(io, x, extra.includes(x));
    }
    for (const x of fetch) await line(`Setting up ${x} (${have.get(x).version}) ...`, 1);
    if (have.has('man-db')) await line(`Processing triggers for man-db (${have.get('man-db').version}) ...`, 1, 160);
    if (bar && io.tty) io.out('\r\x1b[K');
  }

  async function dpkg(io) {
    const [o, rest] = io.opts('lLsSirPVG', { list: 'l', listfiles: 'L', status: 's', search: 'S', install: 'i', remove: 'r', purge: 'P', version: 'V', 'get-selections': 'G', 'print-architecture': 'A' }), say = (t) => { io.fds.err.write(`${t}\n`); io.code = 1; };
    if (o.A) { io.line(CPU); return 0; }
    if (o.V) { io.line(`Debian 'dpkg' package management program version 1.22.21 (${CPU}).`); return 0; }
    if (o.l || o.G) {
      const fits = rest.map((a) => new RegExp(`^${a.replace(/[.+]/g, '\\$&').replace(/\*/g, '.*')}$`)), list = [...LIST.values()].filter((p) => (have.has(p.name) || left.has(p.name)) && (!fits.length || fits.some((f) => f.test(p.name)))).sort((a, b) => alphabet(a.name, b.name));
      if (!list.length && rest.length) { rest.forEach((a) => say(`dpkg-query: no packages found matching ${a}`)); return 1; }
      if (o.G) { list.forEach((p) => io.line(`${p.name.padEnd(48)}${have.has(p.name) ? 'install' : 'deinstall'}`)); return 0; }
      const v = (p) => have.get(p.name)?.version || left.get(p.name), a = Math.max(14, ...list.map((p) => p.name.length)), b = Math.max(12, ...list.map((p) => v(p).length)), wide = io.tty ? Math.max(24, (inside.host.width?.() || 80) - a - b - 19) : 999;
      io.line(`Desired=Unknown/Install/Remove/Purge/Hold\n| Status=Not/Inst/Conf-files/Unpacked/halF-conf/Half-inst/trig-aWait/Trig-pend\n|/ Err?=(none)/Reinst-required (Status,Err: uppercase=bad)\n||/ ${'Name'.padEnd(a)} ${'Version'.padEnd(b)} Architecture Description\n+++-${'='.repeat(a)}-${'='.repeat(b)}-${'='.repeat(12)}-${'='.repeat(Math.min(wide, 41))}`);
      list.forEach((p) => io.line(`${have.has(p.name) ? 'ii' : 'rc'}  ${p.name.padEnd(a)} ${v(p).padEnd(b)} ${CPU}        ${p.about.slice(0, wide)}`));
      return 0;
    }
    if (o.L || o.s) {
      if (!rest.length) return say(`dpkg-query: error: --${o.L ? 'listfiles' : 'status'} needs at least one package name argument`) || 2;
      rest.forEach((n, i) => {
        if (i) io.line();
        const p = LIST.get(n), h = have.get(n);
        if (o.L) { if (h) io.line(['/.', ...all(n)].join('\n')); else say(`dpkg-query: package '${n}' is not installed\nUse dpkg --contents (= dpkg-deb --contents) to list archive files contents.`); return; }
        if (!h) say(`dpkg-query: package '${n}' is not installed and no information is available\nUse dpkg --info (= dpkg-deb --info) to examine archive files.`); else io.line(`Package: ${n}\nStatus: install ok installed\nPriority: ${ESSENTIAL.has(n) ? 'required' : 'optional'}\nSection: ${p.repo}\nInstalled-Size: ${Math.round(p.size / 1024)}\nMaintainer: ${n === 'mste' ? 'markart25' : 'Practice Linux <packages@practice.example>'}\nArchitecture: ${CPU}\nVersion: ${h.version}\n${p.deps.length ? `Depends: ${p.deps.join(', ')}\n` : ''}Description: ${p.about}\nHomepage: ${p.site}`);
      });
      return io.code;
    }
    if (o.S) {
      if (!rest.length) return say('dpkg-query: error: --search needs at least one file name pattern argument') || 2;
      for (const a of rest) {
        const r = /[*?[]/.test(a) ? new RegExp(`^${a.replace(/[.+$^(){}|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`) : null, hits = [...have.keys()].sort(alphabet).flatMap((n) => all(n).filter((f) => (r ? r.test(f) : a[0] === '/' ? f === a : f.includes(a))).map((f) => [n, f])), by = new Map();
        hits.forEach(([n, f]) => by.set(f, [...(by.get(f) || []), n]));
        if (!hits.length) say(`dpkg-query: no path found matching pattern ${a}`); else by.forEach((names, f) => io.line(`${names.join(', ')}: ${f}`));
      }
      return io.code;
    }
    if (o.i || o.r || o.P) {
      if (inside.sh.uid) { say('dpkg: error: requested operation requires superuser privilege'); return 2; }
      if (!rest.length) { say(`dpkg: error: --${o.i ? 'install' : o.r ? 'remove' : 'purge'} needs at least one package ${o.i ? 'archive file argument' : 'name argument'}`); return 2; }
      return holding(io, async () => {
        for (const a of rest) {
          const n = o.i ? inside.at(a)?.pack?.name : a, act = o.i ? 'install' : o.r ? 'remove' : 'purge', stuck = (why, last) => say(`dpkg: ${why}\ndpkg: error processing package ${n} (--${act}):\n ${last}\nErrors were encountered while processing:\n ${n}`);
          if (o.i && !n) { say(`dpkg: error: cannot access archive '${a}': No such file or directory`); return 2; }
          if (o.i) { const no = missing([n]); if (no.length) { stuck(`dependency problems prevent configuration of ${n}:\n${no.map((d) => ` ${n} depends on ${d}; however:\n  Package ${d} is not installed.\n`).join('')}`, 'dependency problems - leaving unconfigured'); continue; } await installed(io, { fetch: [n] }); continue; }
          if (!have.has(n)) { if (o.P && left.has(n)) { io.line(`Purging configuration files for ${n} (${left.get(n)}) ...`); clear(n, true); left.delete(n); } else io.fds.err.write(`dpkg: warning: ignoring request to remove ${n} which isn't installed\n`); continue; }
          if (ESSENTIAL.has(n)) { stuck(`error processing package ${n} (--${act}):`, 'this is an essential package; it should not be removed'); continue; }
          const by = neededBy(n).filter((x) => !rest.includes(x));
          if (by.length) stuck(`dependency problems prevent removal of ${n}:\n${by.map((x) => ` ${x} depends on ${n}.\n`).join('')}`, 'dependency problems - not removing'); else await installed(io, { remove: [n], settings: !!o.P });
        }
        return io.code;
      });
    }
    say('dpkg: error: need an action option\n\nUse dpkg --help for help. For packages from the list there is apt.');
    return 2;
  }
  function mark(io) {
    const [, [what, ...names]] = io.opts('y'), list = (f) => [...have].filter(f).map(([n]) => n).sort(alphabet);
    if (what === 'showmanual' || what === 'showauto') { list(([n, h]) => h.auto === (what === 'showauto') && (!names.length || names.includes(n))).forEach((n) => io.line(n)); return 0; }
    if (what !== 'auto' && what !== 'manual') { io.fds.err.write(what ? `E: Invalid operation ${what}\n` : 'E: Say what to do: showmanual, showauto, manual or auto\n'); return 100; }
    if (inside.sh.uid) { io.fds.err.write('E: Could not create temporary file for /var/lib/apt/extended_states - mkstemp (13: Permission denied)\nE: Failed to write temporary StateFile /var/lib/apt/extended_states\n'); return 100; }
    for (const n of names) { const h = have.get(n), auto = what === 'auto'; if (!h) { io.fds.err.write(`E: Unable to locate package ${n}\n`); io.code = 100; } else { io.line(h.auto === auto ? `${n} was already set to ${auto ? 'automatically' : 'manually'} installed.` : `${n} set to ${auto ? 'automatically' : 'manually'} installed.`); h.auto = auto; } }
    return io.code;
  }

  /* ------------------------------------------------------------------
     pacman
     ------------------------------------------------------------------ */
  const CACHE = '/var/cache/pacman/pkg', LOCK = '/var/lib/pacman/db.lck', archOf = (name, v = known(name)) => `${name}-${v}-${name === 'mste' ? 'any' : inside.MACHINE}`;
  const inK = (bytes, unit) => { let v = bytes, i = 0; const U = ['B', 'KiB', 'MiB', 'GiB']; while (unit ? U[i] !== unit : v > 2048) { v /= 1024; i++; } return [v.toFixed(2), U[i]]; }, MiB = (n) => `${(n / 1048576).toFixed(2)} MiB`;
  const stamped = (at) => { const d = new Date(at); return `${WEEK[d.getDay()]} ${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${clockOf(at)} ${d.getFullYear()}`; };
  async function pacman(io) {
    const NAMES = 'yusilcwqgedtokmnp', conf = seen('/etc/pacman.conf')?.data || '';
    let o, rest;
    try { [o, rest] = io.opts(`SQRUTDFVh${NAMES}C:`, { sync: 'S', query: 'Q', remove: 'R', upgrade: 'U', files: 'F', database: 'D', deptest: 'T', version: 'V', help: 'h', refresh: 'y', sysupgrade: 'u', search: 's', info: 'i', list: 'l', clean: 'c', downloadonly: 'w', quiet: 'q', groups: 'g', explicit: 'e', deps: 'd', unrequired: 't', owns: 'o', check: 'k', foreign: 'm', native: 'n', recursive: 's', nosave: 'n', cascade: 'c', unneeded: 'u', print: 'p', file: 'p', noconfirm: 'Y', needed: 'N', asdeps: 'A', asexplicit: 'E', color: 'C' }); } catch (e) { if (!(e instanceof Usage) || !e.exit) throw e; io.fds.err.write(`${e.message.split(/, or not|\n/)[0]}\n`); return 1; }
    const paints = io.tty && (o.C ? o.C !== 'never' : /^\s*Color\b/m.test(conf)), c = (code, t) => (paints ? `\x1b[${code}m${t}\x1b[m` : t), say = (t) => io.line(`${c('1;34', '::')} ${c(1, t)}`);
    const bad = (...t) => { t.forEach((x) => io.fds.err.write(`${c('1;31', 'error:')} ${x}\n`)); return 1; }, warn = (t) => io.fds.err.write(`${c('1;33', 'warning:')} ${t}\n`), many = (k) => (o.all || []).filter(([x]) => x === k).length;
    const ops = 'SQRUTDF'.split('').filter((k) => o[k]);
    if (o.V) { io.out('\n .--.                  Pacman v7.1.0 - libalpm v16.0.1\n/ _.-\' .-.  .-.  .-.   Copyright (C) 2006-2025 Pacman Development Team\n\\  \'-. \'-\'  \'-\'  \'-\'   Copyright (C) 2002-2006 Judd Vinet\n \'--\'\n                       This program may be freely redistributed under\n                       the terms of the GNU General Public License.\n\n'); return 0; }
    if (o.h && !ops.length) { io.out(`usage:  pacman <operation> [...]\noperations:\n    pacman {-h --help}\n    pacman {-V --version}\n    pacman {-D --database} <options> <package(s)>\n    pacman {-F --files}    [options] [file(s)]\n    pacman {-Q --query}    [options] [package(s)]\n    pacman {-R --remove}   [options] <package(s)>\n    pacman {-S --sync}     [options] [package(s)]\n    pacman {-T --deptest}  [options] [package(s)]\n    pacman {-U --upgrade}  [options] <file(s)>\n\nman pacman has the options this practice shell knows\n`); return 0; }
    if (!ops.length) return bad('no operation specified (use -h for help)');
    if (ops.length > 1) return bad('only one operation may be used at a time');
    const wide = Math.max(24, Math.min(120, inside.host.width?.() || 80)), info = Math.max(Math.min(50, wide - 6), Math.floor(wide * 0.6)), candy = /^\s*ILoveCandy\b/m.test(conf);
    // a bar that fills. Of a pipe or a file it leaves only the words
    async function bar(text, ms, right = () => '') {
      if (!io.tty) { io.line(text.replace(/^\(\d+\/\d+\) /, '').trimEnd() + (text[0] === '(' ? '...' : '')); return; }
      const long = Math.max(0, wide - info - 8), frames = Math.max(2, Math.round(ms / 45));
      for (let i = 0; i <= frames; i++) {
        const part = i / frames, full = Math.floor(part * long), r = right(part), l = text.length > info - r.length - 1 ? `${text.slice(0, Math.max(0, info - r.length - 4))}...` : text;
        const mouth = [...Array(long).keys()].map((k) => (k < full || part === 1 ? '-' : k === full ? c('1;33', i % 2 ? 'c' : 'C') : (long - k) % 3 ? ' ' : 'o')).join('');
        io.out(`${l.padEnd(info - r.length)}${r}${long ? ` [${candy ? mouth : '#'.repeat(full) + '-'.repeat(long - full)}]` : ''} ${String(Math.round(part * 100)).padStart(3)}%${i < frames ? '\r' : '\n'}`);
        if (i < frames) await nap(ms / frames);
      }
    }
    const takes = (bytes) => 160 + Math.min(1300, bytes / 5e4);
    const down = (label, bytes, ms = takes(bytes), rate = (bytes / ms) * 1000) => {
      const [v, u] = inK(bytes);
      return bar(` ${label}`, ms, (part) => {
        const [n, per] = inK(rate * (0.8 + 0.2 * part)), left1 = Math.round((ms / 1000) * (1 - part));
        return info < 50 ? ` ${(+v).toFixed(1)} ${u}` : ` ${(+v * part).toFixed(1).padStart(7)} ${u.padStart(3)}  ${(+n).toFixed(n < 9.995 ? 2 : n < 99.95 ? 1 : 0).padStart(4)} ${per.padStart(3)}/s 00:${p2(left1)}`;
      });
    };
    const locked = async (act, what) => { // the lock is a file. If pacman is killed it stays, and you have to take it away yourself
      if (seen(LOCK)) { bad(`failed to ${what || 'init transaction'} (unable to lock database)`); if (!what) { bad('could not lock database: File exists'); io.fds.err.write(`  if you're sure a package manager is not already\n  running, you can remove ${LOCK}\n`); } return 1; }
      kidsAt(over(LOCK), true).set(base(LOCK), Object.assign(file('', root), { at: clock() }));
      holder = { pid: inside.pid(), name: 'pacman' };
      let left1 = true;
      try { return await act(); } catch (e) { if (e instanceof Killed && e.sig === 'KILL') left1 = false; else if (e instanceof Killed && e.sig === 'INT') io.line('\nInterrupt signal received\n'); throw e; } finally { holder = null; if (left1) kidsAt(over(LOCK))?.delete(base(LOCK)); }
    };
    const line = (label, list) => { const at = label.length + 1, out = ['']; for (const x of list) { if (at + out[out.length - 1].length + x.length + 2 > wide && out[out.length - 1]) out.push(''); out[out.length - 1] += `${out[out.length - 1] ? '  ' : ''}${x}`; } return `${c(1, label)} ${out.join(`\n${' '.repeat(at)}`)}`; };
    const totals = (rows) => { const a = Math.max(...rows.map(([l]) => l.length)) + 2, b = Math.max(...rows.map(([, v]) => v.length)); io.out(`${rows.map(([l, v]) => `${c(1, l)}${' '.repeat(a - l.length)}${v.padStart(b)}`).join('\n')}\n\n`); };
    const yes = async (q) => { if (o.Y) { io.line(`${c('1;34', '::')} ${c(1, `${q} [Y/n]`)} `); return true; } return agreed(io, `${c('1;34', '::')} ${c(1, q)}`); };
    const hooks = async (names) => {
      const one = (end) => names.some((n) => LIST.get(n).files.some((f) => f.endsWith(end))), l = [...(one('.service') ? [['30-systemd-daemon-reload-system', 'Reloading system manager configuration...']] : []), ['35-systemd-update', 'Arming ConditionNeedsUpdate...'], ...(one('.desktop') ? [['update-desktop-database', 'Updating the desktop file MIME type cache...']] : [])];
      journal('transaction completed');
      say('Running post-transaction hooks...');
      for (const [i, [name, t]] of l.entries()) { io.line(`(${i + 1}/${l.length}) ${t}`); journal(`running '${name}.hook'...`); await nap(80); }
    };

    // puts packages in, new ones and new versions. files: where a package comes from when that isn't the server
    async function commit(names, { extra = [], files = new Map(), auto = false } = {}) {
      const list = [...extra, ...names], ups = list.filter((n) => have.has(n)), get = sum(list.filter((n) => !files.has(n) && !seen(`${CACHE}/${archOf(n)}.pkg.tar.zst`)), 'get'), size = sum(list, 'size'), of = `(${list.length}/${list.length})`;
      io.out(`resolving dependencies...\n`);
      await nap(120);
      io.out(`looking for conflicting packages...\n\n${line(`Packages (${list.length})`, list.map((n) => `${n}-${known(n)}`))}\n\n`);
      totals([...(get ? [['Total Download Size:', MiB(get)]] : []), ...(o.w ? [] : [['Total Installed Size:', MiB(size)]]), ...(ups.length && !o.w ? [['Net Upgrade Size:', MiB(sum(list.filter((n) => !have.has(n)), 'size') + sum(ups, 'size') / 900)]] : [])]);
      if (!(await yes(o.w ? 'Proceed with download?' : 'Proceed with installation?'))) return 1;
      const lost = [], fetch = list.filter((n) => !files.has(n) && !seen(`${CACHE}/${archOf(n)}.pkg.tar.zst`));
      if (fetch.length) {
        say('Retrieving packages...');
        for (const n of fetch) {
          if (WAS[n] && !fetched) { await nap(200); bad(`failed retrieving file '${archOf(n)}.pkg.tar.zst' from mirror.practice.example : The requested URL returned error: 404`); lost.push(n); continue; }
          await down(archOf(n), LIST.get(n).get);
          kidsAt(CACHE, true).set(`${archOf(n)}.pkg.tar.zst`, Object.assign(node('-', { data: '(\ufffd/\ufffd\0', size: LIST.get(n).get, pack: { name: n, kind: 'arch', version: known(n) } }, root), { at: clock() }));
        }
        if (lost.length) { warn('failed to retrieve some files'); bad('failed to commit transaction (failed to retrieve some files)'); io.line('Errors occurred, no packages were upgraded.'); return 1; }
        if (fetch.length > 1 && io.tty) await down(`Total ${of}`, get, 200, (get / fetch.reduce((ms, n) => ms + takes(LIST.get(n).get), 0)) * 1000);
      }
      for (const t of ['checking keys in keyring', 'checking package integrity', 'loading package files', 'checking for file conflicts', 'checking available disk space'].slice(0, o.w ? 2 : 5)) await bar(`${of} ${t}`, 90);
      if (o.w) return 0;
      say('Processing package changes...');
      journal('transaction started');
      for (const [i, n] of list.entries()) {
        const had = have.get(n)?.version;
        await bar(`(${i + 1}/${list.length}) ${had ? (had === known(n) ? 'reinstalling' : 'upgrading') : 'installing'} ${n}`, 110 + Math.min(900, LIST.get(n).size / 3e5));
        put(io, n, auto || extra.includes(n));
        if (o.E) have.get(n).auto = false;
        const good = Object.entries(MORE[n] || {});
        if (!had && good.length) io.out(`${c(1, `Optional dependencies for ${n}`)}\n${good.map(([k, v]) => `    ${k}: ${v}${have.has(k) ? ' [installed]' : ''}\n`).join('')}`);
      }
      await hooks(list);
      return 0;
    }
    const shown = (p, h) => `${c('1;35', `${p.repo}/`)}${c(1, p.name)} ${c('1;32', known(p.name))}${h ? c('1;36', ` [installed${h.version === known(p.name) ? '' : `: ${h.version}`}]`) : ''}`;
    const about = (p, h, v) => { // -Si and -Qi
      const by = [...have.keys()].filter((n) => LIST.get(n).deps.includes(p.name)).sort(alphabet), list = (l) => l.join('  ') || 'None', good = Object.entries(MORE[p.name] || {}), get = inK(p.get), size = inK(p.size, h ? '' : get[1]), built = born - (20 + ((p.size / 1024 + p.name.length * 7) % 90)) * DAY;
      const rows = [...(h ? [] : [['Repository', p.repo]]), ['Name', p.name], ['Version', v], ['Description', p.about], ['Architecture', p.name === 'mste' || p.name === 'base' ? 'any' : inside.MACHINE], ['URL', p.site], ['Licenses', p.licence], ['Groups', 'None'], ['Provides', 'None'], ['Depends On', list(p.deps)], ['Optional Deps', good.length ? good.map(([k, t]) => `${k}: ${t}${have.has(k) ? ' [installed]' : ''}`).join(`\n${' '.repeat(18)}`) : 'None'], ...(h ? [['Required By', list(by)], ['Optional For', list([...have.keys()].filter((n) => p.name in (MORE[n] || {})))]] : []), ['Conflicts With', 'None'], ['Replaces', 'None'], ...(h ? [] : [['Download Size', get.join(' ')]]), ['Installed Size', size.join(' ')], ['Packager', p.name === 'mste' ? 'Unknown Packager' : 'Practice Linux <packages@practice.example>'], ['Build Date', stamped(built)], ...(h ? [['Install Date', stamped(h.at)], ['Install Reason', h.auto ? 'Installed as a dependency for another package' : 'Explicitly installed'], ['Install Script', 'No']] : []), ['Validated By', p.name === 'mste' ? 'None' : h ? 'Signature' : 'SHA-256 Sum  Signature']];
      const wrap = (t) => { // words go to the next line as pacman puts them there, and a list has two blanks between its names
        const names = t.includes('  '), gap = names ? '  ' : ' ';
        let to = 18;
        return t.split(gap).map((w, k) => { if (k && to + w.length + gap.length + names > wide) { to = 18 + w.length; return `\n${' '.repeat(18)}${w}`; } to += w.length + (k ? gap.length : 0); return (k ? gap : '') + w; }).join('');
      };
      io.line(`${rows.map(([k, t]) => `${c(1, `${k.padEnd(16)}:`)} ${io.tty && !t.includes('\n') ? wrap(t) : t}`).join('\n')}\n`);
    };

    if (o.Q) {
      if (o.p) { for (const f of rest) { const n = inside.at(f); if (!n?.pack) bad(`could not load package '${f}': ${n ? 'Unrecognized archive format' : 'No such file or directory'}`); else if (o.i) about(LIST.get(n.pack.name), null, n.pack.version); else if (o.l) all(n.pack.name).forEach((x) => io.line(`${n.pack.name} ${x}`)); else io.line(`${n.pack.name} ${n.pack.version}`); } return io.code || +rest.some((f) => !inside.at(f)?.pack); }
      if (o.o) {
        if (!rest.length) return bad('no targets specified (use -h for help)');
        let code = 0;
        for (const a of rest) {
          const path = a.includes('/') ? a : lookUp(a)?.path, real = path && inside.real(path);
          const owners = real ? [...have.keys()].sort(alphabet).filter((n) => all(n).includes(real)) : [];
          if (!path) { code = bad(`failed to find '${a}' in PATH: No such file or directory`); continue; }
          if (!owners.length) code = bad(`No package owns ${real || path}`);
          owners.forEach((n) => io.line(o.q ? n : `${real}${seen(real)?.type === 'd' ? '/' : ''} is owned by ${c(1, n)} ${c('1;32', have.get(n).version)}`));
        }
        return code;
      }
      const ups = newer();
      if (o.s) { const hits = [...have].map(([n]) => LIST.get(n)).filter((p) => matches(io, rest, p)).sort((a, b) => alphabet(a.name, b.name)); hits.forEach((p) => io.line(o.q ? p.name : `${c('1;35', 'local/')}${c(1, p.name)} ${c('1;32', have.get(p.name).version)}\n    ${p.about}`)); return +!hits.length; }
      const names = rest.length ? rest : [...have.keys()].sort(alphabet);
      let code = 0, any = false;
      for (const n of names) {
        const h = have.get(n), p = LIST.get(n);
        if (!h) { code = bad(`package '${n}' was not found`); continue; }
        if ((o.e && h.auto) || (o.d && !h.auto) || (o.t && neededBy(n).length) || (o.m && p.repo !== 'local') || (o.n && p.repo === 'local') || (o.u && !ups.includes(n))) continue;
        any = true;
        if (o.i) about(p, h, h.version);
        else if (o.l) all(n).forEach((f) => io.line(o.q ? f : `${c(1, n)} ${f}${seen(f, false)?.type === 'd' ? '/' : ''}`));
        else if (o.k) { const list = all(n), no = list.filter((f) => !seen(f, false)); no.forEach((f) => warn(`${n}: ${f} (No such file or directory)`)); io.line(`${c(1, `${n}:`)} ${list.length} total files, ${no.length} missing file${no.length === 1 ? '' : 's'}`); if (no.length) code = 1; }
        else io.line(o.q ? n : `${c(1, n)} ${c('1;32', h.version)}${o.u ? ` -> ${c('1;32', known(n))}` : ''}`);
      }
      return code || +(!any && !!(o.e || o.d || o.t || o.m || o.n || o.u));
    }
    if (o.T) { const no = rest.filter((n) => !have.has(n.replace(/[<>=].*/, ''))); no.forEach((n) => io.line(n)); return no.length ? 127 : 0; }
    if (o.F && !o.y) { let code = +!!rest.length; for (const p of offered()) { const hits = o.l ? (rest.includes(p.name) ? all(p.name) : []) : all(p.name).filter((f) => rest.some((a) => (a.includes('/') ? f.slice(1) === a.replace(/^\//, '') : base(f) === a && filesOf(p.name).has(f)))); if (hits.length) { code = 0; if (o.l) hits.forEach((f) => io.line(`${c(1, p.name)} ${f.slice(1)}`)); else io.line(`${shown(p, have.get(p.name))}\n${hits.map((f) => `    ${f.slice(1)}`).join('\n')}`); } } return code; }
    if (o.S && o.s) { const hits = offered().filter((p) => matches(io, rest, p)).sort((a, b) => alphabet(a.repo, b.repo) || alphabet(a.name, b.name)); hits.forEach((p) => io.line(o.q ? p.name : `${shown(p, have.get(p.name))}\n    ${p.about}`)); return +!hits.length; }
    if (o.S && o.i) { let code = 0; for (const n of rest.length ? rest : offered().map((p) => p.name)) { const p = LIST.get(n.replace(/^(core|extra)\//, '')); if (!p || p.repo === 'local') code = bad(`package '${n}' was not found`); else about(p, null, known(p.name)); } return code; }
    if (o.S && o.l) { offered().filter((p) => !rest.length || rest.includes(p.repo)).sort((a, b) => alphabet(a.repo, b.repo) || alphabet(a.name, b.name)).forEach((p) => { const h = have.get(p.name); io.line(o.q ? p.name : `${c('1;35', p.repo)} ${c(1, p.name)} ${c('1;32', known(p.name))}${h ? c('1;36', ` [installed${h.version === known(p.name) ? '' : `: ${h.version}`}]`) : ''}`); }); return 0; }
    if (o.S && o.g) return +!!rest.length;
    if (o.S && o.p) { const no = rest.filter((n) => !LIST.has(n) || LIST.get(n).repo === 'local'); if (no.length) return bad(...no.map((n) => `target not found: ${n}`)); [...missing(rest), ...rest].forEach((n) => io.line(`https://mirror.practice.example/${LIST.get(n).repo}/os/${inside.MACHINE}/${archOf(n)}.pkg.tar.zst`)); return 0; }
    if (!rest.length && !(o.S && (o.y || o.u || o.c)) && !o.F) return bad('no targets specified (use -h for help)');
    if (inside.sh.uid) return bad('you cannot perform this operation unless you are root.');
    journal(`Running '${['pacman', ...io.args].join(' ')}'`, 'PACMAN');

    if (o.D) { let code = 0; for (const n of rest) { const h = have.get(n); if (!h) code = bad(`could not set install reason for package ${n} (could not find or read package)`); else if (o.A || o.E) { h.auto = !!o.A; io.line(`${n}: install reason has been set to '${o.A ? 'installed as dependency' : 'explicitly installed'}'`); } } return code; }
    if (o.S && o.c) {
      return locked(async () => {
        const kids = kidsAt(CACHE, true), gone = [...kids].filter(([, n]) => many('c') > 1 || !have.has(n.pack?.name) || n.pack.version !== have.get(n.pack.name).version);
        if (many('c') < 2) io.line(`Packages to keep:\n  All locally installed packages\n`);
        io.line(`Cache directory: ${CACHE}/`);
        if (await yes(many('c') > 1 ? 'Do you want to remove ALL files from cache?' : 'Do you want to remove all other packages from cache?')) { io.line(many('c') > 1 ? 'removing all files from cache...' : 'removing old packages from cache...'); gone.forEach(([k]) => kids.delete(k)); }
        return 0;
      });
    }
    if (o.R) {
      const no = rest.filter((n) => !have.has(n));
      if (no.length) return bad(...no.map((n) => `target not found: ${n}`));
      const gone = [...new Set(rest)];
      if (o.c) for (let i = 0; i < gone.length; i++) neededBy(gone[i]).forEach((n) => { if (!gone.includes(n)) gone.push(n); });
      if (o.u) for (const n of [...gone]) if (neededBy(n).some((x) => !gone.includes(x))) gone.splice(gone.indexOf(n), 1);
      if (o.s) { const under = new Set(gone); under.forEach((n) => LIST.get(n).deps.forEach((d) => under.add(d))); gone.push(...idle(gone, many('s') > 1).filter((n) => under.has(n))); }
      if (o.p) { gone.forEach((n) => io.line(`${n}-${have.get(n).version}`)); return 0; }
      return locked(async () => {
        io.line('checking dependencies...');
        await nap(120);
        const breaks = gone.flatMap((n) => neededBy(n).filter((x) => !gone.includes(x)).map((x) => `:: removing ${n} breaks dependency '${n}' required by ${x}`));
        if (breaks.length) { bad('failed to prepare transaction (could not satisfy dependencies)'); breaks.forEach((b) => io.fds.err.write(`${paints ? b.replace('::', '\x1b[1;34m::\x1b[m') : b}\n`)); return 1; }
        const good = gone.flatMap((n) => [...have.keys()].filter((x) => !gone.includes(x) && n in (MORE[x] || {})).map((x) => `:: ${x} optionally requires ${n}: ${MORE[x][n]}`));
        if (good.length) io.line(`${good.join('\n')}`);
        io.out(`\n${line(`Packages (${gone.length})`, [...gone].reverse().map((n) => `${n}-${have.get(n).version}`))}\n\n`);
        totals([['Total Removed Size:', MiB(sum(gone, 'size'))]]);
        if (!(await yes('Do you want to remove these packages?'))) return 1;
        say('Processing package changes...');
        journal('transaction started');
        for (const [i, n] of gone.entries()) { await bar(`(${i + 1}/${gone.length}) removing ${n}`, 110); take(io, n, !!o.n); if (!o.n) { clear(n, true); left.delete(n); } }
        await hooks(gone);
        return 0;
      });
    }
    if (o.U) {
      const files = new Map();
      for (const f of rest) { const n = inside.at(f); if (!n?.pack || n.pack.kind !== 'arch') return bad(`'${f}': ${n ? 'missing or invalid package' : 'could not find or read package'}`); files.set(n.pack.name, f); }
      return locked(async () => { io.line('loading packages...'); return commit([...files.keys()], { files, extra: missing([...files.keys()]), auto: !!o.A }); });
    }
    if (o.y) { say('Synchronizing package databases...'); journal('synchronizing package lists', 'PACMAN'); }
    return locked(async () => { // -S, with -y and -u, and -Fy
      if (o.y) {
        const ext = o.F ? '.files' : '';
        if (fetched && many('y') < 2) ['core', 'extra'].forEach((r) => io.line(` ${r}${ext} is up to date`)); else { await down(`core${ext}`, 121446); await down(`extra${ext}`, 8283750); }
        fetched = true;
        did(io, 'fetched');
        if (o.F) return 0;
      }
      const names = [...new Set(rest.map((n) => n.replace(/^(core|extra)\//, '')))], no = names.filter((n) => !LIST.has(n) || LIST.get(n).repo === 'local');
      if (no.length) return bad(...no.map((n) => `target not found: ${n}`));
      if (o.u) { say('Starting full system upgrade...'); journal('starting full system upgrade', 'PACMAN'); names.push(...newer().filter((n) => !names.includes(n))); }
      const want = names.filter((n) => { const h = have.get(n); if (h?.version !== known(n)) return true; if (o.u && !rest.includes(n)) return false; warn(`${n}-${h.version} is up to date -- ${o.N ? 'skipping' : 'reinstalling'}`); return !o.N; });
      if (!want.length) { if (o.u || o.N) io.line(' there is nothing to do'); return 0; }
      want.forEach((n) => { const h = have.get(n); if (h?.auto && rest.includes(n)) h.auto = !!o.A; });
      return commit(want, { extra: missing(want), auto: !!o.A });
    }, o.y && 'synchronize all databases');
  }

  /* ------------------------------------------------------------------
     htop: top with bars, colours, a tree, and arrows to choose with
     ------------------------------------------------------------------ */
  const T = (code, t) => (t ? `\x1b[${code}m${t}\x1b[m` : ''), G = (k) => (k < 1000 ? `${Math.round(k)}K` : k < 1023488 ? `${(k / 1024).toFixed(k < 102400 ? 1 : 0)}M` : `${(k / 1048576).toFixed(k < 1.04e7 ? 2 : 1)}G`);
  const amount = (k) => { const n = k < 1e5 ? String(k) : k < 1023488 ? `${Math.round(k / 1024)}M` : `${(k / 1048576).toFixed(k < 1.04e8 ? 1 : 0)}G`, s = n.padStart(5), i = s.length - n.length; return n.endsWith('G') ? T(32, s) : n.endsWith('M') ? T(36, s) : n.length > 3 ? T(36, s.slice(0, i + n.length - 3)) + s.slice(-3) : s; }; // the thousands in a colour of their own, to tell a big number at once
  const timed = (ms) => { const s = ms / 1000, m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h${p2(m % 60)}:${p2(Math.floor(s) % 60)}` : `${m}:${p2(Math.floor(s) % 60)}.${p2(Math.floor(ms / 10) % 100)}`; };
  // what there is room for: from so many letters across, its title, how wide, and what it says about a process
  const COLUMNS = [
    [0, 'PID', 7, (p) => String(p.pid).padStart(7), (p) => p.pid], [50, 'USER', 10, (p) => owner(p.uid).slice(0, 10).padEnd(10), (p) => owner(p.uid)],
    [72, 'PRI', 3, (p) => String(20 + p.nice).padStart(3), (p) => p.nice], [62, 'NI', 3, (p) => T(p.nice > 0 ? 32 : p.nice < 0 ? 31 : 90, String(p.nice).padStart(3)), (p) => p.nice],
    [72, 'VIRT', 5, (p) => amount(weigh(p)[1]), (p) => -weigh(p)[1]], [44, 'RES', 5, (p) => amount(weigh(p)[0]), (p) => -weigh(p)[0]], [78, 'PRIV', 5, (p) => amount(Math.round(weigh(p)[0] * 0.38)), (p) => -weigh(p)[0]],
    [0, 'S', 1, (p) => T({ R: 32, T: 31 }[doing(p)] || 90, doing(p)), (p) => doing(p)], [0, 'CPU%', 5, (p) => (p.now < 0.05 ? T(90, '  0.0') : p.now.toFixed(1).padStart(5)), (p) => -p.now], [0, 'MEM%', 4, (p) => (ram(p) < 0.05 ? T(90, ' 0.0') : ram(p).toFixed(1).padStart(4)), (p) => -ram(p)],
    [66, 'TIME+', 8, (p) => timed(spent(p)).padStart(8), (p) => -spent(p)], [0, 'Command', 0, null, (p) => p.args.join(' ')],
  ];
  const HELP = [['↑ ↓ PgUp PgDn', 'choose a process'], ['F3 /', 'search for one by its name'], ['F4 \\', 'show only those with this in their name'], ['F5 t', 'as a tree: who started whom'], ['F6 >', 'what to sort by. A click on a title does it too'], ['P M T N', 'sort by processor, memory, time or PID'], ['I', 'the other way round'], ['F7 ]', 'nice -1: a bigger share, only for root'], ['F8 [', 'nice +1: a smaller share'], ['F9 k', 'send it a signal, SIGTERM to end it'], ['u', 'only the processes of one user'], ['K', 'the threads of the kernel too'], ['p', 'without the path of the program'], ['F10 q', 'quit']];
  const TOUCH = [['a line', 'choose that process'], ['a title', 'sort by it'], ['Find', 'search for a name'], ['Tree', 'who started whom'], ['Sort', 'by any of the columns'], ['Kill', 'send it a signal'], ['M P', 'by memory, by processor'], ['q', 'quit']]; // on a phone, where there is no F5
  async function htop(io) {
    const [o] = io.opts('d:u:p:s:tCVh', { delay: 'd', user: 'u', pid: 'p', 'sort-key': 's', tree: 't', version: 'V', 'no-color': 'C' }), page = io.fds.out.tty && io.fds.in.tty ? inside.host.screen?.(true) : null;
    if (o.V) { io.line(`htop ${LIST.get('htop').version}-practice`); return 0; }
    let who = o.u ? idOf('passwd', o.u) : null, by = COLUMNS.find((x) => x[1].toLowerCase().startsWith(({ percent_cpu: 'cpu', percent_mem: 'mem', m_resident: 'res' }[String(o.s).toLowerCase()] || String(o.s)).toLowerCase())) || COLUMNS[8], back = 1, tree = !!o.t, kernel = false, short1 = false, sel = 0, from = 0, filter = '', menu = null, typing = null, says = '', help = false, was = new Map(), last = clock(), hits = [], list = [];
    if (Number.isNaN(who)) throw new Usage(`Error: invalid user "${o.u}".\n`);
    if (!page) throw new Usage('Error opening terminal: unknown.\n');
    const every = Math.max(200, (+o.d || 15) * 100), only = o.p ? o.p.split(',').map(Number) : null;
    const count = () => { tick(); const now = clock(), took = Math.max(1, now - last); procs.forEach((p) => { p.now = Math.max(0, Math.min(100, (100 * (spent(p) - (was.get(p) ?? spent(p)))) / took)); }); was = new Map([...procs.values()].map((p) => [p, spent(p)])); last = now; };
    const says1 = (p) => (short1 ? [base(p.args[0]), ...p.args.slice(1)] : p.args).join(' ');
    function rows() { // [process, what is drawn in front of its command]
      const some = [...procs.values()].filter((p) => (kernel || !p.kernel) && (who == null || p.uid === who) && (!only || only.includes(p.pid)) && says1(p).toLowerCase().includes(filter.toLowerCase())), worth = by[4], cmp = (a, b) => { const x = worth(a), y = worth(b); return back * (x < y ? -1 : +(x > y)) || a.pid - b.pid; };
      if (!tree) return some.sort(cmp).map((p) => [p, '']);
      const out = [], kids = (p) => some.filter((q) => q.ppid === p.pid).sort((a, b) => a.pid - b.pid), go = (p, lead, end) => { out.push([p, end == null ? '' : `${lead}${end ? '└─ ' : '├─ '}`]); const l = kids(p); l.forEach((q, i) => go(q, end == null ? '' : `${lead}${end ? '   ' : '│  '}`, i === l.length - 1)); };
      some.filter((p) => !some.some((q) => q.pid === p.ppid)).sort((a, b) => a.pid - b.pid).forEach((p) => go(p, '', null));
      return out;
    }
    const bar = (label, wide, parts, text) => { // the parts are shares of the whole, each with its colour
      const room = wide - label.length - 2, end = room - text.length;
      let out = '', at = 0, sum1 = 0;
      for (const [share, code] of [...parts, [1, 90]]) {
        sum1 += share;
        const to = Math.min(room, code === 90 ? room : Math.ceil(sum1 * room - 1e-9)), piece = [...Array(Math.max(0, to - at)).keys()].map((i) => (at + i >= end ? text[at + i - end] : code === 90 ? ' ' : '|')).join('');
        out += T(code, piece);
        at = Math.max(at, to);
      }
      return `${T(36, label)}${T(1, '[')}${out}${T(1, ']')}`;
    };
    const clip = (text, w) => { let n = 0, out = ''; for (const s of text.split(/(\x1b\[[\d;]*m)/)) { if (s[0] === '\x1b') { out += s; continue; } const c = [...s]; out += c.slice(0, Math.max(0, w - n)).join(''); n += c.length; } return out; }, bare = (t) => t.replace(/\x1b\[[\d;]*m/g, '');
    function look() {
      const [w, h] = page.size(), two = w >= 60, half = two ? Math.floor(w / 2) - 1 : w, m = memory(), alls = [...procs.values()], sums = (f) => Math.min(100, alls.filter(f).reduce((n, p) => n + p.now, 0)) / 100, us = sums((p) => p.nice <= 0), ni = sums((p) => p.nice > 0), sy = us + ni > 0.97 ? 0 : 0.007, up = Math.floor((clock() - inside.BOOT) / 1000), day = Math.floor(up / 86400), l = loads().split(', ');
      hits = [];
      if (help) { const thin = w < 56; return [...[`htop ${short(have.get('htop').version).split('-')[0]}: ${thin ? 'what you can press' : 'these keys work here'}`, ...(thin ? TOUCH : HELP).map(([k, t]) => `${T(36, k.padStart(thin ? 7 : 14))}  ${t}`)].slice(0, h - 1), T(1, 'Press any key to return.')].map((t) => clip(t, w)).join('\n'); }
      const left1 = [bar('CPU', half, [[us, 32], [ni, 34], [sy, 31]], `${((us + ni + sy) * 100).toFixed(1)}%`), bar('Mem', half, [[m.used / RAM, 32], [83412 / RAM, 34], [(m.cache - 83412) / RAM, 33]], `${G(m.used)}/${G(RAM)}`), bar('Swp', half, [], `0K/${G(SWAP)}`)];
      const right = [`${T(36, 'Tasks: ')}${T('1;36', String(alls.filter((p) => !p.kernel).length))}${T(36, ', ')}${T(36, `${alls.filter((p) => p.kernel).length} kthr; `)}${T('1;32', String(alls.filter((p) => doing(p) === 'R').length))}${T(36, ' running')}`, `${T(36, 'Load average: ')}${T(1, l[0])} ${T('1;36', l[1])} ${T(36, l[2])}`, `${T(36, 'Uptime: ')}${T('1;36', `${day ? `${day} day${day > 1 ? 's' : ''}, ` : ''}${p2(Math.floor(up / 3600) % 24)}:${p2(Math.floor(up / 60) % 60)}:${p2(up % 60)}`)}`];
      const head = [...(two ? left1.map((t, i) => `${t} ${right[i]}`) : [...left1, ...(h > 16 ? right : [])]), ''], y0 = head.length, room = Math.max(1, h - y0 - 2), side = menu ? Math.max(12, ...menu.items.map((t) => t.length + 1)) : 0, wide = w - side - (side ? 1 : 0), cols = COLUMNS.filter(([min]) => wide >= min);
      list = rows();
      sel = Math.max(0, Math.min(sel, list.length - 1));
      from = Math.max(0, Math.min(from, list.length - room), sel - room + 1);
      from = Math.min(from, sel);
      let x = side ? side + 1 : 0, title = '';
      cols.forEach((col, i) => { const [, name, long] = col, on = col === by && !tree, sign = on ? (back > 0 === col[4]({ pid: 1, args: ['a'], nice: 1, uid: 0, now: 1 }) >= 0 ? '△' : '▽') : ' ', text = (long ? (name === 'USER' ? name.padEnd(long) : name.padStart(long)) : name) + (i < cols.length - 1 ? sign : on ? sign : ''); hits.push([y0, x, x + text.length, () => { if (by === col) back = -back; else { by = col; back = 1; } tree = false; }]); x += text.length; title += T(on ? '30;46' : '30;42', text); });
      const body = list.slice(from, from + room).map(([p, lead], i) => { const text = cols.map(([, , long, cell]) => (long ? cell(p) : `${T(90, lead)}${says1(p)}`)).join(' '); hits.push([y0 + 1 + i, side ? side + 1 : 0, w, () => { sel = from + i; }]); return from + i === sel ? T(menu ? '30;47' : '30;46', clip(bare(text), wide).padEnd(wide)) : clip(text, wide); });
      while (body.length < room) body.push('');
      title += T('30;42', ' '.repeat(Math.max(0, w - x)));
      const table = [title, ...body];
      if (menu) { // on the left, and the processes make room for it
        const n = Math.max(0, Math.min(menu.at - Math.floor(room / 2), menu.items.length - room));
        table.forEach((t, i) => { const k = n + i - 1, it = i ? menu.items[k] : menu.title; if (i && it != null) hits.push([y0 + i, 0, side, () => { menu.at = k; return 'enter'; }]); table[i] = `${T(!i ? '30;42' : k === menu.at ? '30;46' : '0', (it ?? '').padEnd(side))} ${t}`; });
      }
      let foot = '', fx = 0;
      const key = (k, label, act) => { hits.push([h - 1, fx, fx + k.length + label.length, () => act]); fx += k.length + label.length; foot += `${k}${T('30;46', label)}`; };
      if (typing) { key(typing.what === 'find' ? 'F3' : 'Enter', typing.what === 'find' ? 'Next ' : 'Done ', typing.what === 'find' ? 'f3' : 'enter'); key('Esc', typing.what === 'find' ? 'Cancel ' : 'Clear ', 'esc'); foot += ` ${typing.what === 'find' ? 'Search' : 'Filter'}: ${typing.miss ? T(31, typing.text) : typing.text}_`; }
      else if (menu) { key('Enter', `${menu.act} `, 'enter'); key('Esc', 'Cancel ', 'esc'); } else if (says) foot = T('1;31', says);
      else for (const [k, long, small] of [['F1', 'Help  ', ''], ['F3', 'Search', 'Find '], ['F4', 'Filter', ''], ['F5', tree ? 'List  ' : 'Tree  ', tree ? 'List ' : 'Tree '], ['F6', 'SortBy', 'Sort '], ['F7', 'Nice -', ''], ['F8', 'Nice +', ''], ['F9', 'Kill  ', 'Kill '], ['F10', 'Quit', 'Quit']]) if (w > 72 ? long : small) key(k, w > 72 ? long : small, k.toLowerCase());
      return [...head, ...table, foot].slice(0, h).map((t) => clip(t, w)).join('\n');
    }
    const kill = ['Cancel', ...SIGNALS.slice(0, 31).map((s) => `SIG${s}`)].map((s, i) => `${String(i).padStart(2)} ${s}`), next = () => { const text = typing.text.toLowerCase(), i = [...list.keys()].map((k) => (sel + 1 + k) % list.length).find((k) => says1(list[k][0]).toLowerCase().includes(text)); if (i != null) sel = i; }, seek = () => { const i = list.findIndex(([p]) => says1(p).toLowerCase().includes(typing.text.toLowerCase())); typing.miss = i < 0; if (i >= 0) sel = i; };
    const nicer = (d) => { const p = list[sel]?.[0]; if (!p) return; if (!ours(p) || (d < 0 && inside.sh.uid)) says = `Operation not permitted${d < 0 ? ': only root can do that' : ''}`; else p.nice = Math.max(-20, Math.min(19, p.nice + d)); };
    count();
    await nap(120);
    count();
    try {
      for (;;) {
        while (!isFront(inside.task)) { stopJob(inside.task.job); await away(); }
        page.draw(look());
        let key = await away(() => page.key(Math.max(50, last + every - clock())));
        if (key == null) { count(); continue; }
        says = '';
        if (help) { help = false; continue; }
        if (key[0] === '@') { const [x, y] = key.slice(1).split(',').map(Number), hit = hits.filter(([r, a, b]) => r === y && x >= a && x < b).pop(); key = hit ? hit[3]() : null; if (typeof key !== 'string') continue; }
        const step = { up: -1, down: 1, pageup: -10, pagedown: 10, home: -1e6, end: 1e6 }[key];
        if (typing) {
          if (key === 'enter') typing = null; else if (key === 'esc') { if (typing.what === 'filter') filter = ''; typing = null; } else if (key === 'f3') next(); else if (step) { sel += step; } else if (key === 'backspace' || key.length === 1) { typing.text = key === 'backspace' ? typing.text.slice(0, -1) : typing.text + key; if (typing.what === 'filter') filter = typing.text; else if (typing.text) seek(); }
          continue;
        }
        if (menu) { if (step) menu.at = Math.max(0, Math.min(menu.items.length - 1, menu.at + step)); else if (key === 'enter') { const { does, at } = menu; menu = null; does(at); } else if (/^(esc|q|f10)$/.test(key)) menu = null; else if (/^\d$/.test(key)) { const i = menu.items.findIndex((t) => t.trim().startsWith(key)); if (i >= 0) menu.at = i; } continue; }
        if (step) sel += step;
        else if (/^(q|f10)$/.test(key)) break;
        else if (/^(h|\?|f1)$/.test(key)) help = true;
        else if (/^(\/|f3)$/.test(key)) { typing = { what: 'find', text: '' }; page.type?.(); }
        else if (/^(\\|f4)$/.test(key)) { typing = { what: 'filter', text: filter }; page.type?.(); }
        else if (/^(t|f5)$/.test(key)) tree = !tree;
        else if (/^([>.]|f6)$/.test(key)) { const l = COLUMNS.filter(([min]) => page.size()[0] >= min); menu = { title: 'Sort by', act: 'Sort', at: Math.max(0, l.indexOf(by)), items: l.map((x) => x[1]), does: (i) => { by = l[i]; back = 1; tree = false; } }; }
        else if (/^[PMTN]$/.test(key)) { by = COLUMNS.find((x) => x[1] === { P: 'CPU%', M: 'MEM%', T: 'TIME+', N: 'PID' }[key]); back = 1; tree = false; }
        else if (key === 'I') back = -back;
        else if (/^(\]|f7)$/.test(key)) nicer(-1);
        else if (/^(\[|f8)$/.test(key)) nicer(1);
        else if (/^(k|f9)$/.test(key)) { const p = list[sel]?.[0]; if (p) menu = { title: 'Send signal:', act: 'Send', at: 15, items: kill, does: (i) => { if (!i) return; if (!ours(p)) says = 'Operation not permitted'; else { send(p, signal(i)); } } }; await nap(20); }
        else if (key === 'u') { const ids = [...new Set([...procs.values()].map((p) => p.uid))].sort((a, b) => a - b); menu = { title: 'Show processes of:', act: 'Show', at: 0, items: ['All users', ...ids.map(owner)], does: (i) => { who = i ? ids[i - 1] : null; } }; }
        else if (key === 'K') kernel = !kernel;
        else if (key === 'p') short1 = !short1;
        else if (/^( |enter)$/.test(key)) count();
      }
    } catch (e) { if (!(e instanceof Killed && e.sig === 'INT')) throw e; } finally { page.close(); }
    return 0;
  }

  /* ------------------------------------------------------------------
     fastfetch and neofetch: the machine at a glance
     ------------------------------------------------------------------ */
  const TUX = ['a|        #####', 'a|       #######', 'a|       ##,b|O,a|#,b|O,a|##', 'a|       #,c|#####,a|#', 'a|     ##,b|##,c|###,b|##,a|##', 'a|    #,b|##########,a|##', 'a|   #,b|############,a|##', 'a|   #,b|############,a|###', 'c|  ##,a|#,b|###########,a|##,c|#', 'c|######,a|#,b|#######,a|#,c|######', 'c|#######,a|#,b|#####,a|#,c|#######', 'c|  #####,a|#######,c|#####'];
  async function fetch(io) {
    const [o] = io.opts('l:c:s:v', { logo: 'l', config: 'c', structure: 's', version: 'v', off: 'O' }), fast = io.name === 'fastfetch', p = LIST.get(io.name), m = memory(), c = (code, t) => (io.tty ? T(code, t) : t), title = 33, mins = Math.floor((clock() - inside.BOOT) / 6e4), gib = (k) => `${(k / 1048576).toFixed(2)} GiB`, s = globalThis.screen, cpu = seen('/proc/cpuinfo')?.data.match(/model name\t: (.*)/)?.[1];
    if (o.v) { io.line(`${io.name} ${short(p.version).split('-')[0]}${fast ? ' (${inside.MACHINE})' : ''}`); return 0; }
    const me = `${owner(inside.sh.uid)}@${HOST}`, os = (seen('/etc/os-release')?.data.match(/^PRETTY_NAME="?([^"\n]*)/m)?.[1] || 'Linux'), up = [[Math.floor(mins / 1440), 'day'], [Math.floor(mins / 60) % 24, 'hour'], [mins % 60, 'min']].filter(([n]) => n).map(([n, t]) => `${n} ${t}${n > 1 ? 's' : ''}`).join(', ') || 'less than a minute';
    const rows = [['OS', `${os} ${inside.MACHINE}`], ['Kernel', `${fast ? 'Linux ' : ''}${KERNEL}`], ['Uptime', up], ['Packages', `${have.size} (${fast ? 'dpkg), ' + have.size + ' (pacman' : 'pacman'})`], ['Shell', `bash ${LIST.get('bash').version.split('-')[0]}`], ...(s?.width ? [[fast ? 'Display' : 'Resolution', `${Math.round(s.width * (globalThis.devicePixelRatio || 1))}x${Math.round(s.height * (globalThis.devicePixelRatio || 1))}`]] : []), ['DE', 'GNOME'], ['Terminal', 'gnome-terminal'], ['CPU', cpu || 'unknown'], ['Memory', fast ? `${gib(m.used)} / ${gib(RAM)} (${T(32, `${Math.round((100 * m.used) / RAM)}%`)})` : `${Math.round(m.used / 1024)}MiB / ${Math.round(RAM / 1024)}MiB`], ...(fast ? [['Swap', `0 B / ${gib(SWAP)} (${T(32, '0%')})`], ['Disk (/)', '61.00 GiB / 233.75 GiB (26%) - ext4']] : [])];
    const text = [`${c(`1;${title}`, me.split('@')[0])}@${c(`1;${title}`, HOST)}`, '-'.repeat(me.length), ...rows.map(([k, v]) => `${c(`1;${title}`, k)}: ${io.tty ? v : v.replace(/\x1b\[[\d;]*m/g, '')}`), '', ...(io.tty ? [[30, 31, 32, 33, 34, 35, 36, 37], [90, 91, 92, 93, 94, 95, 96, 97]].map((l) => l.map((k) => T(k, '███')).join('')) : [])];
    const logo = o.O || o.l === 'none' ? [] : TUX.map((l) => { let n = 0; const t = l.split(',').map((x) => { const [k, v] = x.split('|'); n += v.length; return c({ a: 90, b: 37, c: 33 }[k], v); }).join(''); return t + ' '.repeat(Math.max(0, 24 - n)); });
    await nap(fast ? 60 : 420); // the older one is a long shell script, and slower
    if ((inside.host.width?.() || 80) < 62) io.out(`${[...logo.map((l) => l.trimEnd()), '', ...text].join('\n')}\n\n`); else io.out(`${[...Array(Math.max(logo.length, text.length)).keys()].map((i) => `${logo[i] || (logo.length ? ' '.repeat(24) : '')}${text[i] || ''}`.trimEnd()).join('\n')}\n\n`);
    return 0;
  }

  /* ------------------------------------------------------------------
     cowsay
     ------------------------------------------------------------------ */
  const ANIMALS = { default: (t, eyes, tongue) => `        ${t}   ^__^\n         ${t}  (${eyes})\\_______\n            (__)\\       )\\/\\\n             ${tongue} ||----w |\n                ||     ||`, tux: (t, eyes) => `   ${t}\n    ${t}\n        .--.\n       |${eyes[0]}_${eyes[1]} |\n       |:_/ |\n      //   \\ \\\n     (|     | )\n    /'\\_   _/\`\\\n    \\___)=(___/\n` };
  async function cowsay(io) {
    const [o, rest] = io.opts('bdgpstwye:T:f:W:nl'), thinks = io.name === 'cowthink', cow = o.f || 'default', wide = +(o.W ?? 40) || 40;
    if (o.l) { io.line(`Cow files in /usr/share/cowsay/cows:\n${Object.keys(ANIMALS).join(' ')}`); return 0; }
    if (!ANIMALS[cow]) { io.fds.err.write(`cowsay: Could not find cowfile for '${cow}'!\n`); return 1; }
    const said = (rest.join(' ') || await io.stdin()).replace(/\t/g, '        ').replace(/\n$/, ''), lines = o.n ? said.split('\n') : said.split(/\n\s*\n/).flatMap((par, i) => [...(i ? [''] : []), ...par.split(/\s+/).filter(Boolean).reduce((l, w) => { for (let x = w; x;) { const end = l[l.length - 1]; if (end && end.length + 1 + x.length < wide) { l[l.length - 1] += ` ${x}`; x = ''; } else { if (l[0] !== '' || l.length > 1 || end) l.push(x.slice(0, wide - 1)); else l[0] = x.slice(0, wide - 1); x = x.slice(wide - 1); } } return l; }, [''])]);
    const eyes = o.b ? '==' : o.d ? 'xx' : o.g ? '$$' : o.p ? '@@' : o.s ? '**' : o.t ? '--' : o.w ? 'OO' : o.y ? '..' : (o.e || 'oo').slice(0, 2).padEnd(2), tongue = o.d || o.s ? 'U ' : (o.T || '  ').slice(0, 2).padEnd(2), long = Math.max(...lines.map((l) => [...l].length));
    const edge = (i) => (thinks ? '()' : lines.length < 2 ? '<>' : !i ? '/\\' : i === lines.length - 1 ? '\\/' : '||');
    io.line(` ${'_'.repeat(long + 2)}\n${lines.map((l, i) => `${edge(i)[0]} ${l}${' '.repeat(long - [...l].length)} ${edge(i)[1]}`).join('\n')}\n ${'-'.repeat(long + 2)}\n${ANIMALS[cow](thinks ? 'o' : '\\', eyes, tongue)}`);
    return 0;
  }

  Object.assign(PROGRAMS, {
    apt: [apt, 'command-line interface for packages', '[options] command', ' update:fetch the list of what there is. Do that first| install:put a package on this machine, and what it needs| remove:take it away again. purge takes its settings too| autoremove:take away what nothing needs any more| upgrade:newer versions of all that is installed| search:look for a word in names and descriptions| show:what a package is, how big, and what it needs| list:all of them, or --installed, --upgradable, --manual-installed| download:only fetch the .deb, into this directory|y:yes to every question|s:only say what would happen'],
    'apt-get': [apt, 'the older apt, for scripts', '[options] command', ' update:fetch the list of what there is| install:put a package on this machine| remove:take it away again. purge takes its settings too| autoremove:take away what nothing needs any more| upgrade:newer versions of all that is installed|y:yes to every question|s:only say what would happen'],
    'apt-cache': [apt, 'ask the list of packages', '[options] command', ' search:look for a word in names and descriptions| show:what a package is| policy:which version is installed, and which one there is| depends:what it needs| rdepends:what needs it'],
    'apt-mark': [mark, 'show and change why a package is installed', 'command [package ...]', ' showmanual:those that were asked for by name| showauto:those that came along with others| manual:from now on it was asked for| auto:from now on it only came along'],
    dpkg: [dpkg, 'package manager for Debian', '[option...] action', 'l:list the installed packages, all or those that fit a pattern|L:list the files a package installed|S:which package a file is from|s:what is known about an installed package|i:install a .deb file|r:remove a package|P:remove it with its settings'],
    pacman: [pacman, 'package manager utility', '<operation> [options] [targets]', 'S:install packages. -Sy fetches the list first, -Syu upgrades all of it too|Ss:search the list|Si:what a package is, how big, and what it needs|R:remove a package. -Rs also what it alone needed, and -n its settings|Q:what is installed. -Qe only what was asked for by name, -Qd what came along, -Qdt what nothing needs any more|Qi:what is known about an installed package|Ql:the files it installed|Qo:which package a file is from|Qk:whether all its files are there|Qs:search what is installed|Qu:what could be upgraded|F:which package has a file with this name|U:install a package file|Sc:throw away old package files'],
    htop: [htop, 'interactive process viewer', '[-dpstu]', 'd:tenths of seconds between two updates|u:only the processes of this user|p:only these PIDs|s:sort by this column|t:as a tree'],
    fastfetch: [fetch, 'a neofetch-like tool for fetching system information', '[options]', 'l:the logo. none leaves it out'],
    neofetch: [fetch, 'a fast, highly customizable system info script', '[options]', '-off:without the logo'],
    cowsay: [cowsay, 'configurable speaking cow', '[-bdgpstwy] [-e eyes] [-f cowfile] [-T tongue] [-W column] [message]', 'f:another animal. tux is there too|e:its eyes, two letters|T:its tongue|d:a dead one. b, g, p, s, t, w and y are others|W:how long a line can be|n:leave the lines as they are|l:list the animals'],
    cowthink: [cowsay, 'configurable thinking cow', '[-bdgpstwy] [-e eyes] [-f cowfile] [message]', '', true],
  });

  for (const name of have.keys()) unpack(name, 0); // how it came
  kidsAt(CACHE, 'old').set(`${archOf('mste')}.pkg.tar.zst`, node('-', { data: '(\ufffd/\ufffd\0', size: LIST.get('mste').get, pack: { name: 'mste', kind: 'arch', version: known('mste') } }, root)); // not in the list, so this is the way to get it back
  kidsAt('/var/lib/pacman', 'old');
  return { packages: { list: LIST, have, neededBy, filesOf: all } };
});
