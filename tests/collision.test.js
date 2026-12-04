
import test from "node:test";
import assert from "node:assert/strict";

import {
    getFurnitureFootprint,
    areFurnitureOverlapping,
    findFurnitureCollisions,
    getConflictFurnitureIds
} from "../src/algorithms/collision.js";

function createFurniture(overrides = {}) {
    return {
        id: "bed1",
        x: 0,
        z: 0,
        width: 1,
        depth: 2,
        height: 0.5,
        rotation: 0,
        ...overrides
    };
}


// Test 1: Two separate furniture items
test("Separated furniture should not collide", () => {
    const bed = createFurniture({ id: "bed1" });

    const desk = createFurniture({
        id: "desk1",
        x: 3
    });

    assert.equal(
        areFurnitureOverlapping(bed, desk),
        false
    );
});


// Test 2: Two overlapping furniture items
test("Overlapping furniture should collide", () => {
    const bed = createFurniture({ id: "bed1" });

    const desk = createFurniture({
        id: "desk1",
        x: 0.8,
        depth: 1
    });

    assert.equal(
        areFurnitureOverlapping(bed, desk),
        true
    );
});


// Test 3: Touching edges should not count as collision
test("Furniture touching at edges should not collide", () => {
    const bed = createFurniture({ id: "bed1" });

    const desk = createFurniture({
        id: "desk1",
        x: 1,
        depth: 1
    });

    assert.equal(
        areFurnitureOverlapping(bed, desk),
        false
    );
});


// Test 4: Rotation should swap width and depth
test("90-degree rotation should swap dimensions", () => {
    const desk = createFurniture({
        id: "desk1",
        width: 2,
        depth: 1,
        rotation: 90
    });

    const footprint = getFurnitureFootprint(desk);

    assert.equal(footprint.width, 1);
    assert.equal(footprint.depth, 2);
});


// Test 5: Negative 90-degree rotation
test("Negative 90-degree rotation should swap dimensions", () => {
    const desk = createFurniture({
        id: "desk1",
        width: 2,
        depth: 1,
        rotation: -90
    });

    const footprint = getFurnitureFootprint(desk);

    assert.equal(footprint.width, 1);
    assert.equal(footprint.depth, 2);
});


// Test 6: Detect all collision pairs
test("Find all furniture collision pairs", () => {
    const furniture = [
        createFurniture({ id: "bed1" }),

        createFurniture({
            id: "desk1",
            x: 0.8,
            depth: 1
        }),

        createFurniture({
            id: "cabinet1",
            x: 5,
            z: 5,
            width: 0.8,
            depth: 0.5
        })
    ];

    const collisions = findFurnitureCollisions(furniture);

    assert.equal(collisions.length, 1);

    assert.deepEqual(
        collisions[0].furnitureIds,
        ["bed1", "desk1"]
    );

    assert.deepEqual(
        getConflictFurnitureIds(collisions),
        ["bed1", "desk1"]
    );
});


// Test 7: Reject unsupported rotation
test("45-degree rotation should be rejected in version 1", () => {
    const desk = createFurniture({
        rotation: 45
    });

    assert.throws(
        () => getFurnitureFootprint(desk),
        RangeError
    );
});
