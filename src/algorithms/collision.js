
const EPSILON = 1e-9;

// 1. Calculate the 2D footprint of a piece of furniture
export function getFurnitureFootprint(item) {
    if (!item || typeof item !== "object") {
        throw new TypeError("Furniture must be an object.");
    }

    if (typeof item.id !== "string" || item.id.trim() === "") {
        throw new TypeError("Furniture must have a valid id.");
    }

    for (const field of ["x", "z", "width", "depth"]) {
        if (
            typeof item[field] !== "number" ||
            !Number.isFinite(item[field])
        ) {
            throw new TypeError(`${field} must be a finite number.`);
        }
    }

    if (item.width <= 0 || item.depth <= 0) {
        throw new RangeError("Furniture dimensions must be positive.");
    }

    const rotation = item.rotation ?? 0;

    if (typeof rotation !== "number" || !Number.isFinite(rotation)) {
        throw new TypeError("Rotation must be a finite number.");
    }

    // Normalize rotation into [0, 360)
    const normalizedRotation = ((rotation % 360) + 360) % 360;

    // Version 1 only supports multiples of 90 degrees
    const quarterTurns = Math.round(normalizedRotation / 90);

    if (
        Math.abs(normalizedRotation - quarterTurns * 90) > EPSILON
    ) {
        throw new RangeError(
            "Rotation must be a multiple of 90 degrees."
        );
    }

    // Swap width and depth after 90 or 270 degree rotation
    const shouldSwap = quarterTurns % 2 === 1;

    const effectiveWidth = shouldSwap ? item.depth : item.width;
    const effectiveDepth = shouldSwap ? item.width : item.depth;

    // Calculate rectangle boundaries
    return {
        id: item.id,

        minX: item.x - effectiveWidth / 2,
        maxX: item.x + effectiveWidth / 2,

        minZ: item.z - effectiveDepth / 2,
        maxZ: item.z + effectiveDepth / 2,

        width: effectiveWidth,
        depth: effectiveDepth
    };
}


// 2. Check whether two pieces of furniture overlap
export function areFurnitureOverlapping(itemA, itemB) {
    const a = getFurnitureFootprint(itemA);
    const b = getFurnitureFootprint(itemB);

    const overlapX =
        Math.min(a.maxX, b.maxX) -
        Math.max(a.minX, b.minX);

    const overlapZ =
        Math.min(a.maxZ, b.maxZ) -
        Math.max(a.minZ, b.minZ);

    return overlapX > EPSILON && overlapZ > EPSILON;
}


// 3. Check all pairs of furniture in the room
export function findFurnitureCollisions(furniture) {
    if (!Array.isArray(furniture)) {
        throw new TypeError("Furniture must be an array.");
    }

    const footprints = furniture.map(getFurnitureFootprint);

    // Furniture IDs must be unique
    const ids = new Set();

    for (const item of footprints) {
        if (ids.has(item.id)) {
            throw new Error(`Duplicate furniture id: ${item.id}`);
        }

        ids.add(item.id);
    }

    const collisions = [];

    // Compare every pair exactly once
    for (let i = 0; i < footprints.length; i++) {
        for (let j = i + 1; j < footprints.length; j++) {

            const a = footprints[i];
            const b = footprints[j];

            const overlapWidth =
                Math.min(a.maxX, b.maxX) -
                Math.max(a.minX, b.minX);

            const overlapDepth =
                Math.min(a.maxZ, b.maxZ) -
                Math.max(a.minZ, b.minZ);

            if (
                overlapWidth > EPSILON &&
                overlapDepth > EPSILON
            ) {
                collisions.push({
                    type: "furniture-overlap",
                    furnitureIds: [a.id, b.id],
                    overlapWidth,
                    overlapDepth
                });
            }
        }
    }

    return collisions;
}


// 4. Extract all conflicting furniture IDs
export function getConflictFurnitureIds(collisions) {
    return [
        ...new Set(
            collisions.flatMap(collision => collision.furnitureIds)
        )
    ];
}
