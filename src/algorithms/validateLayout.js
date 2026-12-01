
// Import geometry detection modules
import {
    findFurnitureCollisions,
    getConflictFurnitureIds
} from "./collision.js";

import {
    findBoundaryViolations
} from "./boundary.js";

import {
    findCorridorViolations
} from "./corridor.js";


// Unified layout validation interface
export function validateLayout(layout) {

    // 1. Validate the input layout
    if (
        !layout ||
        typeof layout !== "object" ||
        Array.isArray(layout)
    ) {
        throw new TypeError("Layout must be an object.");
    }

    const { room, furniture } = layout;

    const corridors = layout.corridors ?? [];

    if (!Array.isArray(furniture)) {
        throw new TypeError("Furniture must be an array.");
    }

    if (!Array.isArray(corridors)) {
        throw new TypeError("Corridors must be an array.");
    }


    // 2. Furniture-to-furniture collision detection
    const collisions = findFurnitureCollisions(
        furniture
    );


    // 3. Room boundary detection
    const boundaryViolations = findBoundaryViolations(
        room,
        furniture
    );


    // 4. Corridor occupancy detection
    const corridorViolations = findCorridorViolations(
        corridors,
        furniture
    );


    // 5. Combine all detected conflicts
    const allConflicts = [
        ...collisions,
        ...boundaryViolations,
        ...corridorViolations
    ];


    // 6. Extract unique conflicting furniture IDs
    const conflictIds = getConflictFurnitureIds(
        allConflicts
    );


    // 7. Determine whether the layout is valid
    const isValid = allConflicts.length === 0;


    // 8. Generate summary statistics
    const summary = {
        collisionCount: collisions.length,

        boundaryViolationCount: boundaryViolations.length,

        corridorViolationCount: corridorViolations.length,

        totalConflicts: allConflicts.length,

        conflictingFurnitureCount: conflictIds.length
    };


    // 9. Return the complete validation result
    return {
        isValid,

        collisions,
        boundaryViolations,
        corridorViolations,

        allConflicts,
        conflictIds,

        summary
    };
}
