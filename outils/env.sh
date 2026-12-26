# Outils installés dans ce dossier, où qu'il se trouve. À charger, pas à lancer : . outils/env.sh
_outils=$(dirname "$(readlink -f "${BASH_SOURCE[0]:-$0}")")
# Copie neuve du dépôt : ces outils n'y sont pas, ceux du système servent.
[ -d "$_outils/sys" ] || { unset _outils; return 0; }
export SYS="$_outils/sys"
export CARGO_HOME="$_outils/cargo-home" npm_config_cache="$_outils/npm-cache"
export PATH="$_outils/bin:$_outils/sys/usr/bin:$PATH"
export PKG_CONFIG_SYSROOT_DIR="$_outils/sys" PKG_CONFIG_LIBDIR="$_outils/sys/usr/lib/x86_64-linux-gnu/pkgconfig:$_outils/sys/usr/share/pkgconfig:$_outils/sys/usr/lib/pkgconfig:/usr/lib/x86_64-linux-gnu/pkgconfig:/usr/share/pkgconfig"
export OPENSSL_DIR="$_outils/sys/usr"
unset _outils
