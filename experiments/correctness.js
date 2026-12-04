
import { validateLayout } from "../src/algorithms/validateLayout.js";
import { findFurnitureCollisions } from "../src/algorithms/collision.js";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";


// 1. Create standard layout
function createLayout(furniture) {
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
        furniture
    };
}


// 2. Create furniture
function item(id, x, z, width = 1, depth = 1, rotation = 0) {
    return {
        id,
        type: "desk",
        x,
        z,
        width,
        depth,
        height: 0.75,
        rotation
    };
}


// 3. Define ground truth labels
// C: Furniture collision
// B: Boundary violation
// P: Corridor occupation

const scenarios = [
    {
        id: "S01",
        name: "Empty room",
        furniture: [],
        expected: []
    },
    {
        id: "S02",
        name: "Single valid furniture",
        furniture: [
            item("A", 0, 0)
        ],
        expected: []
    },
    {
        id: "S03",
        name: "Separated furniture",
        furniture: [
            item("A", -1, 1),
            item("B", 1, 1)
        ],
        expected: []
    },
    {
        id: "S04",
        name: "Edge touching",
        furniture: [
            item("A", -0.5, 0),
            item("B", 0.5, 0)
        ],
        expected: []
    },
    {
        id: "S05",
        name: "Corner touching",
        furniture: [
            item("A", -0.5, -0.5),
            item("B", 0.5, 0.5)
        ],
        expected: []
    },
    {
        id: "S06",
        name: "Partial overlap",
        furniture: [
            item("A", 0, 0),
            item("B", 0.9, 0)
        ],
        expected: ["C:A:B"]
    },
    {
        id: "S07",
        name: "Complete overlap",
        furniture: [
            item("A", 0, 0),
            item("B", 0, 0)
        ],
        expected: ["C:A:B"]
    },
    {
        id: "S08",
        name: "Furniture containment",
        furniture: [
            item("A", 0, 0, 2, 2),
            item("B", 0, 0, 0.5, 0.5)
        ],
        expected: ["C:A:B"]
    },
    {
        id: "S09",
        name: "Before rotation",
        furniture: [
            item("A", 0, 0),
            item("B", 0.9, 0, 0.4, 1.4, 0)
        ],
        expected: []
    },
    {
        id: "S10",
        name: "Collision after rotation",
        furniture: [
            item("A", 0, 0),
            item("B", 0.9, 0, 0.4, 1.4, 90)
        ],
        expected: ["C:A:B"]
    },
    {
        id: "S11",
        name: "Right boundary violation",
        furniture: [
            item("A", 1.8, 0)
        ],
        expected: ["B:A:right"]
    },
    {
        id: "S12",
        name: "Left boundary violation",
        furniture: [
            item("A", -1.8, 0)
        ],
        expected: ["B:A:left"]
    },
    {
        id: "S13",
        name: "Front boundary violation",
        furniture: [
            item("A", 0, 2.2)
        ],
        expected: ["B:A:front"]
    },
    {
        id: "S14",
        name: "Back boundary violation",
        furniture: [
            item("A", 1.2, -2.2)
        ],
        expected: ["B:A:back"]
    },
    {
        id: "S15",
        name: "Wall touching",
        furniture: [
            item("A", 1.5, 2)
        ],
        expected: []
    },
    {
        id: "S16",
        name: "Furniture inside corridor",
        furniture: [
            item("A", 0, -2, 0.6, 0.6)
        ],
        expected: ["P:A:entrance"]
    },
    {
        id: "S17",
        name: "Partial corridor occupation",
        furniture: [
            item("A", 0.6, -2, 0.6, 0.6)
        ],
        expected: ["P:A:entrance"]
    },
    {
        id: "S18",
        name: "Corridor edge touching",
        furniture: [
            item("A", 0.75, -2, 0.6, 0.6)
        ],
        expected: []
    },
    {
        id: "S19",
        name: "Boundary and corridor conflicts",
        furniture: [
            item("A", 0, -2.4, 0.6, 0.6)
        ],
        expected: [
            "B:A:back",
            "P:A:entrance"
        ]
    },
    {
        id: "S20",
        name: "All three conflict types",
        furniture: [
            item("A", 0, -1.8, 0.4, 0.4),
            item("B", 0, -2.3, 0.6, 0.8)
        ],
        expected: [
            "C:A:B",
            "B:B:back",
            "P:A:entrance",
            "P:B:entrance"
        ]
    }
];


