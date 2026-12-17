<p align="center">
  <img src="https://github.com/thunderclient/thunder-client-support/blob/21d62c97dcc8168dc678b165fe678fd12c2f476b/images/thunder-icon.png" width="120" height="120" />
</p>

# Thunder Client MCP Server

The Thunder Client MCP server is **open source** and lets your AI assistant create, update, and run Thunder Client requests and collections from plain-language prompts.

Compatible with **Claude Code**, **Codex**, **GitHub Copilot**, **Cursor**, **Windsurf**, and any MCP-compatible AI tool.

## Nested folders

`createFolder` supports folders at any depth. Supply `parentFolderId` from `listCollections`
for the most reliable placement, or provide `parentFolderPath` as an ordered array such as
`["API", "Authentication", "Login"]`. The existing `parentFolderName` option remains
available when the parent name is unique within its collection.

## Documentation

For requirements, installation, and setup instructions, see the [Thunder Client MCP documentation](https://docs.thunderclient.com/mcp).

---

## Contributing

Issues and pull requests are welcome.

To build the server locally, run:

```bash
git clone https://github.com/thunderclient/thunderclient-mcp
cd thunderclient-mcp
npm install
npm run build
```

Then, in your MCP configuration, replace `npx -y thunderclient-mcp` with `node /path/to/thunderclient-mcp/dist/index.js`.

## License

This project is open source and licensed under the [MIT License](LICENSE).
