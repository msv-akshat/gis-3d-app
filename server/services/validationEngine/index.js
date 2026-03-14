const path = require('path');
const { VALIDATION_STATUS, RULE_CATEGORIES } = require('./constants');
const { parseModelFile } = require('./modelParser');
const { detectClashesByDiscipline } = require('./clashDetection');
const { runValidationRules } = require('./ruleEngine');
const { buildGlobalSpan, resolveAnchor } = require('./spatialValidation');

function buildClassSummary(elements) {
    const classSummary = {};
    const failedElements = [];

    for (const element of elements) {
        const cls = element.ifcClass || 'Unknown';
        if (!classSummary[cls]) {
            classSummary[cls] = { total: 0, passed: 0, failed: 0 };
        }

        classSummary[cls].total += 1;
        const hasId = Boolean(element.id) && element.expressID !== undefined;
        const hasKnownClass = cls !== 'Unknown';
        const bb = element.boundingBox;
        const hasValidBounds = bb
            && Number.isFinite(bb.min?.x) && Number.isFinite(bb.min?.y) && Number.isFinite(bb.min?.z)
            && Number.isFinite(bb.max?.x) && Number.isFinite(bb.max?.y) && Number.isFinite(bb.max?.z)
            && bb.max.x > bb.min.x && bb.max.y > bb.min.y && bb.max.z > bb.min.z;

        if (hasId && hasKnownClass && hasValidBounds) {
            classSummary[cls].passed += 1;
        } else {
            classSummary[cls].failed += 1;
            if (failedElements.length < 200) {
                failedElements.push({ id: element.id, className: cls });
            }
        }
    }

    return { classSummary, failedElements };
}

function createReports(fileName, validationReport, clashReport) {
    const baseName = fileName.replace(/\.(ifc|rvt)$/i, '');
    const payload = {
        exportedAt: new Date().toISOString(),
        validation: validationReport,
        clashes: clashReport,
    };

    return [
        {
            reportType: 'json',
            content: JSON.stringify(payload, null, 2),
            generatedAt: new Date(),
        },
        {
            reportType: 'html',
            content: `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${baseName} validation</title></head><body><pre>${JSON.stringify(payload, null, 2)}</pre></body></html>`,
            generatedAt: new Date(),
        },
    ];
}

async function runBackendValidation({ fileName, fileAbsolutePath, ruleConfig, placement }) {
    const parsed = await parseModelFile({ fileAbsolutePath, fileName });
    const anchor = resolveAnchor({ placement, siteCoords: parsed.siteCoords });
    const globalSpan = buildGlobalSpan(parsed.elements);
    const clashReport = parsed.validationScope.clashAvailable
        ? detectClashesByDiscipline(parsed.elements)
        : { byPair: [], allClashes: [], summary: { total: 0, byPair: {} } };

    const context = {
        fileName,
        fileFormat: parsed.fileFormat,
        elements: parsed.elements,
        siteCoords: parsed.siteCoords,
        anchor,
        metadata: parsed.metadata || {},
        validationScope: parsed.validationScope,
        clashReport,
        ifcVersion: parsed.ifcVersion,
        revitVersion: parsed.revitVersion,
        globalSpan,
    };

    const ruleResults = runValidationRules(context, ruleConfig);
    const failedRules = ruleResults.filter((result) => result.status === VALIDATION_STATUS.FAIL);
    const passedRules = ruleResults.filter((result) => result.status === VALIDATION_STATUS.PASS);
    const spatialIssues = ruleResults.filter((result) => result.category === RULE_CATEGORIES.SPATIAL && result.status === VALIDATION_STATUS.FAIL);
    const { classSummary, failedElements } = buildClassSummary(parsed.elements);

    const validationReport = {
        total: parsed.elements.length,
        passed: Math.max(parsed.elements.length - failedElements.length, 0),
        failed: failedElements.length,
        clashes: clashReport.summary.total,
        unitsConsistent: !spatialIssues.some((issue) => issue.ruleId === 'spatial.unitsValidation'),
        hasCRS: !spatialIssues.some((issue) => issue.ruleId === 'spatial.crsInformation') && Boolean(parsed.siteCoords),
        classSummary,
        failedElements,
        clashDetails: clashReport.allClashes.slice(0, 50).map((clash) => ({
            id: `${clash.idA} ↔ ${clash.idB}`,
            desc: `${clash.elemA?.ifcClass || '?'} clashes with ${clash.elemB?.ifcClass || '?'}`,
        })),
        ifcVersion: parsed.ifcVersion,
        revitVersion: parsed.revitVersion,
        fileFormat: parsed.fileFormat,
        validationScope: parsed.validationScope,
        ruleResults,
        spatialIssues,
        compliance: {
            totalRules: ruleResults.length,
            passedRules: passedRules.length,
            failedRules: failedRules.length,
            acceptanceCriteriaMet: failedRules.length === 0,
        },
    };

    return {
        summary: {
            totalRules: ruleResults.length,
            passed: passedRules.length,
            failed: failedRules.length,
            status: failedRules.length === 0 ? VALIDATION_STATUS.PASS : VALIDATION_STATUS.FAIL,
            totalElements: parsed.elements.length,
            totalClashes: clashReport.summary.total,
        },
        ruleResults,
        spatialIssues,
        clashes: clashReport.allClashes.map((clash) => ({
            objectA: clash.idA,
            objectB: clash.idB,
            type: clash.pairLabel || 'intersection',
            severity: clash.severity?.label || 'UNKNOWN',
            volume: clash.volume,
            disciplineA: clash.disciplineA,
            disciplineB: clash.disciplineB,
            pairLabel: clash.pairLabel,
        })),
        clashReport,
        report: validationReport,
        elements: parsed.elements,
        siteCoords: parsed.siteCoords,
        disciplineCounts: parsed.disciplineCounts,
        anchorRecommendation: anchor,
        ifcVersion: parsed.ifcVersion,
        revitVersion: parsed.revitVersion,
        fileFormat: parsed.fileFormat,
        validationScope: parsed.validationScope,
        reports: createReports(fileName, validationReport, clashReport),
        approvalStatus: failedRules.length === 0 && clashReport.summary.total === 0 ? 'approved' : 'rejected',
        fileStatus: 'validated',
        sourceFile: path.basename(fileAbsolutePath),
    };
}

module.exports = {
    runBackendValidation,
};