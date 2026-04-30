# PulseBoard

PulseBoard is a static messaging and mini-app collaboration platform built with plain HTML, CSS, and JavaScript so it can ship directly to GitHub Pages or any static host.

## Features

- Room-based chat with local persistence, timestamps, reactions, search, typing hints, and room invite links
- Friends manager with seeded demo contacts, notes/tags, add/edit/delete flow, quick room invites, and online/offline indicators
- Invitation center with pending, accepted, and declined activity invites for chat, math tools, coordinates, and games
- Utility apps: calculator with history, unit converter, and linear equation solver
- Collaboration extras: coordinate visualizer with export, Tic-Tac-Toe, Rock-Paper-Scissors, and a number guessing game
- Responsive UI with dark/light theme toggle and sidebar switching that preserves room context

## Local usage

1. Open [index.html](/C:/Users/PaulJ/Documents/Codex/2026-04-30/claude-code-prompt-multi-user-messaging/index.html) directly in a browser, or serve the folder with a static server.
2. Set your display name and username in the sidebar.
3. Create a room or join one with a room ID.
4. Use the friends section to add collaborators, then invite them into the current room or a mini-app.

## GitHub Pages deployment

1. Push this folder to a GitHub repository.
2. In GitHub, open `Settings` -> `Pages`.
3. Set the source to `Deploy from a branch`.
4. Choose your main branch and `/root`, then save.

Because this is a static MVP, all state is stored in `localStorage` and browser presence storage. Remote multi-device sync is not included, but the UI and data model are structured so a backend can be added later.

## Friends guide

- `Add`: open the modal, enter a name, username, and optional notes/tags.
- `Invite`: send a room invite from the friend card or open app-specific invites from each tool header.
- `Edit/Delete`: manage saved friends from the sidebar list.
- `Status`: friends appear online when they match active local presence or have very recent activity.
- `Notifications`: accept or decline invites from the invites panel.

## Commands

- `/clear` clears the current room history
- `/leave` returns you to the `lobby`
- `/invite @username` sends a chat invite to a saved friend
