# Last Prompt Viewer

SillyTavern extension that displays the last prompt sent to the LLM in an integrated panel with diff comparison and World Info visualization.

## 📋 Description

This extension automatically captures and displays the last prompt sent to your language model (LLM). It intelligently breaks down the prompt into sections for easier reading and understanding of what is actually being sent to the model.

## 🚀 Installation

1. Open SillyTavern
2. Go to Extensions → Install Extension
3. Paste the repository URL: https://github.com/WSchlange/last-prompt-viewer
4. Click Install

## ✨ Features

- **Automatic Display**: The prompt is displayed automatically after each generation
- **Native Integration**: Integrates below "Creator's Notes" in the character card's right panel
- **Group Chat Support**: Available in group chats between "Group Controls" and "Current Members" sections
- **Pin to Left Panel**: Pin the viewer to a dedicated left panel for persistent visibility
  - Click the pin button (📌) in the header to toggle the left panel
  - When pinned, the drawer closes but can still be opened
  - Left panel can be closed independently with the X button
  - Synchronized content between drawer and pinned panel
- **Smart Segmentation**: The prompt is divided into clear sections:
  - 📋 **System Prompt**: System instructions and context
  - 📄 **Full Prompt**: The complete unmodified prompt
  - 🌍 **World Info**: Activated lorebook entries grouped by world
  - 💬 **Conversation History**: Chat history
  - ✏️ **Last User Input**: Your last message
- **Collapsible Sections**: Open/close sections to navigate easily with persistent state
- **Prompt History Navigation**: Navigate through previous prompts
  - Use ← and → buttons to browse prompt history
  - View which prompt you're currently viewing (e.g., "3/5")
  - Delete individual history entries or clear current prompt
- **Prompt Diff**: Visual diff comparison between current and previous prompts
  - Highlights additions (+) and deletions (-)
  - Shows change statistics
  - When viewing history, compare with previous, next, or current prompt
- **World Info Display**: Dedicated section showing:
  - Entries grouped by lorebook/world
  - New entries marked with `*new*` indicator
  - New worlds highlighted
- **Action Buttons**:
  - 📌 Pin to left panel (toggle)
  - ← → Navigate prompt history
  - 🔄 Refresh display
  - 🗑️ Delete current entry or clear prompt state
- **Multi-Backend Support**: Works with all prompt types (chat completion and text completion)

## 🎯 Use Cases

- **Debugging**: Understand exactly what is being sent to the model
- **Optimization**: Analyze prompt structure to improve it
- **Learning**: See how SillyTavern constructs prompts
- **Verification**: Ensure custom instructions and World Info are properly included
- **Comparison**: Track changes between consecutive prompts

## 🔧 Technical Details

The extension listens to the following events:
- `CHAT_COMPLETION_PROMPT_READY`: For chat format prompts (OpenAI, Claude, etc.)
- `GENERATE_AFTER_COMBINE_PROMPTS`: For text prompts (KoboldAI, TextGen, etc.)
- `WORLD_INFO_ACTIVATED`: For capturing activated World Info entries
- `CHAT_CHANGED`: For refreshing display when switching chats

It ignores "dry runs" (token calculations) to only display actual prompts sent.

## ✅ Compatibility

- Tested with SillyTavern ≥ 1.11 (chat and text completion backends)

## 📦 License

- MIT License (see LICENSE)

## 🤝 Contributing

- Issues and feature requests are welcome via GitHub issues.
- For pull requests, please: keep changes scoped, include a brief summary of behavior, and add/update documentation where relevant.

## 📝 Changelog

- See CHANGELOG.md for release history.
