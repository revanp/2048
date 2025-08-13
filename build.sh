
#!/bin/bash

# Exit on error
set -e

# Build the WebSocket server
echo "Building WebSocket server..."
pnpm exec tsc -p tsconfig.server.json

# Build the Next.js application
echo "Building Next.js application..."
pnpm build

echo "Build complete!"
