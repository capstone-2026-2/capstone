#!/bin/sh
set -eu

if [ ! -c /dev/kvm ] || [ ! -r /dev/kvm ] || [ ! -w /dev/kvm ]; then
  echo 'OpenShell microVM requires a readable and writable /dev/kvm. Enable KVM on the Linux Docker host.' >&2
  exit 1
fi

openshell-gateway config preflight --path "$OPENSHELL_GATEWAY_CONFIG"
exec openshell-gateway "$@"
