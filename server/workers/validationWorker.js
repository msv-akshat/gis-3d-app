const path = require('path');
const { parentPort, workerData } = require('worker_threads');
const { runBackendValidation } = require('../services/validationEngine');

function emitProgress(progress, stage) {
    parentPort.postMessage({
        type: 'progress',
        progress,
        stage,
    });
}

async function run() {
    const fileAbsolutePath = workerData.filePath.startsWith('/uploads/')
        ? path.resolve(__dirname, '..', workerData.filePath.replace('/uploads/', 'uploads/'))
        : workerData.filePath;

    emitProgress(10, 'queued');
    emitProgress(30, 'parsing-model');
    const result = await runBackendValidation({
        fileName: workerData.fileName,
        fileAbsolutePath,
        ruleConfig: workerData.payload.ruleConfig,
        placement: workerData.payload.placement,
    });
    emitProgress(85, 'persisting-results');

    parentPort.postMessage({
        type: 'completed',
        result,
    });
}

run().catch((error) => {
    parentPort.postMessage({
        type: 'failed',
        error: error.message,
    });
});