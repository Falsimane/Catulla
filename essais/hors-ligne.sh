#!/bin/bash
# Parcours complet dans un réseau factice : une route par défaut existe, mais tout paquet émis est compté et perdu.
cd "$(dirname "$0")/.."
unshare -rn bash -c 'ip link add piege type dummy; ip addr add 10.9.9.9/24 dev piege; echo 1 > /proc/sys/net/ipv6/conf/piege/disable_ipv6; ip link set piege up; ip route add default via 10.9.9.1; ip neigh add 10.9.9.1 lladdr 02:00:00:00:00:01 dev piege; sleep 3
n() { cat /sys/class/net/piege/statistics/tx_packets 2>/dev/null || awk "/piege/{print \$11}" /proc/net/dev; }; m() { awk "/^Ip:/{getline; print \$11}" /proc/net/snmp; }
a=$(awk "/piege/{print \$11}" /proc/net/dev); echo x > /dev/udp/9.9.9.9/53; t=$(awk "/piege/{print \$11}" /proc/net/dev); echo "     témoin : $((t-a)) paquet compté pour un envoi volontaire"
for s in bout-en-bout compiler; do SORTIE=$PWD/essais/sortie/reseau-$s essais/lancer.sh essais/$s.js | grep -E "BILAN|ÉCHEC" & done; wait; f=$(awk "/piege/{print \$11}" /proc/net/dev); echo "paquets émis par l’application : $((f-t))"; cat /proc/net/dev | grep piege'
