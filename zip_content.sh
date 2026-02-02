#!/bin/bash

# Script to zip the content of this repository
# Excludes: node_modules, .git, .cdsrc-private.json

# Get the directory name for the zip file name
REPO_NAME=$(basename "$(pwd)")
ZIP_FILE="${REPO_NAME}.zip"

# Remove existing zip file if it exists
if [ -f "$ZIP_FILE" ]; then
    rm "$ZIP_FILE"
    echo "Removed existing $ZIP_FILE"
fi

# Create zip excluding node_modules, .git, and .cdsrc-private.json
zip -r "$ZIP_FILE" . \
    -x "node_modules/*" \
    -x ".git/*" \
    -x ".cdsrc-private.json" \
    -x "*.zip"

echo "Created $ZIP_FILE"