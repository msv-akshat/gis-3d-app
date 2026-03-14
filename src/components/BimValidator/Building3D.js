export function createBuilding3DModel(file) {
    if (!file) {
        return null;
    }

    return {
        id: file.id,
        name: file.name,
        size: file.size,
        fileFormat: file.fileFormat || file.validationReport?.fileFormat || 'IFC',
        ifcVersion: file.validationReport?.ifcVersion || null,
        revitVersion: file.validationReport?.revitVersion || null,
        route: file.route?.routedTo || 'Pending',
        anchor: file.anchor || null,
        siteCoords: file.siteCoords || null,
        disciplineCounts: file.disciplineCounts || {},
        compliance: file.validationReport?.compliance || null,
        clashSummary: file.clashReport?.summary || null,
        backendFileId: file.backendFileId || null,
    };
}