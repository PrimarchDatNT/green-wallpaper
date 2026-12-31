#!/usr/bin/env bash
# Creates a "Frog Green" GNOME Terminal profile with the same colors as the VS Code theme.
# Run on Ubuntu/GNOME:  bash gnome-terminal-frog-green.sh
set -euo pipefail
ID=$(uuidgen)
LIST=$(gsettings get org.gnome.Terminal.ProfilesList list)
if [[ "$LIST" == "@as []" ]]; then NEW="['$ID']"; else NEW="${LIST%]}, '$ID']"; fi
gsettings set org.gnome.Terminal.ProfilesList list "$NEW"
P="org.gnome.Terminal.Legacy.Profile:/org/gnome/terminal/legacy/profiles:/:$ID/"
gsettings set "$P" visible-name 'Frog Green'
gsettings set "$P" use-theme-colors false
gsettings set "$P" background-color '#252525'
gsettings set "$P" foreground-color '#e8e8e8'
gsettings set "$P" bold-color-same-as-fg true
gsettings set "$P" cursor-colors-set true
gsettings set "$P" cursor-background-color '#7ed957'
gsettings set "$P" cursor-foreground-color '#102014'
gsettings set "$P" highlight-colors-set true
gsettings set "$P" highlight-background-color '#1f4a2c'
gsettings set "$P" highlight-foreground-color '#ffffff'
gsettings set "$P" cursor-shape 'block'
gsettings set "$P" palette "['#1c1c1c', '#ff6b6b', '#7ed957', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#e8e8e8', '#7a7a7a', '#ff8f8f', '#a6ec85', '#f0d68a', '#8cc4f5', '#dba5ec', '#86d0d9', '#ffffff']"
echo "Đã tạo profile 'Frog Green' ($ID)."
echo "Đặt làm mặc định:  gsettings set org.gnome.Terminal.ProfilesList default '$ID'"
