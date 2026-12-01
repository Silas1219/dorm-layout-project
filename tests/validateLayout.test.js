
import test from "node:test";
import assert from "node:assert/strict";

import {
    validateLayout
} from "../src/algorithms/validateLayout.js";


// Create a standard test layout
function createLayout() {
    return {
        room: {
            width: 4,
            depth: 5
        },

        corridors: [
            {
                id: "entrance",
                x: 0,
                z: -2,
                width: 0.9,
                depth: 1
            }
        ],

        furniture: [
            {
                id: "bed1",
                type: "bed",
                x: -1,
                z: 1,
                width: 1,
                depth: 2,
                height: 0.5,
                rotation: 0
            },
            {
                id: "desk1",
                type: "desk",
                x: 1,
                z: 1,
                width: 1.2,
                depth: 0.6,
                height: 0.75,
                rotation: 90
            }
        ]
    };
}


// Test 1: Valid layout
test("Valid layout should have no conflicts", () => {
    const layout = createLayout();

    const result = validateLayout(layout);

    assert.equal(result.isValid, true);

    assert.deepEqual(result.allConflicts, []);

    assert.deepEqual(result.conflictIds, []);

    assert.deepEqual(result.summary, {
        collisionCount: 0,
        boundaryViolationCount: 0,
        corridorViolationCount: 0,
        totalConflicts: 0,
        conflictingFurnitureCount: 0
    });
});


// Test 2: Furniture collision only
test("Detect furniture collision only", () => {
    const layout = createLayout();

    layout.furniture[1].x = -1;

    const result = validateLayout(layout);

    assert.equal(result.isValid, false);

    assert.equal(result.summary.collisionCount, 1);

    assert.equal(result.summary.boundaryViolationCount, 0);

    assert.equal(result.summary.corridorViolationCount, 0);

    assert.deepEqual(
        result.conflictIds,
        ["bed1", "desk1"]
    );
});


// Test 3: Boundary violation only
test("Detect room boundary violation only", () => {
    const layout = createLayout();

    layout.furniture[1].x = 1.8;

    const result = validateLayout(layout);

    assert.equal(result.isValid, false);

    assert.equal(result.summary.collisionCount, 0);

    assert.equal(result.summary.boundaryViolationCount, 1);

    assert.equal(result.summary.corridorViolationCount, 0);

    assert.deepEqual(result.conflictIds, ["desk1"]);

    assert.deepEqual(
        result.boundaryViolations[0].sides,
        ["right"]
    );
});


// Test 4: Corridor violation only
test("Detect corridor occupation only", () => {
    const layout = createLayout();

    layout.furniture[1].x = 0;
    layout.furniture[1].z = -2;
    layout.furniture[1].rotation = 0;

    const result = validateLayout(layout);

    assert.equal(result.isValid, false);

    assert.equal(result.summary.collisionCount, 0);

    assert.equal(result.summary.boundaryViolationCount, 0);

    assert.equal(result.summary.corridorViolationCount, 1);

    assert.deepEqual(result.conflictIds, ["desk1"]);

    assert.deepEqual(
        result.corridorViolations[0].corridorIds,
        ["entrance"]
    );
});


// Test 5: Multiple conflict types
test("Detect all three types of spatial conflicts", () => {
    const layout = createLayout();

    // Move bed into the entrance area
    Object.assign(layout.furniture[0], {
        x: 0,
        z: -1.8,
        width: 0.4,
        depth: 0.4
    });

    // Desk overlaps the bed, corridor and room boundary
    Object.assign(layout.furniture[1], {
        x: 0,
        z: -2.3,
        width: 0.6,
        depth: 0.8,
        rotation: 0
    });

    const result = validateLayout(layout);

    assert.equal(result.isValid, false);

    assert.deepEqual(result.summary, {
        collisionCount: 1,
        boundaryViolationCount: 1,
        corridorViolationCount: 2,
        totalConflicts: 4,
        conflictingFurnitureCount: 2
    });

    assert.equal(result.allConflicts.length, 4);

    assert.deepEqual(
        result.conflictIds,
        ["bed1", "desk1"]
    );
});


// Test 6: Duplicate conflict IDs
test("Conflicting furniture IDs should be unique", () => {
    const layout = createLayout();

    layout.furniture[1].x = 0;
    layout.furniture[1].z = -2.4;
    layout.furniture[1].rotation = 0;

    const result = validateLayout(layout);

    assert.equal(result.summary.totalConflicts, 2);

    assert.equal(
        result.summary.conflictingFurnitureCount,
        1
    );

    assert.deepEqual(result.conflictIds, ["desk1"]);
});


// Test 7: Missing corridor data
test("Layout without corridors should still work", () => {
    const layout = createLayout();

    delete layout.corridors;

    const result = validateLayout(layout);

    assert.equal(result.isValid, true);

    assert.deepEqual(result.corridorViolations, []);
});


// Test 8: Empty room
test("Empty room should have no conflicts", () => {
    const layout = createLayout();

    layout.furniture = [];

    const result = validateLayout(layout);

    assert.equal(result.isValid, true);

    assert.equal(result.summary.totalConflicts, 0);

    assert.deepEqual(result.conflictIds, []);
});


// Test 9: Invalid input
test("Invalid layout input should be rejected", () => {
    assert.throws(
        () => validateLayout(null),
        TypeError
    );

    const layout = createLayout();

    layout.furniture = null;

    assert.throws(
        () => validateLayout(layout),
        TypeError
    );
});


// Test 10: Revalidation after furniture movement
test("Moving furniture should update validation results", () => {
    const layout = createLayout();

    layout.furniture[1].x = -1;

    const originalLayout = structuredClone(layout);

    const firstResult = validateLayout(layout);

    assert.equal(firstResult.isValid, false);

    // Validation must not modify the input data
    assert.deepEqual(layout, originalLayout);

    // Move the desk back to a valid position
    layout.furniture[1].x = 1;

    const secondResult = validateLayout(layout);

    assert.equal(secondResult.isValid, true);

    assert.deepEqual(secondResult.conflictIds, []);

    assert.equal(secondResult.summary.totalConflicts, 0);

    // The previous result should remain unchanged
    assert.equal(firstResult.isValid, false);
});
