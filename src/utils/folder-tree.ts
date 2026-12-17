export interface FolderNode {
    _id: string;
    name: string;
    containerId?: string;
    sortNum?: number;
}

export interface ParentFolderSelector {
    parentFolderId?: string;
    parentFolderName?: string;
    parentFolderPath?: string[];
}

function displayPath(path: string[]): string {
    return path.join(" > ");
}

export function resolveParentFolder(
    folders: FolderNode[],
    selector: ParentFolderSelector,
): FolderNode {
    const provided = [selector.parentFolderId, selector.parentFolderName, selector.parentFolderPath]
        .filter(value => value !== undefined);
    if (provided.length !== 1) {
        throw new Error("Provide exactly one of parentFolderId, parentFolderPath, or parentFolderName when creating a nested folder.");
    }

    if (selector.parentFolderId) {
        const folder = folders.find(item => item._id === selector.parentFolderId);
        if (!folder) {
            throw new Error(`Parent folder ID '${selector.parentFolderId}' was not found in this collection.`);
        }
        return folder;
    }

    if (selector.parentFolderPath) {
        let containerId = "";
        let current: FolderNode | undefined;
        for (const segment of selector.parentFolderPath) {
            const matches = folders.filter(item => (item.containerId ?? "") === containerId && item.name === segment);
            if (matches.length === 0) {
                throw new Error(`Parent folder path '${displayPath(selector.parentFolderPath)}' was not found in this collection.`);
            }
            if (matches.length > 1) {
                throw new Error(`Parent folder path '${displayPath(selector.parentFolderPath)}' is ambiguous because '${segment}' appears more than once at the same level. Use parentFolderId instead.`);
            }
            current = matches[0];
            containerId = current._id;
        }
        return current!;
    }

    const matches = folders.filter(item => item.name === selector.parentFolderName);
    if (matches.length === 0) {
        throw new Error(`Parent folder '${selector.parentFolderName}' was not found in this collection.`);
    }
    if (matches.length > 1) {
        throw new Error(`Parent folder name '${selector.parentFolderName}' is ambiguous. Use parentFolderId or parentFolderPath instead.`);
    }
    return matches[0];
}

export function buildFolderPath(collectionName: string, folders: FolderNode[], folderId: string): string {
    const byId = new Map(folders.map(folder => [folder._id, folder]));
    const names: string[] = [];
    const seen = new Set<string>();
    let current = byId.get(folderId);

    while (current) {
        if (seen.has(current._id)) {
            throw new Error("Folder hierarchy contains a cycle.");
        }
        seen.add(current._id);
        names.unshift(current.name);
        const parentId = current.containerId ?? "";
        current = parentId ? byId.get(parentId) : undefined;
    }

    return [collectionName, ...names].join(" > ");
}

export function nextFolderSortNum(folders: FolderNode[], containerId: string): number {
    const siblingSortNumbers = folders
        .filter(folder => (folder.containerId ?? "") === containerId)
        .map(folder => typeof folder.sortNum === "number" ? folder.sortNum : 0);
    return (siblingSortNumbers.length ? Math.max(...siblingSortNumbers) : 0) + 10_000;
}
