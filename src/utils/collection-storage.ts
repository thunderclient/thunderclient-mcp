import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import * as path from "path";
import { FolderNode, nextFolderSortNum } from "./folder-tree.js";

interface StoredCollection {
    _id: string;
    folders?: FolderNode[];
    [key: string]: unknown;
}

export interface StoredFolder extends FolderNode {
    created: string;
}

async function findCollectionFile(collectionsDir: string, collectionId: string): Promise<{ filePath: string; collection: StoredCollection }> {
    const entries = await fs.readdir(collectionsDir, { withFileTypes: true });
    const matches: { filePath: string; collection: StoredCollection }[] = [];

    for (const entry of entries) {
        if (!entry.isFile() || path.extname(entry.name).toLowerCase() !== ".json") continue;
        const filePath = path.join(collectionsDir, entry.name);
        try {
            const collection = JSON.parse(await fs.readFile(filePath, "utf8")) as StoredCollection;
            if (collection._id === collectionId) matches.push({ filePath, collection });
        } catch {
            // Ignore unrelated or malformed files; the matching collection must be valid JSON.
        }
    }

    if (matches.length === 0) {
        throw new Error(`Collection data for '${collectionId}' was not found in ${collectionsDir}.`);
    }
    if (matches.length > 1) {
        throw new Error(`Multiple collection files use ID '${collectionId}'. Resolve the duplicate collection data before creating a nested folder.`);
    }
    return matches[0];
}

export async function appendFolderToCollection({
    dataPath,
    collectionId,
    folderName,
    parentFolderId,
}: {
    dataPath: string;
    collectionId: string;
    folderName: string;
    parentFolderId: string;
}): Promise<StoredFolder> {
    const collectionsDir = path.join(dataPath, "collections");
    const { filePath, collection } = await findCollectionFile(collectionsDir, collectionId);
    if (!Array.isArray(collection.folders)) {
        throw new Error(`Collection '${collectionId}' does not have a valid folders list.`);
    }

    const folder: StoredFolder = {
        _id: randomUUID(),
        name: folderName,
        containerId: parentFolderId,
        created: new Date().toISOString(),
        sortNum: nextFolderSortNum(collection.folders, parentFolderId),
    };
    const updated = { ...collection, folders: [...collection.folders, folder] };
    const temporaryPath = path.join(collectionsDir, `.${path.basename(filePath)}.${randomUUID()}.tmp`);

    try {
        await fs.writeFile(temporaryPath, `${JSON.stringify(updated, null, 4)}\n`, "utf8");
        await fs.rename(temporaryPath, filePath);
    } catch (error) {
        await fs.rm(temporaryPath, { force: true }).catch(() => undefined);
        throw error;
    }

    return folder;
}
