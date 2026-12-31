# et-repl-bridge image, draft r2. Minimal custom image (lock r4 section 3.3, Worf ruling 9:12 AM ET Dec 31 2026).
# Base: official Tailscale image 1.104.7, linux/amd64 manifest, pinned by digest. Never a tag.
FROM tailscale/tailscale@sha256:91b7c58cbce2f1273f1d76046892fcd45b8cdd5efe70a45c8ede53d041e89688

# The only RUN. socat pinned to the version in the base's Alpine branch (v3.22, main): 1.8.1.3-r0.
RUN apk add --no-cache socat=1.8.1.3-r0

# The only COPY: the entrypoint.
COPY --chmod=0755 et-repl-bridge-entrypoint.sh /usr/local/bin/et-repl-bridge-entrypoint.sh

# Replaces the base default command (/usr/local/bin/containerboot), which would start tailscaled.
ENTRYPOINT ["/usr/local/bin/et-repl-bridge-entrypoint.sh"]