// 4. Convert detected conflicts into comparable labels
function conflictToLabel(conflict) {
    const ids = [...conflict.furnitureIds].sort();

    switch (conflict.type) {
        case "furniture-overlap":
            return `C:${ids.join(":")}`;

        case "out-of-bounds":
            return `B:${ids.join(":")}:${[...conflict.sides].sort().join("+")}`;

        case "corridor-occupied":
            return `P:${ids.join(":")}:${[...conflict.corridorIds].sort().join("+")}`;

        default:
            throw new Error(
                `Unknown conflict type: ${conflict.type}`
            );
    }
}


// 5. Compare the expected and actual labels
function sameLabels(a, b) {
    return JSON.stringify([...a].sort()) ===
        JSON.stringify([...b].sort());
}


// 6. Run all correctness scenarios
const results = [];

for (const scenario of scenarios) {

    const layout = createLayout(scenario.furniture);
    const original = structuredClone(layout);

    const result = validateLayout(layout);

    // The validation algorithm must not modify the layout
    assert.deepEqual(layout, original);

    const actual = result.allConflicts.map(conflictToLabel);

    const expectedInvalid = scenario.expected.length > 0;
    const proposedInvalid = !result.isValid;

    const baselineInvalid =
        findFurnitureCollisions(layout.furniture).length > 0;

    // Derive expected furniture IDs from ground truth
    const expectedIds = [...new Set(
        scenario.expected.flatMap(label => {
            const [type, first, second] = label.split(":");

            return type === "C"
                ? [first, second]
                : [first];
        })
    )];

    const passed =
        sameLabels(actual, scenario.expected) &&
        sameLabels(result.conflictIds, expectedIds) &&
        proposedInvalid === expectedInvalid &&
        result.summary.totalConflicts === scenario.expected.length;

    results.push({
        ID: scenario.id,
        Scenario: scenario.name,
        Expected: scenario.expected.join(", ") || "None",
        Actual: actual.join(", ") || "None",
        ExpectedInvalid: expectedInvalid,
        BaselineInvalid: baselineInvalid,
        ProposedInvalid: proposedInvalid,
        Result: passed ? "PASS" : "FAIL"
    });
}


// 7. Calculate scenario-level correctness
const passedCount = results.filter(
    row => row.Result === "PASS"
).length;

const accuracy =
    passedCount / results.length * 100;

console.log("\n=== Correctness Evaluation ===");

console.table(results);

console.log(`Total scenarios: ${results.length}`);
console.log(`Passed scenarios: ${passedCount}`);
console.log(`Scenario accuracy: ${accuracy.toFixed(2)}%`);


// 8. Evaluate baseline and proposed methods
function evaluateMethod(field) {
    let TP = 0;
    let TN = 0;
    let FP = 0;
    let FN = 0;

    for (const row of results) {
        const expected = row.ExpectedInvalid;
        const actual = row[field];

        if (expected && actual) TP++;
        else if (!expected && !actual) TN++;
        else if (!expected && actual) FP++;
        else FN++;
    }

    return {
        TP,
        TN,
        FP,
        FN,
        Accuracy: (TP + TN) / results.length * 100,
        Precision: TP + FP ? TP / (TP + FP) * 100 : null,
        Recall: TP + FN ? TP / (TP + FN) * 100 : null
    };
}

const comparison = [
    {
        Method: "Collision-only baseline",
        ...evaluateMethod("BaselineInvalid")
    },
    {
        Method: "Proposed complete validation",
        ...evaluateMethod("ProposedInvalid")
    }
];

console.log("\n=== Baseline Comparison ===");
console.table(comparison);


// 9. Export experiment results
writeFileSync(
    new URL("./correctness-results.json", import.meta.url),
    JSON.stringify({
        nodeVersion: process.version,
        timestamp: new Date().toISOString(),
        scenarioCount: scenarios.length,
        passedCount,
        accuracy,
        scenarios,
        results,
        comparison
    }, null, 2)
);

console.log(
    "\nResults saved to experiments/correctness-results.json"
);

if (passedCount !== scenarios.length) {
    process.exitCode = 1;
}
