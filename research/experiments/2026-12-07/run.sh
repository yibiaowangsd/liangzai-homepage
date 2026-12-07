#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ $# -ne 2 ]]; then echo 'usage: ./run.sh JAVA27 JAVA21 (paths to java)' >&2; exit 2; fi
java27=$1
java21=$2
marker=PQC-SSH-LOOPBACK-OK
hyb=mlkem768x25519-sha256
classic=curve25519-sha256
out=$(mktemp -d)
pid=
cleanup(){ if [[ -n $pid ]]; then kill "$pid" 2>/dev/null || :; wait "$pid" 2>/dev/null || :; fi; rm -rf "$out"; }
trap cleanup EXIT
ssh-keygen -q -t ecdsa -b 256 -N '' -f "$out/client"
makecase(){
 local java=$1 label=$2 version=$3 bc=$4 strict=$5 want=$6 rep=$7 d status found auth markerout expected_fail
 d=$(mktemp -d "$out/case.XXXXXX"); cp "$out/client.pub" "$d/"
 local cp=".:deps/sshd-common-$version.jar:deps/sshd-core-$version.jar:deps/slf4j-1.7.36.jar"
 if [[ $bc != none ]]; then cp+=":deps/bcprov-$bc.jar:deps/bcpkix-$bc.jar:deps/bcutil-$bc.jar"; fi
 "$java" -Xlog:class+load=info:file="$d/classes" -cp "$cp" SshProbe "$d" > "$d/server" 2>&1 &
 pid=$!
 for _ in {1..100}; do [[ -f "$d/port" ]] && break; kill -0 "$pid" || break; sleep .05; done
 if [[ ! -f "$d/port" ]]; then cat "$d/server"; return 1; fi
 local offer="$hyb,$classic"; [[ "$strict" == strict ]] && offer=$hyb
 status=0
 timeout 12s ssh -vv -F /dev/null -p "$(cat "$d/port")" -i "$out/client" -o IdentitiesOnly=yes -o IdentityAgent=none -o BatchMode=yes -o ControlPath=none -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$d/known_hosts" -o GlobalKnownHostsFile=/dev/null -o UpdateHostKeys=no -o ConnectTimeout=4 -o "KexAlgorithms=$offer" -o HostKeyAlgorithms=ecdsa-sha2-nistp256 -o PubkeyAcceptedAlgorithms=ecdsa-sha2-nistp256 loopback-probe@127.0.0.1 "$marker" >"$d/out" 2>"$d/client.log" || status=$?
 tr -d '\r' < "$d/client.log" > "$d/client.normalized"; mv "$d/client.normalized" "$d/client.log"
 found=$(sed -n 's/^debug1: kex: algorithm: //p' "$d/client.log" | head -1)
 [[ $found != "(no match)" ]] || found=
 local advert=no; grep '^SERVER_OFFER ' "$d/server" | cut -d' ' -f2 | tr ',' '\n' | grep -Fxq "$hyb" && advert=yes
 auth=no; grep -q '^Authenticated ' "$d/server" && auth=yes
 markerout=no; [[ $(cat "$d/out") == "$marker" ]] && markerout=yes
 local host=no; grep -q '^debug1: kex: host key algorithm: ecdsa-sha2-nistp256$' "$d/client.log" && host=yes
 local loaded_bc=no loaded_jdk=no
 grep -E 'org\.bouncycastle\.(pqc\.crypto\.mlkem|crypto\.kems)\.MLKEMGenerator source' "$d/classes" >/dev/null && loaded_bc=yes
 grep -E 'com\.sun\.crypto\.provider\.[^ ]*ML_KEM[^ ]* source' "$d/classes" >/dev/null && loaded_jdk=yes
 printf '%s %s rep=%s server_hybrid=%s kex=%s exit=%s host_ecdsa=%s userauth=%s marker=%s bc_class=%s jdk_class=%s\n' "$label" "$strict" "$rep" "$advert" "${found:--}" "$status" "$host" "$auth" "$markerout" "$loaded_bc" "$loaded_jdk"
 if [[ $want == reject ]]; then
   if [[ $status != 255 || -n $found || $auth != no || $markerout != no ]] || ! grep -q 'no matching key exchange method found' "$d/client.log"; then cat "$d/server" "$d/client.log"; return 1; fi
 elif [[ $status != 0 || $host != yes || $found != "$want" || $auth != yes || $markerout != yes ]] || ! grep -Fxq "KeyEstablished $want" "$d/server"; then cat "$d/server" "$d/client.log"; return 1
 fi
 kill "$pid"; wait "$pid" 2>/dev/null || :; pid=
}
for i in 1 2 3; do
  makecase "$java27" old-nobc 2.15.0 none compatible "$classic" "$i"
  makecase "$java27" old-nobc 2.15.0 none strict reject "$i"
  makecase "$java27" old-bc 2.15.0 1.80 strict "$hyb" "$i"
  makecase "$java27" stable-nobc 2.19.0 none compatible "$classic" "$i"
  makecase "$java27" stable-nobc 2.19.0 none strict reject "$i"
  makecase "$java27" stable-bc 2.19.0 1.84 strict "$hyb" "$i"
  makecase "$java27" milestone-nobc 3.0.0-M2 none strict "$hyb" "$i"
  makecase "$java21" milestone-j21-nobc 3.0.0-M2 none compatible "$classic" "$i"
  makecase "$java21" milestone-j21-nobc 3.0.0-M2 none strict reject "$i"
done
