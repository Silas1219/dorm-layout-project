
import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";
import os from "node:os";
import assert from "node:assert/strict";

import { validateLayout } from "../src/algorithms/validateLayout.js";


// 1. Benchmark configuration
const FURNITURE_COUNTS = [10, 30, 50, 100, 200];

const WARMUP = 100;
const ITERATIONS = 100;
const BATCHES = 7;


// 2. Generate deterministic test layouts
function generateLayout(count, mode) {

    const furniture = [];

    const columns = Math.ceil(Math.sqrt(count));

    const roomSize = columns * 1.5 + 4;

    const spacing = mode === "sparse" ? 1.5 : 0.2;

    for (let i = 0; i < count; i++) {

        const column = i % columns;

        const row = Math.floor(i / columns);

        furniture.push({
            id: `furniture${i + 1}`,
            type: "desk",

            x: (column - (columns - 1) / 2) * spacing,
            z: (row - (columns - 1) / 2) * spacing,

            width: 1,
            depth: 0.8,
            height: 0.75,

            rotation: i % 2 === 0 ? 0 : 90
        });
    }

    return {
        room: {
            width: roomSize,
            depth: roomSize
        },

        corridors: [
            {
                id: "entrance",
                x: 0,
                z: -roomSize / 2 + 0.5,
                width: 0.9,
                depth: 1
            },
            {
                id: "side-corridor",
                x: roomSize / 2 - 0.5,
                z: 0,
                width: 1,
                depth: 2
            }
        ],

        furniture
    };
}


// 3. Calculate the median
function median(values) {

    const sorted = [...values].sort((a, b) => a - b);

    const middle = Math.floor(sorted.length / 2);

    if (sorted.length % 2 === 0) {
        return (sorted[middle - 1] + sorted[middle]) / 2;
    }

    return sorted[middle];
}


// 4. Benchmark one layout
function benchmark(layout, mode) {

    const initialResult = validateLayout(layout);

    // Verify the intended workload before timing
    if (mode === "sparse") {
        assert.equal(initialResult.isValid, true);
    } else {
        assert.ok(initialResult.summary.collisionCount > 0);
    }

    // Warm up the JavaScript engine
    for (let i = 0; i < WARMUP; i++) {
        validateLayout(layout);
    }

    const batchTimes = [];

    let checksum = 0;

    // Repeated measurements
    for (let batch = 0; batch < BATCHES; batch++) {

        const start = performance.now();

        for (let i = 0; i < ITERATIONS; i++) {

            const result = validateLayout(layout);

            checksum += result.summary.totalConflicts;
        }

        const end = performance.now();

        // Average milliseconds per validation
        const elapsed = (end - start) / ITERATIONS;

        batchTimes.push(elapsed);
    }

    // Check that repeated calls returned consistent counts
    assert.equal(
        checksum,
        initialResult.summary.totalConflicts *
        BATCHES *
        ITERATIONS
    );

    const mean = batchTimes.reduce(
        (sum, value) => sum + value, 0
    ) / batchTimes.length;

    return {
        meanMs: mean,

        medianMs: median(batchTimes),

        minBatchMeanMs: Math.min(...batchTimes),

        maxBatchMeanMs: Math.max(...batchTimes),

        collisionCount: initialResult.summary.collisionCount,

        totalConflicts: initialResult.summary.totalConflicts,

        batchTimes
    };
}


// 5. Record hardware and software environment
const environment = {
    timestamp: new Date().toISOString(),

    nodeVersion: process.version,

    platform: os.platform(),

    architecture: os.arch(),

    cpu: os.cpus()[0]?.model ?? "Unknown",

    logicalCores: os.cpus().length,

    memoryGB: Number(
        (os.totalmem() / 1024 ** 3).toFixed(2)
    ),

    warmup: WARMUP,

    iterations: ITERATIONS,

    batches: BATCHES
};

console.log("\n=== Experimental Environment ===");
console.table(environment);


// 6. Execute all configurations
const results = [];

for (const mode of ["sparse", "dense"]) {

    for (const count of FURNITURE_COUNTS) {

        const layout = generateLayout(count, mode);

        const measurement = benchmark(layout, mode);

        results.push({
            layout: mode,

            furnitureCount: count,

            corridorCount: layout.corridors.length,

            pairChecks: count * (count - 1) / 2,

            ...measurement
        });

        console.log(
            `Completed: ${mode}, ${count} furniture items`
        );
    }
}


// 7. Display results
console.log("\n=== Performance Benchmark Results ===");

console.table(
    results.map(result => ({
        Layout: result.layout,
        Furniture: result.furnitureCount,
        Pairs: result.pairChecks,
        Conflicts: result.totalConflicts,

        Mean_ms: result.meanMs.toFixed(6),

        Median_ms: result.medianMs.toFixed(6),

        Min_ms: result.minBatchMeanMs.toFixed(6),

        Max_ms: result.maxBatchMeanMs.toFixed(6)
    }))
);


// 8. Export complete JSON results
writeFileSync(
    new URL("./benchmark-results.json", import.meta.url),
    JSON.stringify({
        environment,
        results
    }, null, 2)
);


// 9. Export CSV for chart generation
const header = [
    "Layout",
    "FurnitureCount",
    "CorridorCount",
    "PairChecks",
    "CollisionCount",
    "TotalConflicts",
    "Mean_ms",
    "Median_ms",
    "MinBatchMean_ms",
    "MaxBatchMean_ms"
].join(",");

const rows = results.map(result => [
    result.layout,
    result.furnitureCount,
    result.corridorCount,
    result.pairChecks,
    result.collisionCount,
    result.totalConflicts,
    result.meanMs,
    result.medianMs,
    result.minBatchMeanMs,
    result.maxBatchMeanMs
].join(","));

writeFileSync(
    new URL("./benchmark-results.csv", import.meta.url),
    [header, ...rows].join("\n")
);

console.log("\nBenchmark results saved successfully.");
