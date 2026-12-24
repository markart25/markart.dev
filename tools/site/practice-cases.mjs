// The cases practice-check.mjs runs, with an empty line between them. "#any order"
// compares the lines sorted: a real disk lists a directory in an order of its own.
export const CASES = String.raw`
pwd
cd /etc
pwd
cd ..
pwd
cd /var/log && pwd
cd -
cd ~
cd ../..
pwd
cd -
cd
pwd
cd nowhere
cd notes.txt
cd /root
cd a b
echo $?
cd Documents/../Pictures/
pwd
cd /etc//ssh/./
pwd

ls
ls -a
ls -A
ls -1
ls Documents
ls nowhere notes.txt Pictures
echo $?
ls /etc /var
ls -d */
ls -d Documents
ls notes.txt people.txt

ls -l
ls -la
ls -lh
ls -lah ~
ls -lt
ls -ltr
ls -lS
ls -r
ls -lhS Downloads Pictures

ls -R projects
ls -R
ls -lR projects

ls -l /bin /etc/passwd
ls /bin/ls
ls -ld /tmp /root /etc/shadow
ls -l /root
ls -F
ls -F /home/mark/projects/hello
ls -p

ls -l /etc
ls -l /var/log
ls /root
ls -lh /etc/audit

tree projects
tree -L 1
tree -d
tree -L 2 -d
tree -a projects
tree nowhere
tree learn-linux projects

#any order
find . -name "*.txt"
find ~ -iname "read*"
find . -type d -name "hello"
find . -size +10M
find . -size -1k
find projects
find projects -type f
find . -maxdepth 1
find nowhere
echo $?

#any order
find /etc -name "*.conf"
find /etc -type f -name "*.conf" 2>/dev/null
find /etc -name '*.conf' 2> /dev/null | wc -l

#any order
find . -mtime -1 -type f
find . -mtime +10 -type f
find . -empty
find . -name "*.txt" -o -name "*.pdf"
find . ! -name "*.md" -type f -name "[a-c]*"
find projects -mindepth 2

#any order
touch a.tmp projects/b.tmp
find . -name "*.tmp" -exec rm {} \;
ls projects
find . -name "*.md" -exec grep -l "hello" {} \;
find . -name "*.tmp" -print0 | xargs -0 rm
find . -name "*.log" -exec wc -l {} +

find . -name hello.py -exec grep -l "main" {} \;
find . -name "nothing" -delete
find projects/hello -name "*.log" -delete
ls projects/hello
find . -name
find . -nonsense x
find . -type q

which ls
which cat grep
which cd
which nonsense

file notes.txt people.txt Documents
file nowhere
file .bashrc
file /tmp /etc/shadow
file projects/hello/hello.py projects/hello/old.tmp
file Documents/essay.pdf

du -sh Downloads
du -sh Documents Pictures
du -h projects
du -s projects/hello
du -sh notes.txt
du nowhere
du -sh ~/Downloads ~/nowhere

#any order
du -h --max-depth=1 ~
du -ah projects
du -d 1 -h .
du -ch Documents Pictures
du -sh /etc

touch notes.txt
touch report.txt
touch a.txt b.txt c.txt
touch nowhere/x.txt
touch /etc/x
touch
ls -l a.txt report.txt
touch -c nothere
ls

mkdir projects2
mkdir docs images src
mkdir a/b/c
mkdir -p a/b/c/d
mkdir -p a/b
mkdir docs
mkdir -v new
mkdir -pv x/y/z
mkdir /etc/new
mkdir notes.txt/x
mkdir notes.txt
mkdir -m 700 secret
mkdir
ls -l
find a x

cat notes.txt
cat -n notes.txt
cat notes.txt people.txt
cat nowhere
cat Documents
cat /etc/shadow
cat people.txt nowhere people.txt
echo $?
cat -E people.txt
cat -b projects/hello/hello.py
cat < people.txt
cat -

head -n 2 people.txt
head -2 people.txt
head -n 20 notes.txt
head access.log | wc -l
head -c 10 people.txt
head -n -3 people.txt
head -n 1 people.txt notes.txt
tail -n 2 people.txt
tail -1 people.txt
tail -n +4 people.txt
tail -n 1 people.txt notes.txt
tail -c 9 people.txt
head -n x people.txt
head nowhere
tail nowhere
head Documents

cp notes.txt backup.txt
mkdir backups
cp notes.txt backups/
cp people.txt notes.txt backups/
cp -r projects/ project-copy/
cp -r projects backups
ls -R backups project-copy
cp -v notes.txt other.txt
cp projects x
cp nowhere x
cp notes.txt
cp
cp a b c
cp notes.txt people.txt nowhere
cp notes.txt people.txt backup.txt
cp notes.txt notes.txt
cp notes.txt nowhere/x
cp notes.txt nowhere/
cp notes.txt /etc/
cp /etc/shadow .
cp -a projects archive
cp -p notes.txt kept.txt
ls -l kept.txt
cp /etc/hosts .
ls -l hosts
cat hosts

#any order
cp -rv projects copy
cp -r copy projects
ls -R projects
cp -n notes.txt people.txt
cat people.txt

mv notes.txt new.txt
mv new.txt Documents/
ls Documents
mv Documents/new.txt .
mv projects/ code
mv -v new.txt newer.txt
mv nowhere x
mv code/hello .
mv hello hello/x
mv newer.txt people.txt backups
mv newer.txt people.txt Pictures
ls Pictures
mv Pictures/people.txt /etc/
mv
mv newer.txt
mkdir d1 d2
touch d2/f
mv d1 d2
ls d2
mv newer.txt d2/d1
mv Pictures/newer.txt d2/d1
mv d2/f d2/d1/newer.txt
cat d2/d1/newer.txt
mv code d2/f
mv Pictures Downloads
ls Downloads
ls

rm notes.txt
rm nowhere
rm -f nowhere
rm projects
rm -r projects
rm
rm -f
touch a.txt b.txt
rm a.txt b.txt
rm -v people.txt
rm -r Pictures
rm -r .
rm -r ..
rm /etc/passwd
rm -f /etc/passwd
rmdir Documents
mkdir empty
rmdir empty/
rmdir nowhere
rmdir access.log
rm -d Downloads
ls -a

rm -rf /
echo $?
ls /

#any order
rm -rv Pictures
rm -rf /etc/ssh
rm -r Documents /etc/systemd

touch one
ln -s ~/projects link
ls -l link
ls link
ls link/
cd link/hello
pwd
pwd -P
cd ..
pwd
cd ~
ln -s /nowhere broken
cat broken
ls -l broken
ls broken
ln -s one two
echo hi > two
cat one
ln notes.txt alias.txt
ls -l notes.txt alias.txt
ln projects p2
ln nowhere x
ln -s one two
ln -sf notes.txt two
cat two
ln -s ~/notes.txt projects/
ls -l projects
rm link
ls projects
file link two broken
ln -s x
ls -l x
rm broken

ln notes.txt second
rm notes.txt
cat second
ls -l second
cp second third
ln -s loop1 loop2
ln -s loop2 loop1
cat loop1
stat -c %h second

mkdir sandbox
cd sandbox
mkdir -p a/b/c
touch a/{1,2,3}.txt
mkdir b
cp a/* b
cp a/*.txt b
mv b/1.txt b/one.txt
ls -R

#any order
mkdir -p sandbox/a/b/c sandbox/b
touch sandbox/a/{1,2,3}.txt sandbox/b/one.txt
ln -s ~/sandbox box
ls -l box
tar czf sandbox.tar.gz sandbox
tar tzf sandbox.tar.gz
tar czvf again.tar.gz sandbox/
ls sandbox/a/b/c
rm -r sandbox/a/b/c
ls sandbox/a/b
ls sandbox/a/b/c

mkdir -p project/src
echo hello > project/src/main.txt
tar cf p.tar project
tar tf p.tar
mkdir restore
tar xf p.tar -C restore/
cat restore/project/src/main.txt
rm -r project
tar xvf p.tar
ls -R project
tar czf ab.tar.gz /home/mark/project
tar tzf ab.tar.gz
tar xzf nowhere.tar.gz
tar tzf notes.txt
tar czf
tar czf x.tar.gz
tar czf x.tar.gz nowhere
tar -czf y.tar.gz -C project src
tar -tf y.tar.gz
tar -x -z -f y.tar.gz
ls
tar tzf ab.tar.gz home/mark/project/src
tar

gzip notes.txt
ls
gunzip notes.txt.gz
cat notes.txt
gzip -k notes.txt
zcat notes.txt.gz
gzip notes.txt.gz
gunzip people.txt
gzip nowhere
gzip projects
file notes.txt.gz | cut -c1-37

diff people.txt people.txt
sed 's/Paris/Rome/;4d' people.txt > other.txt
diff people.txt other.txt
diff -u people.txt other.txt | tail -n +3
echo $?
echo new >> other.txt
diff people.txt other.txt
diff people.txt nowhere
diff people.txt
diff -q people.txt other.txt
printf 'a\nb\nc\n' > x
printf 'b\nc\nd\ne\n' > y
diff x y

wc people.txt
wc -l people.txt
wc -w notes.txt
wc -c notes.txt people.txt
wc -l *.txt
cat people.txt | wc
cat people.txt | wc -l
wc -l < people.txt
wc < people.txt
wc nowhere
wc -lw people.txt

whoami
id
id mark
id -u
id -un
id -g
id -gn
id -Gn
groups
id root
id nobody2
cat /etc/passwd
grep mark /etc/passwd
grep ^mark /etc/passwd | cut -d: -f7

touch secret.txt
chmod 600 secret.txt
ls -l secret.txt
chmod 644 secret.txt
ls -l secret.txt
chmod u+x secret.txt
ls -l secret.txt
chmod go-r secret.txt
ls -l secret.txt
chmod a+r secret.txt
ls -l secret.txt
chmod u=rw,go=r secret.txt
ls -l secret.txt
chmod o-rwx secret.txt
ls -l secret.txt
chmod +x secret.txt
ls -l secret.txt
chmod -x secret.txt
ls -l secret.txt
chmod 1777 secret.txt
ls -l secret.txt
chmod 4755 secret.txt
ls -l secret.txt
chmod 999 secret.txt
chmod u+q secret.txt
chmod 600
chmod
chmod 600 nowhere
chmod 600 /etc/passwd
chmod -R u-w projects
ls -lR projects
chmod 2775 projects
ls -ld projects
chmod -v 600 notes.txt

echo 'echo hi' > hi.sh
./hi.sh
echo $?
chmod +x hi.sh
./hi.sh
hi.sh
echo $?
mkdir bin
mv hi.sh bin
export PATH="$HOME/bin:$PATH"
hi.sh
echo $PATH
./bin
./nowhere
printf '#!/bin/bash\necho "$0 got $# words: $1"\necho "$@"\nexit 3\n' > s.sh
chmod 755 s.sh
./s.sh one "two three"
echo $?
bin/hi.sh

chmod 000 notes.txt
cat notes.txt
echo x > notes.txt
mkdir d
touch d/f
chmod 600 d
ls d/f
cat d/f
cd d
chmod 500 d
touch d/g
rm d/f
chmod 300 d
ls d
cat d/f
rm -rf d

ls -ld /tmp
touch /tmp/mine
rm /tmp/mine
rm -r /tmp/service-x1
ls /tmp/service-x1

chown root notes.txt
chown mark notes.txt
chown mark:developers notes.txt
ls -l notes.txt
chgrp wheel notes.txt
ls -l notes.txt
chgrp root notes.txt
chown nobody2 notes.txt
chown
umask
umask 077
touch private
mkdir pdir
ls -ld private pdir
umask 022
umask
umask -S

#root
whoami
id
cat /etc/shadow
chown mark:mark /etc/hosts
ls -l /etc/hosts
chown -R root projects
ls -lR projects
rm /etc/hostname
touch /etc/new
ls -l /etc/new
chmod 000 notes.txt
cat notes.txt
cd /root
pwd

name="Mark"
echo "Hello, $name"
echo "Hello, \${name}!"
greeting="Hi $name"
echo $greeting
count=5
echo "$count items"
echo "$HOME"
echo "$USER"
echo '$HOME stays as text'
echo "Home is $HOME"
echo $nothing here
echo "[$nothing]"
echo \$HOME
echo "a \"quoted\" word" 'it'\''s'
echo a\ b   c
a=1 b=2
echo $a$b
name = Mark
echo \${#name} \${name:-x} \${nothing:-default} \${name%rk} \${name#M} \${name/a/o}

today=$(date +%Y-%m-%d)
echo "Today is $today"
files=$(ls | wc -l)
echo "There are $files items here"
echo "I am $(whoami) in $(pwd)"
echo ${'`'}whoami${'`'}
me="$(whoami)"
echo "my name is $me"
echo $((2 + 3 * 4)) $(( (2+3)*4 )) $((7/2)) $((7%2)) $((2**10))
x=5
echo $((x + 1)) $(($x * 2))
echo $((1/0))
echo after

touch "my notes.txt"
ls
file="my notes.txt"
rm $file
rm "$file"
ls *.txt
ls "Documents/meeting notes.txt"
ls Documents/meeting notes.txt
cat Documents/meeting\ notes.txt

ls *.txt
ls *.nothing
echo *.nothing
ls [a-n]*
ls [!a-n]*
ls people.t?t
echo {1..10}
echo file{01..03}.txt
echo {a..e} {5..1} {1..10..3}
echo image.{jpg,png}
mkdir test{1,2,3}
ls -d test*
echo a{b,c{d,e}}f
echo {single} {} {a,b
echo "{a,b}" '*' \*
echo ~ ~/x ~root "~"
echo learn-linux/0[1-3]*.md
ls */*.pdf
echo .*rc
echo /etc/*.conf

echo "hello" > file.txt
echo "more" >> file.txt
cat file.txt
printf 'c\na\nb\n' > names.txt
sort < names.txt
ls nowhere 2> errors.log
cat errors.log
ls nowhere notes.txt > out.log 2>&1
cat out.log
ls nowhere notes.txt &> all.log
cat all.log
ls nowhere 2>/dev/null
echo quiet >/dev/null 2>&1
echo x > nowhere/file
echo x > Documents
echo x > /etc/passwd
cat < nowhere
> empty.txt
ls -l empty.txt
echo to stderr >&2
echo one > a > b
cat a b
sort < names.txt > sorted.txt
cat sorted.txt

cat > poem.txt <<'EOF'
roses are $red
  violets  are blue
EOF
cat poem.txt
cat <<END
home is $HOME and $((1+1))
END
cat <<< "one line"
grep blue <<EOF
red
blue
EOF
wc -l <<X
a
b
X
echo "two
lines"
echo one \
two

ls -l | grep "^d"
cat access.log | grep "404" | wc -l
ls | wc -l
cat people.txt | sort | uniq
cut -d',' -f3 people.txt | sort | uniq
ls | grep txt | sort -r | head -1
echo "a b c" | wc -w
false | true
echo $?
nonsense | wc -l
ls nowhere | wc -l

mkdir build && cd build
pwd
cd nowhere && echo no
cd nowhere || echo failed
true && echo yes || echo no
false && echo yes || echo no
false || true && echo both
echo a; echo b
false; echo $?
true; echo $?
ls /nonexistent
echo $?
nonsense
echo $?
(cd /etc; pwd)
pwd
(exit 3)
echo $?
| ls
echo $?
ls &&
echo joined
; ls
echo ok # a comment
#nothing

alias ll='ls -lah'
ll projects
alias gs='git status'
alias
alias ll
unalias gs
alias gs
unalias nothing
alias ..='cd ..'
..
pwd
type ll
type cd
type nothing
echo "alias hey='echo hello'" >> ~/.bashrc
source ~/.bashrc
hey
. ~/.bashrc
hey you
source nowhere
source

export EDITOR=nano
echo $EDITOR
printenv EDITOR
VAR=x
printenv VAR
export VAR
printenv VAR
printenv HOME USER2
unset VAR
echo "[$VAR]"
A=1 B=2 printenv A B
echo "[$A]"
export "A B"
FOO=bar bash_no
printf '%s-%s\n' a b c d
printf '%5d|%-5s|%05.2f\n' 42 ab 3.14159
printf 'no newline'
echo
printf '%d%%\n' 50
echo -n no newline
echo
echo -e 'a\tb\nc'
echo -e "x\\ty"
echo 'a\tb'
echo -E 'a\nb'
echo -x

echo one
!!
echo two three
!echo
echo !$
!1
!nothing
echo 'wow!'
echo "hi there"

grep "London" people.txt
grep -i "alice" people.txt
grep -v "London" people.txt
grep -c "Engineer" people.txt
grep -n "Paris" people.txt
grep -w "Eve" people.txt
grep -w "Ev" people.txt
grep -o "London" people.txt
grep -o "[A-Z][a-z]*" people.txt
grep nothing people.txt
echo $?
grep London people.txt notes.txt
grep London *.txt
grep -h London people.txt notes.txt
grep London nowhere
echo $?
grep London Documents
grep
grep -E "^(Alice|Bob)" people.txt
grep -E "[0-9]{2}" people.txt
grep -E "Engineer$" people.txt
grep "^A" people.txt
grep "a.*r$" people.txt
grep '\bB' people.txt
grep "Lon\|Par" people.txt
grep -E "Lon|Par" people.txt
grep -E "o+n" people.txt
grep "o+n" people.txt
grep "o\+n" people.txt
grep -F "a.b" people.txt
grep '[[:digit:]]\{2\}' people.txt
grep -E '[[:upper:]]{1}[^,]*er$' people.txt
grep '\.' notes.txt
grep -A1 Bob people.txt
grep -B1 Dave people.txt
grep -C1 Carol people.txt
grep -n -A1 London people.txt
egrep 'Eve|Bob' people.txt
grep -x 'Bob,25,Paris,Designer' people.txt
grep -e Bob -i people.txt
grep -l London *.txt
grep -L London *.txt
grep -q London people.txt && echo found

#any order
grep -r "TODO" .
grep -rn "TODO" projects
grep -rl "TODO" ~/projects
grep -r TODO
grep -rn "nameserver" /etc 2>/dev/null
grep -r wheel /etc
grep -rc hello projects

cut -d',' -f1 people.txt
cut -d',' -f1,3 people.txt
cut -d',' -f2- people.txt
cut -d, -f-2 people.txt
cut -c1-5 people.txt
cut -c 3 people.txt
cut people.txt
cut -d',' people.txt
cut -d'ab' -f1 people.txt
cut -f1 people.txt
cut -d: -f1 -s people.txt
cut -d: -f1,6 /etc/passwd
echo "a b c" | cut -d ' ' -f 2

sort people.txt
sort -r people.txt
sort -t',' -k2 -n people.txt
sort -t',' -k3 people.txt
sort -t, -k3,3 -k2,2nr people.txt
sort -t, -k2,2 people.txt
sort -t, -k4 -u people.txt
sort -k1 notes.txt
printf '10\n9\n100\n1\n' | sort
printf '10\n9\n100\n1\n' | sort -n
printf '10\n9\n100\n1\n' | sort -rn
printf '10K\n9M\n1G\n512\n' | sort -h
printf 'b\na\nB\nA\nb\n' | sort
printf 'b\na\nB\nA\nb\n' | sort -u
printf 'b\na\nB\nA\nb\n' | sort -f
printf 'x-1\nx1\n_y\n.z\n~a\nx 2\n' | sort
printf '3 c\n1 a\n2 b\n3 a\n' | sort -n
printf '3 c\n1 a\n2 b\n3 a\n' | sort -k2
sort nowhere
sort -o people.txt people.txt
cat people.txt
du -s Documents Pictures Downloads | sort -n | tail -1

cut -d',' -f3 people.txt | sort | uniq -c
cut -d',' -f4 people.txt | sort | uniq -c | sort -rn
cut -d',' -f3 people.txt | uniq
cut -d',' -f3 people.txt | sort | uniq -d
cut -d',' -f3 people.txt | sort | uniq -u
grep London people.txt | cut -d, -f1
printf 'a\nA\nb\n' | uniq -i
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5

echo "hello" | tr 'a-z' 'A-Z'
echo "Hello World" | tr ' ' '_'
echo "a1b2c3" | tr -d '0-9'
cat people.txt | tr ',' '\t'
echo "too    many   spaces" | tr -s ' '
echo hello | tr 'el' 'ip'
echo hello | tr -d 'l'
echo hello | tr '[:lower:]' '[:upper:]'
echo "hello 123" | tr -cd '0-9\n'
echo "hello" | tr 'a-y' 'b-z'
echo aabbcc | tr -s 'a-c' 'x'
tr a
tr

sed 's/London/LONDON/' people.txt
sed 's/o/0/g' people.txt
sed 's/Engineer/Developer/g' people.txt
echo "  trim me  " | sed 's/^ *//;s/ *$//'
sed -i.bak 's/London/LONDON/g' people.txt
cat people.txt
cat people.txt.bak
sed -n '2,4p' people.txt
sed '3d' people.txt
sed '/Paris/d' people.txt
sed -n '$=' people.txt
sed -n '/Bob/,/Dave/p' people.txt
sed -n '1p;3p' people.txt
sed 's/\([A-Z][a-z]*\),\([0-9]*\)/\2 \1/' people.txt
sed -E 's/([A-Z][a-z]*),([0-9]*)/\2 \1/' people.txt
sed 's/a/[&]/g' people.txt
sed 's|/|-|g' .bashrc
sed 's/n/N/2' people.txt
sed '1!d' people.txt
sed '2q' people.txt
sed '$d' people.txt
sed '1i first' people.txt
sed '$a last' people.txt
sed 's/x/' people.txt
sed 'k' people.txt
sed 's/a/b' people.txt
sed p nowhere
sed '1~2d' people.txt
sed 'y/abc/xyz/' people.txt
sed '/Paris/s/,/;/g' people.txt
sed -e 's/A/1/' -e 's/B/2/' people.txt
sed '/Bob/,+1d' people.txt
sed = people.txt | head -4
sed '2{s/Bob/Rob/;s/Paris/Rome/}' people.txt

awk -F',' '{print $1}' people.txt
awk -F',' '{print $1, $3}' people.txt
awk -F',' '{print $4 ": " $1}' people.txt
awk -F',' '{print NR": "$0}' people.txt
awk -F',' 'NF==4' people.txt
awk -F',' '$2 > 30' people.txt
awk -F',' '$3 == "London"' people.txt
awk -F',' '{ sum += $2 } END { print sum }' people.txt
awk -F',' '{ sum += $2 } END { print sum/NR }' people.txt
awk -F',' '$2 > 30 { print $1 }' people.txt
awk -F, 'BEGIN { print "names" } { print $1 } END { print NR " people" }' people.txt
awk '/Paris/' people.txt
awk -F, '/Paris/ { print $1 }' people.txt
awk '!/Paris/' people.txt
awk -F, '$3 ~ /^L/ { print $1 }' people.txt
awk -F, '$3 !~ /^L/ && $2 < 30 { print $1; n++ } END { print n }' people.txt
awk -F, '{ c[$3]++ } END { for (x in c) print x, c[x] }' people.txt | sort
awk -F, '{ printf "%-6s|%3d\n", $1, $2 }' people.txt
awk -F, 'NR == 2, NR == 4' people.txt
awk -F, '$2 > max { max = $2; who = $1 } END { print who, max }' people.txt
awk -F, 'BEGIN { OFS = "-" } { $2 = ""; print }' people.txt
awk -F, 'BEGIN { OFS = "-" } { $1 = $1 } 1' people.txt
awk -F, '{ print $NF, $(NF-1) }' people.txt
awk 'BEGIN { print 1/3, 10/2, 2^10, 7%3, 1e6, 1e20, 0.1+0.2, -3 }'
awk 'BEGIN { print length("hello"), substr("hello", 2, 3), index("hello", "l"), toupper("abc"), tolower("ABC") }'
awk 'BEGIN { n = split("a b c", p); print n, p[1], p[3]; s = "banana"; print gsub(/a/, "o", s), s; sub(/n/, "[&]", s); print s }'
awk 'BEGIN { x = 5; x++; x += 2; print x, x++, x, --x; print (x > 3 ? "big" : "small") }'
awk 'BEGIN { for (i = 1; i <= 3; i++) printf "%d ", i; print ""; while (i > 0) i--; print i; if (i == 0) print "zero"; else print "not" }'
awk '{ print NF }' notes.txt
awk '{ $1 = "x"; print }' notes.txt
awk 'length($0) > 25' people.txt
awk -v min=30 -F, '$2 >= min { print $1 }' people.txt
awk 'BEGIN { print "a" "b", 1 " " 2, 1 2 }'
awk 'BEGIN { print "10" + 5, "3x" * 2, "abc" + 1 }'
awk -F, '{ s = s sep $1; sep = "; " } END { print s }' people.txt
awk -F, '{ print > ($3 ".txt") }' people.txt
cat London.txt Paris.txt Berlin.txt
awk '{print $1}' nowhere
awk 'BEGIN { print 5 > 3 ? "y" : "n" }' 2>/dev/null
awk -F: '$3 >= 1000 { print $1 }' /etc/passwd
awk 'NR % 2' people.txt
awk 'END { print $0 }' people.txt
awk -F, '{ a[NR] = $1 } END { for (i = NR; i > 0; i--) print a[i] }' people.txt
awk 'BEGIN { print substr("hello", 0, 3) "|" substr("hello", 4) "|" substr("hello", 9) }'
awk 'BEGIN { if (!("x" in a)) print "no x"; a["x"]; if ("x" in a) print "x"; delete a["x"]; print ("x" in a) }'
awk 'BEGIN { print index("abc", "z"), match("foobar", /o+/), RSTART, RLENGTH }'
awk 'BEGIN { printf "%s %5.1f %x %o %e %c\n", "s", 3.14159, 255, 8, 12345.678, "A" }'

awk '{print $1' people.txt 2>/dev/null
echo $?

nl people.txt
tac people.txt
seq 3
seq 2 5
seq 10 -5 0
seq
basename /home/mark/notes.txt
basename notes.txt .txt
dirname /home/mark/notes.txt
dirname notes.txt
realpath notes.txt
readlink /bin
echo a b c | xargs echo x
echo a b c | xargs -n1 echo x
printf 'a\nb\n' | xargs -I{} echo "<{}>"
ls *.txt | xargs wc -l
echo "'a b' c" | xargs -n1
echo hi | tee t1 t2
cat t1 t2
echo more | tee -a t1
cat t1
printf 'a\n\nb\n' | nl
printf 'a\n\nb' | cat -n

test -f notes.txt && echo file
[ -d projects ] && echo dir
[ -e nowhere ] || echo none
[ 3 -gt 2 ] && echo more
[ "a" = "b" ] || echo differ
[ -z "" ] && echo empty
[ -x notes.txt ] || echo "can't run"

set -o noclobber
echo a > new.txt
echo b > new.txt
echo c >| new.txt
cat new.txt
set +o noclobber
echo d > new.txt
cat new.txt

ls -z
ls --nonsense
cat --nonsense x
mkdir -z a
echo $?
ls --all projects
ls --help > /dev/null
echo $?
uname
uname -s -m
hostname > /dev/null
sleep 0
true
history > /dev/null

grep London people.txt | cut -d, -f1
cut -d, -f3 people.txt | sort | uniq -c
awk -F, '{ s += $2 } END { print s / NR }' people.txt
sed 's/Engineer/Developer/g' people.txt > people2.txt
cat people2.txt
diff people.txt people2.txt
cut -d, -f4 people.txt | sort | uniq -c | sort -nr
cd learn-linux
ls *.md | wc -l
ls *.md | sort
ls | grep '\.md$' | sort

read -r x < people.txt
echo $x
echo "a b c" | (read a b; echo "$b")
echo "unclosed
still open"
echo $(echo $(echo deep))
echo "$(echo "nested quotes")"
echo $(ls nowhere 2>&1)
x=$(false)
echo $?

echo one > f
echo two > g
cp --backup=numbered f g
ls
cat g.~1~
echo three > f
cp -v --backup=numbered f g
cp -b f g
ls
rm g*
echo x > g
cp -b f g
cp -vb f g
ls
mv -v --backup f g
ls
mv -b g learn-linux/
cp --backup=what g f
mkdir d
echo y > d/g
echo z > g
cp -vb g d
ls d

tar cJf notes.tar.xz notes.txt people.txt
file notes.tar.xz
mkdir out
tar xf notes.tar.xz -C out
ls out
tar xJf notes.tar.xz -C out
tar xzf notes.tar.xz -C out
tar tf notes.tar.xz
tar czf notes.tar.gz notes.txt
tar xJf notes.tar.gz

#any order
du -h * | sort -h | tail -5
du -h --max-depth=1 ~
du -sh ~
du -sh Documents Downloads

#any order
grep -rn "password" /etc 2>/dev/null

#any order
grep -rl "TODO" . | xargs wc -l

find . -name "*.log" -exec gzip {} \;
ls
zcat access.log.gz | head -2

#any order
find /var/log -name "*.log" -size +1M

#any order
find . -mtime -7

mkdir -p website/css
touch website/index.html website/css/site.css
chmod -R 755 website/
ls -lR website
chmod -R u=rwX,go=rX website
ls -lR website

ls -a ~/.config
ls -l -a /etc | grep -v ' \.\.$'

cat > pals.txt <<'EOF'
Alice,30,$HOME
EOF
cat pals.txt
cat > pals.txt <<EOF
Alice,30,$HOME
EOF
cat pals.txt
`;
