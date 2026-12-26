#!/bin/bash
# EPUBCheck (dépôts Debian, extrait dans outils/epub, rien d'installé). usage : essais/epubcheck.sh livre.epub
E=$(cd "$(dirname "$0")/.." && pwd)/outils/epub/usr
exec "$E/lib/jvm/java-21-openjdk-amd64/bin/java" -cp "$E/share/java/epubcheck.jar:$(ls "$E"/share/java/*.jar | tr '\n' ':')" com.adobe.epubcheck.tool.Checker "$@"
