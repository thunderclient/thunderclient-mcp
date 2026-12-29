import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import test from "node:test";
import { appendFolderToCollection } from "../src/utils/collection-storage.js";
import { ThunderClient } from "../src/thunder-client.js";
import { buildFolderPath, resolveParentFolder } from "../src/utils/folder-tree.js";

const collectionId = "collection-1";

async function withCollection<T>(folders: object[], run: (dataPath: string) => Promise<T>): Promise<T> {
    const dataPath = await mkdtemp(path.join(tmpdir(), "thunderclient-nested-folder-"));
    const collectionsPath = path.join(dataPath, "collections");
    await mkdir(collectionsPath);
    await writeFile(
        path.join(collectionsPath, "collection.json"),
        `${JSON.stringify({ _id: collectionId, colName: "Test Collection", folders, requests: [] }, null, 4)}\n`,
        "utf8",
    );
    try {
        return await run(dataPath);
    } finally {
        await rm(dataPath, { recursive: true, force: true });
    }
}

async function readFolders(dataPath: string): Promise<any[]> {
    const content = await readFile(path.join(dataPath, "collections", "collection.json"), "utf8");
    return JSON.parse(content).folders;
}

test("creates a folder at the collection root", async () => {
    await withCollection([], async dataPath => {
        const folder = await appendFolderToCollection({ dataPath, collectionId, folderName: "API", parentFolderId: "" });
        const folders = await readFolders(dataPath);

        assert.equal(folders.length, 1);
        assert.equal(folders[0]._id, folder._id);
        assert.equal(folders[0].containerId, "");
        assert.equal(folders[0].sortNum, 10_000);
    });
});

test("creates a folder inside an existing folder", async () => {
    await withCollection([{ _id: "api", name: "API", containerId: "", sortNum: 10_000 }], async dataPath => {
        const folder = await appendFolderToCollection({ dataPath, collectionId, folderName: "Authentication", parentFolderId: "api" });
        const folders = await readFolders(dataPath);

        assert.equal(folders.find(item => item._id === folder._id)?.containerId, "api");
    });
});

test("creates folders at least four levels deep", async () => {
    await withCollection([], async dataPath => {
        const api = await appendFolderToCollection({ dataPath, collectionId, folderName: "API", parentFolderId: "" });
        const auth = await appendFolderToCollection({ dataPath, collectionId, folderName: "Authentication", parentFolderId: api._id });
        const login = await appendFolderToCollection({ dataPath, collectionId, folderName: "Login", parentFolderId: auth._id });
        const oauth = await appendFolderToCollection({ dataPath, collectionId, folderName: "OAuth", parentFolderId: login._id });
        const folders = await readFolders(dataPath);

        assert.equal(buildFolderPath("Test Collection", folders, oauth._id), "Test Collection > API > Authentication > Login > OAuth");
    });
});

test("creates folders below identical folder names in different branches", async () => {
    const folders = [
        { _id: "api", name: "API", containerId: "" },
        { _id: "tests", name: "Tests", containerId: "" },
        { _id: "api-users", name: "Users", containerId: "api" },
        { _id: "test-users", name: "Users", containerId: "tests" },
    ];

    await withCollection(folders, async dataPath => {
        const apiUsers = resolveParentFolder(folders, { parentFolderPath: ["API", "Users"] });
        const testUsers = resolveParentFolder(folders, { parentFolderPath: ["Tests", "Users"] });
        const apiRequest = await appendFolderToCollection({ dataPath, collectionId, folderName: "Create User", parentFolderId: apiUsers._id });
        const testRequest = await appendFolderToCollection({ dataPath, collectionId, folderName: "Create User", parentFolderId: testUsers._id });
        const persisted = await readFolders(dataPath);

        assert.equal(persisted.find(item => item._id === apiRequest._id)?.containerId, "api-users");
        assert.equal(persisted.find(item => item._id === testRequest._id)?.containerId, "test-users");
    });
    assert.throws(() => resolveParentFolder(folders, { parentFolderName: "Users" }), /ambiguous/);
});

test("reports missing parent folders and keeps the existing name selector", () => {
    const folders = [{ _id: "api", name: "API", containerId: "" }];

    assert.equal(resolveParentFolder(folders, { parentFolderName: "API" })._id, "api");
    assert.throws(() => resolveParentFolder(folders, { parentFolderId: "missing" }), /not found/);
    assert.throws(() => resolveParentFolder(folders, { parentFolderPath: ["API", "Missing"] }), /not found/);
});

test("keeps root and one-level parentFolderName calls on the CLI path", async () => {
    await withCollection([], async dataPath => {
        const client = new ThunderClient() as any;
        const commands: any[] = [];
        client.mcpCmd = async (command: any) => {
            commands.push(command);
            return { success: true, folderId: `created-${commands.length}` };
        };
        client.getList = async () => ({
            success: true,
            result: [
                { type: "collection", _id: collectionId, name: "Test Collection" },
                { type: "folder", _id: "api", name: "API", colId: collectionId, containerId: "" },
            ],
        });

        const root = await client.createFolder({ projectDir: dataPath, collectionName: "Test Collection", folderName: "Tests" });
        const nested = await client.createFolder({ projectDir: dataPath, collectionName: "Test Collection", folderName: "Users", parentFolderName: "API" });

        assert.equal(root.success, true);
        assert.equal(nested.success, true);
        assert.deepEqual(commands, [
            { cmd: "create-folder", colName: "Test Collection", folderName: "Tests" },
            { cmd: "create-folder", colName: "Test Collection", folderName: "Users", parentFolderName: "API" },
        ]);
    });
});
